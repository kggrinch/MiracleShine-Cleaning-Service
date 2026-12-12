jest.mock('../../../../src/prisma/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

import { ConflictException } from '@nestjs/common';
import type { PrismaClient } from '../../../../generated/prisma/client.js';
import { bootstrapFirstAdmin } from '../../../../src/modules/users/admin-bootstrap.js';

describe('bootstrapFirstAdmin', () => {
  const dto = {
    firstName: 'Morgan',
    lastName: 'Admin',
    email: 'MORGAN@example.com',
    password: 'LongAdminPassword123!',
  };

  function createSerializedDatabase(failCreate = false) {
    let adminCount = 0;
    let lockQueue = Promise.resolve();
    const calls: string[] = [];
    const lockQueries: Array<{ sql: string; values: number[] }> = [];
    const createTransaction = () => {
      let releaseLock: (() => void) | undefined;
      let adminCountAtLock: number | undefined;
      return {
        transaction: {
          $executeRaw: async (
            strings: TemplateStringsArray,
            ...values: number[]
          ) => {
            calls.push('lock');
            lockQueries.push({ sql: strings.join('?'), values });
            const previousLock = lockQueue;
            let unlock!: () => void;
            lockQueue = new Promise<void>((resolve) => {
              unlock = resolve;
            });
            await previousLock;
            releaseLock = unlock;
            adminCountAtLock = adminCount;
            return 1;
          },
          user: {
            count: () => {
              calls.push('count');
              return Promise.resolve(adminCount);
            },
            findUnique: () => Promise.resolve(null),
            create: (args: {
              data: {
                firstName: string;
                lastName: string;
                email: string;
                passwordHash: string;
                role: 'ADMIN';
              };
            }) => {
              calls.push('create');
              adminCount += 1;
              if (failCreate) {
                return Promise.reject(new Error('simulated create failure'));
              }
              return Promise.resolve({ id: 'admin-1', ...args.data });
            },
          },
        },
        rollback: () => {
          if (adminCountAtLock !== undefined) {
            adminCount = adminCountAtLock;
          }
        },
        releaseLock: () => releaseLock?.(),
      };
    };
    const database = {
      $transaction: async <T>(
        callback: (tx: ReturnType<typeof createTransaction>['transaction']) => Promise<T>,
      ): Promise<T> => {
        const tx = createTransaction();
        try {
          return await callback(tx.transaction);
        } catch (error) {
          tx.rollback();
          throw error;
        } finally {
          tx.releaseLock();
        }
      },
    } as unknown as Pick<PrismaClient, '$transaction'>;

    return { database, calls, lockQueries, getAdminCount: () => adminCount };
  }

  it('acquires the transaction advisory lock and creates the first admin', async () => {
    const { database, calls, lockQueries } = createSerializedDatabase();

    const result = await bootstrapFirstAdmin(database, dto);

    expect(result).toMatchObject({
      role: 'ADMIN',
      email: 'morgan@example.com',
    });
    expect(result.passwordHash).not.toBe(dto.password);
    expect(lockQueries).toEqual([
      {
        sql: 'SELECT pg_advisory_xact_lock(?)',
        values: [748392615],
      },
    ]);
    expect(calls.slice(0, 3)).toEqual(['lock', 'count', 'create']);
  });

  it('rejects bootstrap when an administrator already exists', async () => {
    const { database } = createSerializedDatabase();

    await bootstrapFirstAdmin(database, dto);
    await expect(bootstrapFirstAdmin(database, dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('serializes concurrent bootstraps so only one account can be created', async () => {
    const { database, calls } = createSerializedDatabase();

    const results = await Promise.allSettled([
      bootstrapFirstAdmin(database, dto),
      bootstrapFirstAdmin(database, { ...dto, email: 'second@example.com' }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(calls.filter((call) => call === 'create')).toHaveLength(1);
  });

  it('rolls back database state when administrator creation fails', async () => {
    const { database, getAdminCount } = createSerializedDatabase(true);

    await expect(bootstrapFirstAdmin(database, dto)).rejects.toThrow(
      'simulated create failure',
    );

    expect(getAdminCount()).toBe(0);
  });
});
