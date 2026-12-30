# Kitchen Land 🌿

> Inventory-first, expiration-aware meal planning for real kitchens.

Kitchen Land helps you plan your week around what you already have — prioritizing perishables, drawing from your personal recipe library, and generating a smart shopping list for the gaps.

## Stack
- **Web:** Next.js + Tailwind CSS
- **Database:** PostgreSQL (Neon or self-hosted Postgres via `DATABASE_URL`)
- **Auth:** Better Auth (email + password stored in Postgres)
- **Storage:** AWS S3 (private bucket + presigned URLs for recipe source files)
- **AI:** Google Gemini (`@google/genai`) for recipe parsing, inventory parsing, and meal plan generation

## Monorepo Structure
```
kitchen-land/
├── apps/
│   ├── web/          # Next.js web app
│   └── mobile/       # Expo mobile app
├── packages/
│   └── shared/       # Shared types, utils, prompts
├── db/
│   └── schema.sql    # Plain PostgreSQL schema (Better Auth + app tables)
└── scripts/
    └── migrate-from-supabase.mjs
```

## Getting Started

### Setup
1. Copy `apps/web/.env.local.example` to `apps/web/.env.local` and fill in your keys
2. Apply schema to Postgres: `psql "$DATABASE_URL" -f db/schema.sql`
3. Install dependencies: `npm install`
4. Run web: `npm run dev:web`
5. Run tests: `cd apps/web && npm test`

## Domain
- Marketing site: [kitchen.land](https://kitchen.land) (`kitchen-land-site`, hosted on AWS S3 + CloudFront)
- Web app: `app.kitchen.land`
