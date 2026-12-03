import bcrypt from 'bcrypt';
import type { Prisma } from '../generated/prisma/client.js';

const SEED_IDS = {
  admin: '10000000-0000-4000-8000-000000000001',
  alex: '10000000-0000-4000-8000-000000000002',
  jamie: '10000000-0000-4000-8000-000000000003',
  sam: '10000000-0000-4000-8000-000000000004',
  quote1: '20000000-0000-4000-8000-000000000001',
  quote2: '20000000-0000-4000-8000-000000000002',
  quote3: '20000000-0000-4000-8000-000000000003',
  message1: '30000000-0000-4000-8000-000000000001',
  message2: '30000000-0000-4000-8000-000000000002',
  review1: '40000000-0000-4000-8000-000000000001',
} as const;

const SERVICES = [
  {
    name: 'Residential Cleaning',
    description: 'Routine cleaning for houses and apartments.',
    category: 'RESIDENTIAL',
    startingPrice: '120.00',
    estimatedDurationMinutes: 120,
    isActive: true,
  },
  {
    name: 'Commercial Cleaning',
    description: 'Cleaning services for commercial properties.',
    category: 'COMMERCIAL',
    startingPrice: '200.00',
    estimatedDurationMinutes: 180,
    isActive: true,
  },
  {
    name: 'Deep Cleaning',
    description: 'Detailed cleaning of hard-to-reach areas.',
    category: 'RESIDENTIAL',
    startingPrice: '180.00',
    estimatedDurationMinutes: 240,
    isActive: true,
  },
  {
    name: 'Move In / Move Out Cleaning',
    description: 'Cleaning for properties before or after a move.',
    category: 'RESIDENTIAL',
    startingPrice: '220.00',
    estimatedDurationMinutes: 240,
    isActive: true,
  },
  {
    name: 'Disinfecting and Sanitizing',
    description: 'Cleaning focused on frequently touched surfaces.',
    category: 'SPECIALTY',
    startingPrice: '150.00',
    estimatedDurationMinutes: 120,
    isActive: true,
  },
  {
    name: 'Post Construction Cleaning',
    description: 'Removal of dust and debris after construction.',
    category: 'SPECIALTY',
    startingPrice: '300.00',
    estimatedDurationMinutes: 300,
    isActive: true,
  },
  {
    name: 'Carpet Cleaning',
    description: 'Cleaning service for carpets and rugs.',
    category: 'SPECIALTY',
    startingPrice: '100.00',
    estimatedDurationMinutes: 90,
    isActive: true,
  },
  {
    name: 'Office Cleaning',
    description: 'Cleaning for offices and workspaces.',
    category: 'COMMERCIAL',
    startingPrice: '175.00',
    estimatedDurationMinutes: 150,
    isActive: true,
  },
  {
    name: 'Specialty Cleaning',
    description: 'Custom cleaning for specific customer needs.',
    category: 'SPECIALTY',
    startingPrice: null,
    estimatedDurationMinutes: 120,
    isActive: true,
  },
] satisfies Prisma.ServiceUncheckedCreateInput[];

async function upsertUser(
  tx: Prisma.TransactionClient,
  data: Prisma.UserUncheckedCreateInput,
) {
  return tx.user.upsert({
    where: { email: data.email },
    create: data,
    update: {
      firstName: data.firstName,
      lastName: data.lastName,
      passwordHash: data.passwordHash,
      phone: data.phone,
      role: data.role,
      isActive: true,
    },
  });
}

export async function seedSampleData(
  tx: Prisma.TransactionClient,
  password: string,
): Promise<void> {
  const passwordHash = await bcrypt.hash(password, 12);

  const [, customer1, customer2, customer3] = await Promise.all([
    upsertUser(tx, {
      id: SEED_IDS.admin,
      firstName: 'MiracleShine',
      lastName: 'Admin',
      email: 'admin@example.com',
      passwordHash,
      role: 'ADMIN',
    }),
    upsertUser(tx, {
      id: SEED_IDS.alex,
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex.morgan@example.com',
      passwordHash,
      phone: '425-555-0101',
      role: 'CUSTOMER',
    }),
    upsertUser(tx, {
      id: SEED_IDS.jamie,
      firstName: 'Jamie',
      lastName: 'Taylor',
      email: 'jamie.taylor@example.com',
      passwordHash,
      phone: '425-555-0102',
      role: 'CUSTOMER',
    }),
    upsertUser(tx, {
      id: SEED_IDS.sam,
      firstName: 'Sam',
      lastName: 'Jordan',
      email: 'sam.jordan@example.com',
      passwordHash,
      phone: '425-555-0103',
      role: 'CUSTOMER',
    }),
  ]);

  const services = await Promise.all(
    SERVICES.map((service) =>
      tx.service.upsert({
        where: { name: service.name },
        create: service,
        update: service,
      }),
    ),
  );
  const serviceId = (name: string): string => {
    const service = services.find((candidate) => candidate.name === name);
    if (!service) {
      throw new Error('Sample service was not available after upsert.');
    }
    return service.id;
  };

  const quotes: Array<{
    id: string;
    data: Prisma.QuoteRequestUncheckedCreateInput;
  }> = [
    {
      id: SEED_IDS.quote1,
      data: {
        userId: customer1.id,
        serviceId: serviceId('Residential Cleaning'),
        customerFirstName: 'Alex',
        customerLastName: 'Morgan',
        customerEmail: 'alex.morgan@example.com',
        customerPhone: '425-555-0101',
        propertyType: 'HOUSE',
        squareFootage: 1800,
        bedrooms: 3,
        bathrooms: '2.0',
        streetAddress: '100 Main Street',
        city: 'Edmonds',
        state: 'WA',
        postalCode: '98020',
        notes: 'Please focus on the kitchen and bathrooms.',
        status: 'SENT',
      },
    },
    {
      id: SEED_IDS.quote2,
      data: {
        userId: customer2.id,
        serviceId: serviceId('Commercial Cleaning'),
        customerFirstName: 'Jamie',
        customerLastName: 'Taylor',
        customerEmail: 'jamie.taylor@example.com',
        customerPhone: '425-555-0102',
        propertyType: 'OFFICE',
        squareFootage: 3500,
        streetAddress: '200 Business Park Drive',
        city: 'Lynnwood',
        state: 'WA',
        postalCode: '98036',
        notes: 'Requesting a recurring commercial cleaning estimate.',
        status: 'PENDING',
      },
    },
    {
      id: SEED_IDS.quote3,
      data: {
        userId: null,
        serviceId: serviceId('Deep Cleaning'),
        customerFirstName: 'Morgan',
        customerLastName: 'Lee',
        customerEmail: 'morgan.lee@example.com',
        customerPhone: '425-555-0104',
        propertyType: 'APARTMENT',
        squareFootage: 950,
        bedrooms: 2,
        bathrooms: '1.5',
        streetAddress: '300 Example Avenue',
        city: 'Mountlake Terrace',
        state: 'WA',
        postalCode: '98043',
        notes: 'Guest quote request without an account.',
        status: 'PENDING',
      },
    },
  ];

  await Promise.all(
    quotes.map(({ id, data }) =>
      tx.quoteRequest.upsert({
        where: { id },
        create: { id, ...data },
        update: data,
      }),
    ),
  );

  const messages: Array<{
    id: string;
    data: Prisma.ContactMessageUncheckedCreateInput;
  }> = [
    {
      id: SEED_IDS.message1,
      data: {
        userId: customer3.id,
        customerName: 'Sam Jordan',
        email: 'sam.jordan@example.com',
        phone: '425-555-0103',
        subject: 'Commercial cleaning question',
        message: 'Do you offer recurring weekly office cleaning?',
        status: 'NEW',
      },
    },
    {
      id: SEED_IDS.message2,
      data: {
        userId: null,
        customerName: 'Casey Brown',
        email: 'casey.brown@example.com',
        subject: 'Service area',
        message: 'Do you provide cleaning services in my neighborhood?',
        status: 'READ',
      },
    },
  ];

  await Promise.all(
    messages.map(({ id, data }) =>
      tx.contactMessage.upsert({
        where: { id },
        create: { id, ...data },
        update: data,
      }),
    ),
  );

  await tx.review.upsert({
    where: { id: SEED_IDS.review1 },
    create: {
      id: SEED_IDS.review1,
      userId: customer1.id,
      customerName: 'Alex Morgan',
      rating: 5,
      comment: 'The team was professional and thorough.',
      status: 'APPROVED',
    },
    update: {
      userId: customer1.id,
      customerName: 'Alex Morgan',
      rating: 5,
      comment: 'The team was professional and thorough.',
      status: 'APPROVED',
    },
  });
}
