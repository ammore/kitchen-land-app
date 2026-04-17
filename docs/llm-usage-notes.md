# Kitchen Land — LLM Usage & Open Questions

Notes for AI model research. Shareable context for Claude Desktop.

## Stack context
- Next.js 14 App Router, API routes on Vercel serverless
- Two providers in use: **Anthropic** (Claude) and **OpenAI** (Whisper only)
- All LLM calls are server-side — API keys never touch the browser

---

## Current LLM touchpoints

### 1. Inventory parse
**Endpoint:** `POST /api/inventory/parse`
**Current model:** `claude-sonnet-4-20250514` (Sonnet 4)
**Input:** JSON body `{ text: string }` — user types or pastes a free-form grocery list
  (e.g. "2 salmon fillets, a bunch of kale, half a bag of rice...")
**Output:** JSON array of structured items with `name`, `quantity`, `unit`, `category` (enum),
  `perishability_tier` (enum), `expiration_date`
**Multimodal:** no — text only
**Frequency:** Low-to-moderate. User action, once per shopping trip.
**Typical size:** Input ~100–500 tokens, output ~500–1500 tokens
**Quality sensitivity:** Moderate — mis-categorizing produce as pantry is annoying but
  recoverable. Perishability inference is the most valuable part.
**System prompt:** Short structured prompt with category/tier enums + "Return ONLY valid JSON array."

### 2. Voice transcription
**Endpoint:** `POST /api/inventory/transcribe`
**Current model:** **OpenAI Whisper-1** (not Claude)
**Input:** FormData with audio file
**Output:** `{ text: string }` — raw transcription, then fed into `/api/inventory/parse`
**Multimodal:** audio-only
**Frequency:** Not wired to UI yet — currently dormant
**Quality sensitivity:** Moderate — kitchen vocab has a lot of proper nouns
  ("gochujang", "castelvetrano") that transcription often mangles
**Note:** Anthropic doesn't offer audio input yet so Whisper stays

### 3. Recipe parse
**Endpoint:** `POST /api/recipes/parse`
**Current model:** `claude-sonnet-4-20250514` (Sonnet 4)
**Input:** One of:
- JSON `{ text: string }` — pasted recipe text
- JSON `{ url: string }` — server fetches the page, strips `<script>/<style>/<noscript>`,
  passes ~50KB of cleaned HTML
- FormData with image (JPEG/PNG/GIF/WebP) — base64-encoded, sent as vision input
- FormData with PDF — base64-encoded, sent as `document` type
- FormData with HTML file — same stripping pipeline as URL

**Output:** Structured recipe JSON: `title`, `description`, `ingredients[]`, `instructions`,
  `prep_complexity` (enum), `prep_time_minutes`, `tags[]`
**Multimodal:** **YES** — this is the one feature that needs vision + document parsing
**Frequency:** User action, once per recipe added. Probably a burst at onboarding, then occasional.
**Typical size:** Input can be large (50KB of HTML, or a full-page image), output ~1500–3000 tokens
**Quality sensitivity:** **High** — this is the highest-value feature where quality matters most.
  OCR of cookbook photos with cursive fonts is the hard case. Users will spot-check against the
  original, but good extraction saves them from typing everything out.
**System prompt:** Long, covers ingredient formatting rules (don't convert units), complexity
  heuristics, tag inference, HTML noise-ignoring instructions.

### 4. Meal plan generation
**Endpoint:** `POST /api/meal-plan/generate`
**Current model:** `claude-sonnet-4-20250514` (Sonnet 4)
**Input:** JSON body with:
- `inventory[]` — all active inventory items with perishability tiers + expiration dates
- `recipeLibrary[]` — titles, IDs, ingredient names, complexity (no instructions — to save tokens)
- `previousMealPlan` (optional) — for anti-repetition
- `dayPreferences[]` — per-day notes (e.g. "Monday — easy, dance class, thinking soup dumplings")
- `userInput` — free-text week-wide preferences
- `weekStartDate`

**Output:** Structured JSON with:
- 7 days × `{ day, meal_name, recipe_id, from_library, key_inventory_items_used, complexity, note }`
- `inventory_coverage_warning` (string or null)
- `shopping_list_gaps[]` — ingredients needed but not in inventory

**Multimodal:** no — text only
**Frequency:** User action, once per week per user
**Typical size:** Input ~2000–4000 tokens, output ~2000–4000 tokens
  (bumped `max_tokens` to 4096 after hitting truncation)
**Quality sensitivity:** Moderate — structured output task with clear rules. Reasoning matters
  for per-day preference respect ("they said soup dumplings, so I'll suggest that even though
  it's not in their library") and complexity balancing.
**System prompt:** 8 numbered rules including perishability priority, per-day preference respect
  (newly the strongest rule), complexity balance, no-repeats, library-first.

---

## Open questions for model research

1. **Meal plan generation** — Haiku 4.5 vs Sonnet 4/4.6? Mostly rule-following on structured JSON.
   How good is Haiku at multi-constraint reasoning ("balance complexity AND use perishables first
   AND respect per-day notes")?
2. **Recipe parse (vision)** — Is Haiku 4.5 vision quality good enough for cookbook OCR,
   or is Sonnet worth the premium here?
3. **Inventory parse** — Haiku is probably fine, but is there even a cheaper/faster option worth trying?
4. **Prompt caching** — we hit the recipe parse prompt ~1 per new recipe. Meal plan system prompt
   is static and hits every week. Could cut input cost materially.
5. **Extended thinking** — any of these benefit from explicit reasoning? My guess: meal plan *might*,
   recipe parse probably not (it's pattern recognition).

---

## Open design question: inventory ↔ meal plan gap calculation

### The fundamental problem

Three sub-problems, each with different difficulty:

1. **What's needed this week** — sum ingredients across all 7 meals
2. **Name matching** — "kale" in recipe vs "dinosaur kale, 1 bunch" in inventory
3. **Quantity math** — "1 cup kale" in recipe vs "1 bunch" in inventory (different units)

LLMs are actually **bad** at #1 and #3 (they miscount, hallucinate totals, fumble unit conversion)
and **good** at #2 (semantic matching). Code is the opposite.

### Three approaches, simplest to most robust

**A. Current state: LLM does everything inline**
LLM returns `shopping_list_gaps[]` alongside the meal plan. Cheap to build, but the gap list is
best-effort. AI often double-counts, forgets items, or invents quantities.

**B. Hybrid (recommended for V1)**
- LLM picks meals (its strong suit)
- **Code** sums ingredients across the 7 chosen recipes' JSONB lists
- **Code** does fuzzy name matching against inventory (lowercase + trim + plural-strip + substring)
- **Code** flags every needed ingredient as "in stock" or "need to buy"
- **Skip quantity math entirely in V1** — just "do you have it, yes/no"

Testable, deterministic, debuggable. ~150 lines of code.

Edge cases:
- Custom meals (no recipe in library → ingredients unknown). Options:
  (a) exclude from gap calc, (b) second LLM call to generate ingredient list for the custom meal
  only, (c) show as "unplanned ingredients — you figure it out"
- "You have kale but only a little" — we don't try to judge. If it's in inventory, we say you have it.

**C. Canonical ingredient catalog (V2)**
- Every recipe ingredient gets normalized to a canonical ingredient at save time
  (one LLM call per recipe)
- Every inventory item gets normalized at add time
- Matching becomes a clean SQL join on `canonical_ingredient_id`
- Unit conversion becomes tractable because we know the canonical form
- Adds a whole table, migration, and one-time migration of existing data

Better long-term foundation. Real investment (~4-6 hours). Only worth it once enough users hit
the edge cases.

### Recommendation

**Build B now** as the "Shopping List" feature. It's what the Shopping List page should actually
do — not just display the LLM's guess from the meal plan response, but recompute it from the
saved plan's recipe IDs. If you swap a meal, the shopping list updates automatically.

Architecture:
```
GET /meal-plan          → shows saved plan
  → computes gaps via lib/shopping-list.ts (pure TS)
  → renders gap list inline OR on a separate /shopping-list page
```

Lib shape:
```ts
computeShoppingList(plan, inventory): {
  inStock: Ingredient[],
  needed: Ingredient[],
  unknown: string[]  // custom meals we couldn't analyze
}
```

### Questions for research

1. For approach B, how robust is fuzzy name matching without an LLM in the loop? Worth a small
   LLM normalization pass just for matching, or is string-level enough?
2. For approach C, when does the cost/complexity become worth it? How many recipes/inventory
   items before matching failures become a daily annoyance?
3. Unit conversion — any LLM-friendly way to handle "1 bunch" vs "1 cup" without hallucinating?
   Or is this a problem best left to users?
4. Is there a middle-ground approach I'm missing — e.g. LLM does normalization lazily only for
   the ingredients that don't match by string?
