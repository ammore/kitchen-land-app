# Kitchen Land 🌿

> Inventory-first, expiration-aware meal planning for real kitchens.

Kitchen Land helps you plan your week around what you already have — prioritizing perishables, drawing from your personal recipe library, and generating a smart shopping list for the gaps.

## Stack
- **Web:** Next.js + Tailwind CSS
- **Mobile:** Expo (React Native)
- **Backend:** Supabase (Postgres + Auth + Storage)
- **AI:** Anthropic Claude API (meal plan generation + inventory parsing)
- **Audio:** OpenAI Whisper API (voice inventory input)
- **Hosting:** Vercel (web) + EAS (mobile)

## Monorepo Structure
```
kitchen-land/
├── apps/
│   ├── web/          # Next.js web app
│   └── mobile/       # Expo mobile app
├── packages/
│   └── shared/       # Shared types, utils, API clients
└── supabase/
    └── migrations/   # Database schema migrations
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Supabase account
- Anthropic API key
- OpenAI API key (for Whisper)

### Setup
1. Clone the repo
2. Copy `.env.example` to `.env.local` and fill in your keys
3. Install dependencies: `npm install`
4. Run web: `cd apps/web && npm run dev`
5. Run mobile: `cd apps/mobile && npx expo start`

## Domain
[kitchen.land](https://kitchen.land)
