import { buildMealPlanUserPrompt } from '../meal-plan-prompt';
import type { MealPlanGenerationInput } from '../types';

function baseInput(overrides: Partial<MealPlanGenerationInput> = {}): MealPlanGenerationInput {
  return {
    inventory: [
      {
        item_id: '1',
        user_id: 'u',
        name: 'salmon',
        quantity: '2',
        unit: 'lbs',
        category: 'Protein',
        perishability_tier: 'use_this_week',
        source: 'manual',
        added_at: '2026-04-14',
        used: false,
      },
    ],
    recipeLibrary: [
      {
        recipe_id: 'r1',
        user_id: 'u',
        title: 'Kale Caesar',
        ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
        prep_complexity: 'Easy',
        created_at: '2026-04-14',
        times_used: 0,
      },
    ],
    weekStartDate: '2026-04-20',
    ...overrides,
  };
}

describe('buildMealPlanUserPrompt', () => {
  it('includes inventory and recipes', () => {
    const prompt = buildMealPlanUserPrompt(baseInput());

    expect(prompt).toContain('salmon');
    expect(prompt).toContain('Kale Caesar');
    expect(prompt).toContain('2026-04-20');
  });

  it('notes when no day preferences are provided', () => {
    const prompt = buildMealPlanUserPrompt(baseInput());
    expect(prompt).toContain('No day-specific notes this week.');
  });

  it('includes day preferences when provided', () => {
    const prompt = buildMealPlanUserPrompt(
      baseInput({
        dayPreferences: [
          { day: 'Monday', note: 'easy, dance class — soup dumplings or rotisserie chicken caesar' },
          { day: 'Friday', note: 'eating out' },
        ],
      })
    );

    expect(prompt).toContain('Monday: easy, dance class — soup dumplings or rotisserie chicken caesar');
    expect(prompt).toContain('Friday: eating out');
  });

  it('ignores empty day preference notes', () => {
    const prompt = buildMealPlanUserPrompt(
      baseInput({
        dayPreferences: [
          { day: 'Monday', note: '  ' },
          { day: 'Tuesday', note: 'something vegetarian' },
        ],
      })
    );

    expect(prompt).not.toMatch(/Monday:\s*$/m);
    expect(prompt).toContain('Tuesday: something vegetarian');
  });

  it('includes the general preferences string', () => {
    const prompt = buildMealPlanUserPrompt(
      baseInput({ userInput: 'prefer fish on weekdays' })
    );

    expect(prompt).toContain('prefer fish on weekdays');
  });
});
