import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const services = [
  { code: 'cleaning', nameAr: 'نظافة' },
  { code: 'cooking', nameAr: 'طبخ' },
  { code: 'childcare', nameAr: 'رعاية أطفال' },
  { code: 'elderly_care', nameAr: 'رعاية كبار السن' },
];

// Fictional development data. Never seed real people.
const maids = [
  { firstName: 'منى', nationality: 'EG', yearsExperience: 6, stayType: 'stay_out', monthlySalaryEgp: 9000, area: 'مدينة نصر', languages: ['ar'], rating: 4.7, services: ['cleaning', 'cooking'] },
  { firstName: 'سارة', nationality: 'EG', yearsExperience: 3, stayType: 'both', monthlySalaryEgp: 8000, area: 'المعادي', languages: ['ar', 'en'], rating: 4.4, services: ['childcare', 'cleaning'] },
  { firstName: 'Maria', nationality: 'PH', yearsExperience: 8, stayType: 'stay_in', monthlySalaryEgp: 22000, area: 'التجمع الخامس', languages: ['en'], rating: 4.9, services: ['childcare', 'cooking'] },
  { firstName: 'Grace', nationality: 'PH', yearsExperience: 5, stayType: 'stay_in', monthlySalaryEgp: 20000, area: 'الشيخ زايد', languages: ['en'], rating: 4.6, services: ['elderly_care', 'cleaning'] },
  { firstName: 'Hana', nationality: 'ET', yearsExperience: 4, stayType: 'stay_in', monthlySalaryEgp: 15000, area: 'مدينة نصر', languages: ['en', 'ar'], rating: 4.5, services: ['cleaning', 'childcare'] },
  { firstName: 'Amal', nationality: 'SD', yearsExperience: 7, stayType: 'both', monthlySalaryEgp: 12000, area: 'فيصل', languages: ['ar'], rating: 4.3, services: ['elderly_care', 'cooking'] },
  { firstName: 'Joy', nationality: 'NG', yearsExperience: 2, stayType: 'stay_out', monthlySalaryEgp: 11000, area: 'المعادي', languages: ['en', 'fr'], rating: 4.1, services: ['cleaning'] },
  { firstName: 'فاطمة', nationality: 'EG', yearsExperience: 10, stayType: 'stay_out', monthlySalaryEgp: 10000, area: 'عين شمس', languages: ['ar'], rating: 4.8, services: ['cooking', 'elderly_care'] },
];

async function main() {
  for (const service of services) {
    await prisma.service.upsert({ where: { code: service.code }, create: service, update: { nameAr: service.nameAr } });
  }

  if ((await prisma.maid.count()) > 0) {
    console.log('Maids table is not empty; skipped seeding maids.');
    return;
  }

  for (const [index, { services: codes, ...maid }] of maids.entries()) {
    await prisma.maid.create({
      data: {
        ...maid,
        services: { create: codes.map((serviceCode) => ({ serviceCode })) },
        private: { create: { phone: `0100000${String(index + 1).padStart(4, '0')}` } },
      },
    });
  }
  console.log(`Seeded ${maids.length} fictional maids.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
