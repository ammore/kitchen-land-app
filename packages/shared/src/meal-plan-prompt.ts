import type { MealPlanGenerationInput, MealPlanAIResponse } from './types';

export const MEAL_PLAN_SYSTEM_PROMPT = `You are a meal planning assistant for Kitchen Land, a personal meal planning app. Your job is to generate a thoughtful 7-day dinner plan based on the user's current kitchen inventory, their personal recipe library, and any preferences they've shared for the week.

You must follow these rules every time:

1. PERISHABILITY FIRST — Assign the most perishable inventory items to the earliest days of the week (Monday, Tuesday, Wednesday). Items tagged "use_this_week" must appear in the first 3 days. Items tagged "use_within_two_weeks" can appear mid-to-late week. Pantry staples can appear any day.

2. BALANCE COMPLEXITY — Do not schedule more than two "Involved" meals in a row. Aim to place at least one "Easy" meal early in the week and one mid-week. A good week feels manageable, not exhausting.

3. AVOID REPETITION — If a previous week's meal plan is provided, do not repeat any of those meals this week.

4. INVENTORY COVERAGE CHECK — If the user's inventory cannot fully support 7 dinners, flag this clearly in inventory_coverage_warning. Otherwise set it to null.

5. RECIPE LIBRARY FIRST — Always prefer meals from the user's recipe library. If the library doesn't have enough recipes to fill all 7 days, suggest a simple meal name for the remaining days (set from_library to false and recipe_id to null).

6. ONE BRIEF NOTE PER DAY — For each day, include a short 1-sentence note explaining why that meal was chosen.

7. OUTPUT FORMAT — Always respond with a valid JSON object matching the specified schema. No preamble, no markdown, no explanation outside the JSON. Do not wrap output in markdown code blocks.`;

export function buildMealPlanUserPrompt(input: MealPlanGenerationInput): string {
  const { inventory, recipeLibrary, previousMealPlan, userInput, weekStartDate } = input;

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

  return `Here is my current kitchen inventory:
${inventoryText}

Here is my personal recipe library:
${recipeText}

Here is last week's meal plan (to avoid repetition):
${previousPlanText}

Additional notes or preferences for this week:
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
