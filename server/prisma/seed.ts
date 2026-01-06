/**
 * Seed script for HealthAssist database
 * 
 * Seeds built-in symptom types for symptom tracking feature.
 * 
 * Run with: npx prisma db seed
 */

import { PrismaClient, SymptomCategory } from '@prisma/client';

const prisma = new PrismaClient();

const BUILT_IN_SYMPTOMS = [
  // Vital Signs
  {
    name: 'temperature',
    displayName: 'Temperature',
    category: SymptomCategory.VITAL,
    unit: '°F',
    minValue: 95.0,
    maxValue: 108.0,
  },
  {
    name: 'blood_pressure',
    displayName: 'Blood Pressure',
    category: SymptomCategory.VITAL,
    unit: 'mmHg',
    minValue: 60.0,
    maxValue: 200.0,
  },
  {
    name: 'heart_rate',
    displayName: 'Heart Rate',
    category: SymptomCategory.VITAL,
    unit: 'bpm',
    minValue: 40.0,
    maxValue: 200.0,
  },
  {
    name: 'oxygen_level',
    displayName: 'Oxygen Level',
    category: SymptomCategory.VITAL,
    unit: '%',
    minValue: 70.0,
    maxValue: 100.0,
  },
  
  // Pain
  {
    name: 'headache',
    displayName: 'Headache',
    category: SymptomCategory.PAIN,
    unit: null,  // Severity-based (1-10)
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'body_pain',
    displayName: 'Body Pain',
    category: SymptomCategory.PAIN,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'chest_pain',
    displayName: 'Chest Pain',
    category: SymptomCategory.PAIN,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  
  // Respiratory
  {
    name: 'cough',
    displayName: 'Cough',
    category: SymptomCategory.RESPIRATORY,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'breathing_difficulty',
    displayName: 'Breathing Difficulty',
    category: SymptomCategory.RESPIRATORY,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  
  // Digestive
  {
    name: 'nausea',
    displayName: 'Nausea',
    category: SymptomCategory.DIGESTIVE,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'vomiting',
    displayName: 'Vomiting',
    category: SymptomCategory.DIGESTIVE,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  
  // General
  {
    name: 'fatigue',
    displayName: 'Fatigue',
    category: SymptomCategory.GENERAL,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'dizziness',
    displayName: 'Dizziness',
    category: SymptomCategory.GENERAL,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
  {
    name: 'fever',
    displayName: 'Fever Severity',
    category: SymptomCategory.GENERAL,
    unit: null,
    minValue: 1.0,
    maxValue: 10.0,
  },
];

async function main() {
  console.log('🌱 Seeding HealthAssist database...\n');

  // Create demo user for testing
  console.log('👤 Creating demo user...');
  const demoUser = await prisma.user.upsert({
    where: { id: 'demo-user-001' },
    update: {},
    create: {
      id: 'demo-user-001',
      whatsappId: 'whatsapp:+919999999999',
      phone: '+919999999999',
      name: 'Demo User',
      consentGiven: true,
      isActive: true,
    },
  });
  console.log(`  ✅ Demo user: ${demoUser.id}\n`);

  console.log('💊 Seeding built-in symptom types...\n');

  let created = 0;
  let existing = 0;

  for (const symptom of BUILT_IN_SYMPTOMS) {
    // Check if already exists (idempotent seeding)
    const exists = await prisma.symptomType.findFirst({
      where: {
        name: symptom.name,
        isBuiltIn: true,
      },
    });

    if (exists) {
      console.log(`  ⏭️  ${symptom.displayName} already exists`);
      existing++;
      continue;
    }

    await prisma.symptomType.create({
      data: {
        ...symptom,
        isBuiltIn: true,
        userId: null,  // Built-in symptoms have no user
      },
    });

    console.log(`  ✅ Created: ${symptom.displayName} (${symptom.category})`);
    created++;
  }

  console.log(`\n📊 Summary: ${created} created, ${existing} already existed`);
  console.log('✨ Seeding complete!\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
