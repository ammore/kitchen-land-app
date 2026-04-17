import {
  normalizeIngredientName,
  matchInventory,
  computeShoppingList,
} from '../shopping-list';
import type { InventoryItem, Recipe } from '@/shared';
import type { SavedMealPlan } from '../meal-plan';

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    item_id: `item-${Math.random()}`,
    user_id: 'u',
    name: 'Kale',
    quantity: '1',
    unit: 'bunch',
    category: 'Produce',
    perishability_tier: 'use_this_week',
    source: 'manual',
    added_at: '2026-04-16',
    used: false,
    ...overrides,
  };
}

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    recipe_id: `r-${Math.random()}`,
    user_id: 'u',
    title: 'Kale Caesar',
    ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
    prep_complexity: 'Easy',
    created_at: '2026-04-16',
    times_used: 0,
    ...overrides,
  };
}

function makePlan(dayOverrides: Array<Partial<SavedMealPlan['days'][number]>>): SavedMealPlan {
  return {
    plan_id: 'p1',
    user_id: 'u',
    week_start_date: '2026-04-20',
    created_at: '2026-04-16',
    status: 'active',
    days: dayOverrides.map((d, i) => ({
      day_id: `d${i}`,
      plan_id: 'p1',
      day_of_week: 'Monday',
      position: i,
      from_library: true,
      ...d,
    })) as SavedMealPlan['days'],
  };
}

describe('normalizeIngredientName', () => {
  it('lowercases and trims', () => {
    expect(normalizeIngredientName('  Kale  ')).toBe('kale');
  });

  it('strips parentheticals and post-comma descriptors', () => {
    expect(normalizeIngredientName('kale, chopped')).toBe('kale');
    expect(normalizeIngredientName('olive oil (extra virgin)')).toBe('olive oil');
  });

  it('handles common plurals', () => {
    expect(normalizeIngredientName('apples')).toBe('apple');
    expect(normalizeIngredientName('tomatoes')).toBe('tomato');
    expect(normalizeIngredientName('berries')).toBe('berry');
    expect(normalizeIngredientName('leaves')).toBe('leaf');
    expect(normalizeIngredientName('dishes')).toBe('dish');
  });

  it('does not strip -ss endings', () => {
    expect(normalizeIngredientName('grass')).toBe('grass');
  });
});

describe('matchInventory', () => {
  it('exact match wins', () => {
    const match = matchInventory('Kale', [makeItem({ name: 'kale' })]);
    expect(match).not.toBeNull();
  });

  it('substring match: recipe "kale" matches inventory "dinosaur kale"', () => {
    const match = matchInventory('kale', [makeItem({ name: 'Dinosaur Kale' })]);
    expect(match).not.toBeNull();
  });

  it('substring match: recipe "chicken breast" matches inventory "chicken"', () => {
    const match = matchInventory('chicken breast', [makeItem({ name: 'chicken' })]);
    expect(match).not.toBeNull();
  });

  it('returns null when no match', () => {
    const match = matchInventory('saffron', [makeItem({ name: 'kale' })]);
    expect(match).toBeNull();
  });

  it('ignores used inventory items (caller responsibility)', () => {
    // matchInventory itself doesn't filter used items; caller does.
    // This verifies it still matches a used item if passed one.
    const match = matchInventory('kale', [makeItem({ name: 'kale', used: true })]);
    expect(match).not.toBeNull();
  });
});

describe('computeShoppingList', () => {
  it('splits into needed vs in-stock based on inventory', () => {
    const plan = makePlan([
      {
        day_of_week: 'Monday',
        recipe_id: 'r1',
        recipe: makeRecipe({
          recipe_id: 'r1',
          title: 'Kale Caesar',
          ingredients: [
            { name: 'kale', quantity: '1', unit: 'bunch' },
            { name: 'parmesan', quantity: '1/2', unit: 'cup' },
          ],
        }),
      },
    ]);

    const inventory = [makeItem({ name: 'kale' })];

    const result = computeShoppingList(plan, inventory);

    expect(result.needed.map((n) => n.ingredient.toLowerCase())).toContain('parmesan');
    expect(result.in_stock.map((n) => n.ingredient.toLowerCase())).toContain('kale');
    expect(result.unplanned).toHaveLength(0);
  });

  it('dedupes ingredients across multiple recipes', () => {
    const plan = makePlan([
      {
        day_of_week: 'Monday',
        recipe_id: 'r1',
        recipe: makeRecipe({
          recipe_id: 'r1',
          title: 'Kale Caesar',
          ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
        }),
      },
      {
        day_of_week: 'Tuesday',
        recipe_id: 'r2',
        recipe: makeRecipe({
          recipe_id: 'r2',
          title: 'Kale Smoothie',
          ingredients: [{ name: 'kale', quantity: '2', unit: 'cups' }],
        }),
      },
    ]);

    const result = computeShoppingList(plan, []);

    expect(result.needed).toHaveLength(1);
    expect(result.needed[0].for_meals).toEqual(['Kale Caesar', 'Kale Smoothie']);
  });

  it('flags custom meals as unplanned', () => {
    const plan = makePlan([
      {
        day_of_week: 'Friday',
        from_library: false,
        custom_meal_name: 'Pizza night',
      },
    ]);

    const result = computeShoppingList(plan, []);
    expect(result.unplanned).toContain('Friday: Pizza night');
  });

  it('excludes used inventory when matching', () => {
    const plan = makePlan([
      {
        day_of_week: 'Monday',
        recipe_id: 'r1',
        recipe: makeRecipe({
          ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }],
        }),
      },
    ]);

    const inventory = [makeItem({ name: 'kale', used: true })];

    const result = computeShoppingList(plan, inventory);

    expect(result.needed.map((n) => n.ingredient.toLowerCase())).toContain('kale');
    expect(result.in_stock).toHaveLength(0);
  });

  it('sorts both buckets alphabetically', () => {
    const plan = makePlan([
      {
        day_of_week: 'Monday',
        recipe_id: 'r1',
        recipe: makeRecipe({
          ingredients: [
            { name: 'tomato', quantity: '1', unit: '' },
            { name: 'apple', quantity: '1', unit: '' },
            { name: 'basil', quantity: '1', unit: 'bunch' },
          ],
        }),
      },
    ]);

    const result = computeShoppingList(plan, []);
    const names = result.needed.map((n) => n.ingredient);
    expect(names).toEqual(['apple', 'basil', 'tomato']);
  });
});
