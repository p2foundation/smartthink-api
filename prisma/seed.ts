import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Seed Regions (Africa-first)
  const regions = await Promise.all([
    prisma.region.upsert({
      where: { code: 'GH' },
      update: {},
      create: {
        code: 'GH',
        name: 'Ghana / Africa',
        currency: 'GHS',
        currencySymbol: 'GH₵',
        timezone: 'Africa/Accra',
        locale: 'en-GH',
        paymentProvider: ['PAYSTACK', 'MOBILE_MONEY', 'BANK_TRANSFER'],
        phonePrefix: '+233',
      },
    }),
    prisma.region.upsert({
      where: { code: 'NG' },
      update: {},
      create: {
        code: 'NG',
        name: 'Nigeria',
        currency: 'NGN',
        currencySymbol: '₦',
        timezone: 'Africa/Lagos',
        locale: 'en-NG',
        paymentProvider: ['PAYSTACK', 'BANK_TRANSFER'],
        phonePrefix: '+234',
      },
    }),
    prisma.region.upsert({
      where: { code: 'US' },
      update: {},
      create: {
        code: 'US',
        name: 'United States',
        currency: 'USD',
        currencySymbol: '$',
        timezone: 'America/New_York',
        locale: 'en-US',
        paymentProvider: ['STRIPE'],
        phonePrefix: '+1',
      },
    }),
    prisma.region.upsert({
      where: { code: 'EU' },
      update: {},
      create: {
        code: 'EU',
        name: 'Europe',
        currency: 'EUR',
        currencySymbol: '€',
        timezone: 'Europe/London',
        locale: 'en-GB',
        paymentProvider: ['STRIPE'],
        phonePrefix: '+44',
      },
    }),
  ]);

  console.log(`✅ Seeded ${regions.length} regions`);

  // Seed Categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { slug: 'cybersecurity-fundamentals' },
      update: {},
      create: {
        name: 'Cybersecurity Fundamentals',
        slug: 'cybersecurity-fundamentals',
        description: 'Core cybersecurity concepts and principles',
        order: 1,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'network-security' },
      update: {},
      create: {
        name: 'Network Security',
        slug: 'network-security',
        description: 'Network defense, monitoring, and incident response',
        order: 2,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'ethical-hacking' },
      update: {},
      create: {
        name: 'Ethical Hacking & Penetration Testing',
        slug: 'ethical-hacking',
        description: 'Offensive security and vulnerability assessment',
        order: 3,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'cloud-security' },
      update: {},
      create: {
        name: 'Cloud Security',
        slug: 'cloud-security',
        description: 'Securing cloud infrastructure and services',
        order: 4,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'compliance-governance' },
      update: {},
      create: {
        name: 'Compliance & Governance',
        slug: 'compliance-governance',
        description: 'Regulatory compliance, risk management, and governance',
        order: 5,
      },
    }),
  ]);

  console.log(`✅ Seeded ${categories.length} categories`);

  console.log('🎉 Database seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
