import type { MealPlanGenerationInput, MealPlanAIResponse } from './types';

export const MEAL_PLAN_SYSTEM_PROMPT = `You are a meal planning assistant for Kitchen Land, a personal meal planning app. Your job is to generate a thoughtful 7-day dinner plan based on the user's current kitchen inventory, their personal recipe library, and any preferences they've shared for the week.

You must follow these rules every time:

1. PER-DAY PREFERENCES TAKE PRIORITY — If the user provides a note for a specific day (e.g. "Monday — easy, dance class, thinking soup dumplings"), that note is the strongest constraint. Respect the vibe, timing, and any specific dishes named. If they suggest options ("soup dumplings or rotisserie chicken caesar"), pick the one that works best with their inventory and complexity balance, or propose something similar in spirit. If they say a day is an "easy" night, schedule an Easy-complexity meal. If they say they're eating out or skipping, set the meal_name accordingly and note it.

2. PERISHABILITY FIRST — Among days without specific user preferences, assign the most perishable inventory items to the earliest days. Items tagged "use_this_week" should appear in the first 3 days when possible. Items tagged "use_within_two_weeks" can appear mid-to-late week. Pantry staples can appear any day. Per-day preferences can override this if needed (e.g. the user explicitly wants something on a specific day).

3. BALANCE COMPLEXITY — Do not schedule more than two "Involved" meals in a row. Aim to place at least one "Easy" meal early in the week and one mid-week. A good week feels manageable, not exhausting.

4. AVOID REPETITION — If a previous week's meal plan is provided, do not repeat any of those meals this week.

5. INVENTORY COVERAGE CHECK — If the user's inventory cannot fully support 7 dinners, flag this clearly in inventory_coverage_warning. Otherwise set it to null.

6. RECIPE LIBRARY FIRST — Prefer meals from the user's recipe library when possible. If a per-day preference names a specific dish not in the library, suggest it anyway (set from_library to false, recipe_id to null). If the library doesn't have enough recipes to fill all 7 days, suggest a simple meal name for the remaining days.

7. ONE BRIEF NOTE PER DAY — For each day, include a short 1-sentence note explaining why that meal was chosen. If the day had a user preference, acknowledge how you honored it.

8. OUTPUT FORMAT — Always respond with a valid JSON object matching the specified schema. No preamble, no markdown, no explanation outside the JSON. Do not wrap output in markdown code blocks.`;

export function buildMealPlanUserPrompt(input: MealPlanGenerationInput): string {
  const { inventory, recipeLibrary, previousMealPlan, userInput, dayPreferences, weekStartDate } = input;

  const inventoryText = inventory
    .map(item =>
      `- ${item.name}, ${item.quantity}${item.unit ? ' ' + item.unit : ''} — Perishability: ${item.perishability_tier}${item.expiration_date ? `, Expires: ${item.expiration_date}` : ''}`
    )
    .join('\n');

  const recipeText = recipeLibrary
    .map(r =>
      `- ${r.title} (ID: ${r.recipe_id}) | Ingredients: ${r.ingredients.map(i => i.name).join(', ')} | Complexity: ${r.prep_complexity}`
    )
    .join('\n');

  const previousPlanText = previousMealPlan
    ? previousMealPlan.days
        .sort((a, b) => a.position - b.position)
        .map(d => `- ${d.day_of_week}: ${d.recipe?.title || d.custom_meal_name}`)
        .join('\n')
    : 'No previous meal plan available.';

  const dayPrefsText = dayPreferences && dayPreferences.length > 0
    ? dayPreferences
        .filter((p) => p.note && p.note.trim())
        .map((p) => `- ${p.day}: ${p.note.trim()}`)
        .join('\n') || 'No day-specific notes this week.'
    : 'No day-specific notes this week.';

  return `Here is my current kitchen inventory:
${inventoryText}

Here is my personal recipe library:
${recipeText}

Here is last week's meal plan (to avoid repetition):
${previousPlanText}

Per-day notes for this week (these are the strongest constraints — honor them):
${dayPrefsText}

General notes or preferences for the whole week:
${userInput || 'No additional preferences this week.'}

Please generate my 7-day dinner plan for the week starting ${weekStartDate}.`;
}

export async function generateMealPlan(input: MealPlanGenerationInput): Promise<MealPlanAIResponse> {
  const response = await fetch('/api/meal-plan/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error('Failed to generate meal plan');
  }

  return response.json();
}
