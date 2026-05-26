# Kitchen Land — Parking Lot

Features, ideas, and improvements to revisit later. Not a roadmap — just a place
to capture things without losing them.

Organize by **Idea** → **Why** → **Rough sizing** → **Notes** (optional).

---

## Features

### Shopping list page (code-computed gaps)
**Why:** Replace the LLM's best-guess `shopping_list_gaps` with a deterministic
calculation from saved plan's recipe IDs + current inventory. Updates automatically
if a meal is swapped. See `llm-usage-notes.md` for full design doc.
**Rough sizing:** ~1 hr including tests. V1 skips quantity math, just "have it / don't have it."

### Browser extension — quick-save recipes
**Why:** Click a button on any recipe page → posts to Kitchen Land API → recipe shows
up in the library. Complements the URL input mode but removes all friction.
**Rough sizing:** 2–3 hours. Chrome manifest, content script, OAuth or token auth back
to the app, endpoint that accepts the pre-scraped recipe.
**Notes:** Could piggyback on existing `/api/recipes/parse` with URL mode for V1.

### Voice input for inventory
**Why:** Already have the Whisper endpoint (`/api/inventory/transcribe`) — not wired
to UI. Hands-free unloading groceries is a real use case.
**Rough sizing:** 30–45 min. Mic capture with MediaRecorder, send blob to endpoint,
pipe text into the AI parse flow.

### Mark day as cooked
**Why:** Bumps `times_used` and `last_used_at` on the recipe. Feeds future features
like "your most-used recipes" and avoiding back-to-back repeats.
**Rough sizing:** 20 min. Button on each saved meal plan day.

### Cooking mode (interactive recipe checklist)
**Why:** When you're actually cooking, the recipe becomes a list of things to do.
Check off ingredients as you prep them and steps as you complete them. Stops you from
losing your place when you glance at your phone with messy hands.
**Rough sizing:** 2–3 hrs. Per-recipe "Cook this" view with:
- Ingredient checkboxes (for mise en place)
- Step checkboxes, one at a time or full list
- Larger type / landscape-friendly layout for phones propped on counters
- Keep cooking-mode state in localStorage so a refresh doesn't lose progress
- On finish, prompt "Mark as cooked" which bumps `times_used`

### Time-sequenced prep plan (timing-aware recipe reformat)
**Why:** Most recipes bury critical timing info inside steps. "Marinate chicken for
4 hours" is a day-planning thing, not a "step 2" thing. Reformat recipes so the first
thing the user sees is a timeline:
- 6 hours before dinner: marinate chicken
- 1 hour before: preheat oven
- 20 min before: start rice
- T-minus dinner: sear and serve

Could be generated at parse time (LLM extracts time-offsets from the instructions)
and stored alongside the recipe, OR computed on-the-fly when the user picks a target
dinner time.
**Rough sizing:** 3–4 hrs. Parse-time extraction + a new `prep_timeline` JSONB column +
UI on the recipe detail page. Tricky prompt design — the LLM needs to infer timing from
natural language ("let rest 10 minutes" vs "refrigerate overnight").

### Prep reminders & notifications
**Why:** Ties directly to the time-sequenced plan above. Once we know a recipe needs
a 4-hour marinate, we can notify the user to start prepping at the right time. "Dinner
is at 6:30 — it's time to start the marinade."
**Rough sizing:** Significant — web push (iOS 16.4+ support is still spotty), user
opt-in flow, server-side scheduler (cron or background jobs), per-user timezones,
per-meal dinner time. Start with a simpler version: a per-day "dinner time" setting
on the meal plan, and an email/calendar export with prep alerts baked in. Upgrade to
push once the feature earns its keep.
**Notes:** Probably the highest-effort feature in this doc. Good candidate for "prove
value with email or .ics export first, add push later."

### Prepped-meals inventory (get-out-of-jail-free cards)
**Why:** Frozen lasagna, a quart of soup, leftover stew — these are zero-effort
meals you can drop into the plan on a busy night to bail yourself out. They're
not "ingredients I could cook" (inventory) and not "things I'd cook from scratch"
(recipes). Today there's no place to track them, so the planner can't suggest
them and the swap flow can't offer them as an easy-night option.

What this would unlock:
- AI plans an "easy" day → reaches for a prepped meal first
- User clicks Swap on a busy day → "Use one of your freezer meals?" as a
  one-tap option
- Mark-as-cooked decrements the stash count; when it hits 0, it disappears
  from suggestions until restocked

**Rough sizing:** Multi-hour. Schema: probably a new `prepped_meals` table
(name, count, location, made_on, expires_on, link to source recipe). The
planner prompt needs a section listing prepped meals with the rule "prefer
these on Easy or user-flagged busy days." Swap-day prompt gets the same.

**Notes:** Open design questions:
- New entity, not a flag on `recipes` — cooking is done, so no
  ingredients/instructions are needed. Just identity + count + expiry.
- Optionally link back to the source recipe ("I made my saved lasagna and
  froze half") so the user can re-cook it later.
- Phase 2: AI proactively suggests batch-cooking when it sees a free
  weekend day + perishable inventory ("Saturday's open — double the
  lasagna and freeze half?").

### Recipe search & tag filtering
**Why:** Library will grow past what's browsable in a grid.
**Rough sizing:** 1 hr. Client-side search over title/tags/ingredients; tag chips at top.

### "Recipe used in this plan" back-link
**Why:** From a recipe detail page, show which meal plans have included it and when.
**Rough sizing:** 30 min. Query meal_plan_days by recipe_id, show history.

### Dietary preferences on profile
**Why:** Persist across weeks instead of re-typing in the preferences textarea.
**Rough sizing:** 1 hr. Add fields to profiles table, pull into the meal plan prompt.

### Multiple users / households
**Why:** Shared inventory and recipes for a household. Currently everything is per-user.
**Rough sizing:** Multi-day. New `households` table, RLS reshape, invite flow.

### Mobile app
**Why:** Expo scaffold already exists. Kitchen-side use is inherently phone-first.
**Rough sizing:** Significant — auth, state sync, all UIs rebuilt in React Native.
**Notes:** Mobile Safari on app.kitchen.land works fine for now.

---

## LLM / model improvements

### Prompt caching for meal plan system prompt
**Why:** 8 numbered rules, same every call. Easy input-cost win.
**Rough sizing:** 15 min. Anthropic SDK supports `cache_control` headers.

### Tune recipe parse model per input type
**Why:** Use Haiku for pasted text (cheap), Sonnet for images/PDFs (quality matters).
**Rough sizing:** 20 min. Route inside `/api/recipes/parse`.

### Switch meal plan generation to Haiku 4.5
**Why:** Cheaper and faster; structured output task doesn't need Sonnet-level reasoning
(probably). Needs real-world testing.
**Rough sizing:** 5 min to switch; real work is evaluating quality.

### Canonical ingredient catalog (V2 of shopping list)
**Why:** Makes ingredient matching reliable once we have enough recipes/items to hit
the edge cases of simple fuzzy matching. See `llm-usage-notes.md` for details.
**Rough sizing:** 4–6 hours. New table, migration, LLM normalization at recipe-save time,
unit-aware quantity math.

### Suggest swaps on a saved plan
**Why:** "I don't feel like soup dumplings tonight — what else?" One-day regeneration.
**Rough sizing:** 1 hr. Call the meal plan endpoint with constraints to change just one day.

### Wire up previous-week anti-repetition
**Why:** The Claude prompt already has a "don't repeat last week's meals" rule, but the
meal plan page isn't sending `previousMealPlan` to the API, so the rule never fires.
Wiring this up means Plan B won't repeat anything from Plan A. By Plan C, Plan A's meals
are fair game again (only the immediately prior plan is passed).
**Rough sizing:** 15 min. Fetch the most recent archived plan in the generate handler
and include it in the request body.
**Notes:** If the library is small (2–3 recipes), this could over-constrain the AI and
lead to worse plans. Might need a "only apply if library size > N" guard.

---

## UX polish

### Onboarding / empty-state improvements
**Why:** First-run with 0 recipes and 0 inventory is a dead end. Suggest seeding
with a "try it with sample data" option.
**Rough sizing:** 1 hr.

### Recipe edit after save
**Why:** Right now you can only edit a recipe during the initial save review.
Need an "edit" flow from the recipe detail page.
**Rough sizing:** 30 min. Reuse RecipeEditForm, add update fn to recipes lib.

### Inventory editing
**Why:** Can add and delete but can't edit quantity/expiration/etc. after adding.
**Rough sizing:** 30 min.

### Meal plan print / export view
**Why:** Some users might want to pin the week to the fridge.
**Rough sizing:** 30 min. `?print=true` styling.

---

## Infrastructure / housekeeping

### Re-introduce shared package for mobile app
**Why:** Inlined `src/shared/` into apps/web to unblock Vercel deploy. If/when mobile
lands, restore the workspace setup or use a different sharing strategy.
**Rough sizing:** Depends on how mobile lands.

### Observability
**Why:** Right now runtime errors only surface if you check Vercel logs. Add Sentry or
similar so we learn about failures in production.
**Rough sizing:** 30 min for Sentry.

### CI on pushes to main
**Why:** Currently manual `npx jest && npx playwright test` before deploy.
**Rough sizing:** 30 min GitHub Actions workflow.

---

## Notes (add your own here)

<!-- Use this section to capture ideas as they come up. Move them into the sections
     above when you want to flesh them out. -->
