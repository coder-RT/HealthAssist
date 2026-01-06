# HealthAssist

A WhatsApp-first healthcare information assistant with clinic discovery and lab booking capabilities.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              HealthAssist                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐   │
│  │  WhatsApp   │    │   Admin     │    │   Clinic    │    │    Lab      │   │
│  │  Bot (Twilio)│    │  Dashboard  │    │  Dashboard  │    │  Dashboard  │   │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘    └──────┬──────┘   │
│         │                  │                  │                  │           │
│         └──────────────────┴──────────────────┴──────────────────┘           │
│                                    │                                          │
│                            ┌───────▼───────┐                                  │
│                            │   API Gateway  │                                  │
│                            │   (Express)    │                                  │
│                            └───────┬───────┘                                  │
│                                    │                                          │
│    ┌───────────────────────────────┼───────────────────────────────┐         │
│    │                               │                               │         │
│    ▼                               ▼                               ▼         │
│ ┌──────────┐              ┌──────────────┐              ┌──────────────┐     │
│ │ Intent   │              │  Medicine    │              │  Reminder    │     │
│ │Classifier│              │  Service     │              │  Service     │     │
│ └────┬─────┘              └──────┬───────┘              └──────┬───────┘     │
│      │                           │                              │            │
│      ▼                           ▼                              ▼            │
│ ┌──────────┐              ┌──────────────┐              ┌──────────────┐     │
│ │   LLM    │              │ MedIntel     │              │  PostgreSQL  │     │
│ │ (OpenAI) │              │ Read-Only    │              │  (HealthDB)  │     │
│ └──────────┘              │ Access Layer │              └──────────────┘     │
│                           └──────────────┘                                   │
│                                  │                                           │
│                                  ▼                                           │
│                           ┌──────────────┐                                   │
│                           │   MedIntel   │  ← READ-ONLY (No modifications)   │
│                           │   Database   │                                   │
│                           └──────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Tech Stack

- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL (separate from MedIntel)
- **WhatsApp**: Twilio WhatsApp Business API
- **LLM**: OpenAI GPT-4 with guardrails
- **Queue**: BullMQ + Redis (reminders, notifications)
- **Admin UI**: Next.js (inspired by DoraAI)

## Project Structure

```
HealthAssist/
├── server/                 # Backend API
│   ├── src/
│   │   ├── services/       # Business logic
│   │   │   ├── intent/     # Intent classification
│   │   │   ├── medicine/   # Medicine info (MedIntel read-only)
│   │   │   ├── reminder/   # Reminder scheduling
│   │   │   ├── llm/        # LLM with guardrails
│   │   │   ├── clinic/     # Clinic management
│   │   │   └── lab/        # Lab management
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Auth, logging, etc.
│   │   ├── queues/         # BullMQ workers
│   │   └── utils/          # Helpers
│   └── prisma/             # Database schema
├── client/                 # Admin/Clinic/Lab dashboards
├── whatsapp/               # WhatsApp bot handlers
└── docs/                   # Documentation
```

## Phases

### Phase 1: WhatsApp Medical Assistant ✅
- Medicine information lookup
- Usage guidance
- Safety notes & FAQs
- Medicine reminders

### Phase 2: Local Medicine Requests
- Clinic onboarding
- Medicine request flow
- Request routing

### Phase 3: At-Home Blood Tests
- Lab onboarding
- Test booking
- Home collection scheduling

## Quick Start

```bash
# Install dependencies
cd server && npm install
cd ../client && npm install

# Setup environment
cp server/.env.example server/.env

# Start development
cd server && npm run dev
cd ../client && npm run dev
```

## Security & Compliance

- Read-only access to MedIntel
- Medical disclaimers on all responses
- No diagnosis or dosage recommendations
- GDPR-compliant data handling
- Audit trail for all interactions
