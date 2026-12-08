# Environment commands

This guide covers the development, demonstration, and production configurations.
Environment selection is explicit in the commands; it does not depend on the
current Git branch.

## Required local configuration

Keep these existing, ignored files populated with their own environment
settings:

| Purpose | Root file | Backend file |
| --- | --- | --- |
| Development | `.env.development` | `backend/.env.development` |
| Demonstration | `.env.demonstration` | `backend/.env.demonstration` |
| Production | `.env.production` | `backend/.env.production` |

Do not overwrite a configured local file. If one is missing, use the relevant
`.env.example` only as a template, then provide that environment's existing
values from your secure configuration source. The examples do not contain
production credentials. Never commit the ignored environment files.

The named frontend and backend commands fail if their selected environment
file is missing. Backend and Prisma commands also set an explicit environment
marker and reject a database URL whose database, host, or port does not match
the selected environment.

| Environment | Intended PostgreSQL database | Host use |
| --- | --- | --- |
| Development | `miracleshine_development` | Host-run backend uses `localhost:5432` |
| Demonstration | `miracleshine_demonstration` | Host-run backend uses `localhost:5432`; Compose uses `host.docker.internal:5432` |
| Production | `miracleshine_production` | Current configuration uses `localhost:5432` |

Docker Compose is demonstration-only and uses the root `.env.demonstration`.
It does not create or start a PostgreSQL database. The backend container gets
the demonstration environment marker explicitly.

## Frontend

Run these commands from `frontend`:

```powershell
npm run dev:development
npm run dev:demonstration
```

Vite runs from the frontend directory but loads the matching root environment
file: `.env.development` or `.env.demonstration`. The environment launcher
checks that the selected file exists and passes an explicit environment marker;
the Vite config rejects a mismatch between that marker and the Vite mode. The
legacy `npm run dev` remains unchanged; use the named commands for
environment-specific startup.

Build and locally preview the production frontend:

```powershell
npm run build:production
npm run preview:production
```

The production build loads the root `.env.production`; the preview serves the
already-built bundle and is not a production hosting service. The current
`.env.production` points the frontend API setting at `localhost:3000`. Confirm
that this is the intended API address before deploying the bundle to an
externally hosted production site.

## Backend

Run each command from `backend` in a separate terminal from the frontend:

```powershell
npm run start:development
npm run start:demonstration
```

For production, build first and then start the compiled server:

```powershell
npm run build
npm run start:production
```

Each named backend start command uses Node's `--env-file` option with the
matching `backend/.env.<environment>` file. It fails if the file is absent.
The environment runner sets `MIRACLESHINE_ENV` from the command name; the
backend checks the selected database before connecting.

## Prisma migration commands

These commands must be run from `backend`. Migration status connects to the
selected database to inspect its migration state. Migration deploy applies
pending existing migrations; it does not reset or seed data.

| Environment | Check migration status | Apply existing migrations |
| --- | --- | --- |
| Development | `npm run db:migrations:status:development` | `npm run db:migrations:deploy:development` |
| Demonstration | `npm run db:migrations:status:demonstration` | `npm run db:migrations:deploy:demonstration` |
| Production | `npm run db:migrations:status:production` | `npm run db:migrations:deploy:production` |

Review the selected environment and migration status before applying migrations.
Production migrations are deliberate production changes and should follow the
project's release approval process.

## Seed commands

The existing seed is destructive: it deletes application records and replaces
them with the scripted dataset. The demonstration seed can reset demonstration
data. Run it only when that reset is intended and the demonstration database
has been confirmed.

Run from `backend`:

```powershell
npm run db:seed:development
npm run db:seed:demonstration
```

The commands select only their corresponding database, and the seed script
refuses production. There is intentionally no production seed command. The
development seed also replaces existing application records in the development
database.

## Docker Compose demonstration

From the repository root:

```powershell
docker compose --env-file .env.demonstration up --build
```

Compose requires the root demonstration environment file, points the backend
container to the existing demonstration database, and no longer applies
migrations automatically. Check and apply migrations explicitly with the
demonstration Prisma commands above before starting, if needed. Compose startup
does connect the application to that database. Stop it with `Ctrl+C`; do not
use a volume-removal command as a database-management shortcut.

## Safe command boundaries

The frontend development/build commands and `npm run build` compile assets
without connecting to PostgreSQL. Starting the backend or Compose connects to
the selected database. Prisma migration status connects read-only; migration
deploy and either seed command modify their selected database. No migration,
seed, reset, or database command is run as part of this guide's setup.
