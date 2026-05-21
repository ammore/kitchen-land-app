import { collectTags, filterRecipes } from '../recipe-filter';
import type { Recipe } from '@/shared';

function recipe(over: Partial<Recipe> = {}): Recipe {
  return {
    recipe_id: 'r',
    user_id: 'u',
    title: 'Salmon Bowl',
    description: undefined,
    ingredients: [{ name: 'salmon', quantity: '1' }],
    instructions: '',
    prep_complexity: 'Easy',
    tags: [],
    created_at: '2026-01-01',
    times_used: 0,
    ...over,
  };
}

describe('collectTags', () => {
  it('returns unique, sorted tags across recipes', () => {
    const recipes = [
      recipe({ tags: ['weeknight', 'fish'] }),
      recipe({ tags: ['fish', 'quick'] }),
      recipe({ tags: [] }),
    ];

    expect(collectTags(recipes)).toEqual(['fish', 'quick', 'weeknight']);
  });

  it('ignores empty and whitespace-only tags', () => {
    const recipes = [recipe({ tags: ['ok', '', '   '] })];
    expect(collectTags(recipes)).toEqual(['ok']);
  });

  it('returns empty array when no recipes have tags', () => {
    expect(collectTags([recipe()])).toEqual([]);
  });
});

describe('filterRecipes', () => {
  const recipes = [
    recipe({
      recipe_id: 'r1',
      title: 'Salmon Bowl',
      tags: ['fish', 'quick'],
      ingredients: [{ name: 'salmon', quantity: '1' }, { name: 'rice', quantity: '1' }],
    }),
    recipe({
      recipe_id: 'r2',
      title: 'Kale Caesar',
      tags: ['salad', 'quick'],
      ingredients: [{ name: 'kale', quantity: '1' }, { name: 'parmesan', quantity: '1' }],
    }),
    recipe({
      recipe_id: 'r3',
      title: 'Beef Stew',
      tags: ['involved'],
      ingredients: [{ name: 'beef', quantity: '1' }],
      description: 'A hearty winter dish',
    }),
  ];

  it('returns everything when search and tags are empty', () => {
    expect(filterRecipes(recipes, '', [])).toHaveLength(3);
  });

  it('matches on title (case-insensitive)', () => {
    expect(filterRecipes(recipes, 'salmon', [])).toEqual([recipes[0]]);
    expect(filterRecipes(recipes, 'CAESAR', [])).toEqual([recipes[1]]);
  });

  it('matches on ingredient name', () => {
    expect(filterRecipes(recipes, 'parmesan', [])).toEqual([recipes[1]]);
  });

  it('matches on tag substring', () => {
    expect(filterRecipes(recipes, 'fish', [])).toEqual([recipes[0]]);
  });

  it('matches on description', () => {
    expect(filterRecipes(recipes, 'winter', [])).toEqual([recipes[2]]);
  });

  it('filters by single tag', () => {
    expect(filterRecipes(recipes, '', ['quick'])).toEqual([recipes[0], recipes[1]]);
  });

  it('requires ALL selected tags to be present (AND across tags)', () => {
    expect(filterRecipes(recipes, '', ['quick', 'fish'])).toEqual([recipes[0]]);
    expect(filterRecipes(recipes, '', ['quick', 'involved'])).toEqual([]);
  });

  it('combines search and tag filters (AND)', () => {
    expect(filterRecipes(recipes, 'kale', ['quick'])).toEqual([recipes[1]]);
    expect(filterRecipes(recipes, 'kale', ['fish'])).toEqual([]);
  });

  it('trims and ignores whitespace-only search', () => {
    expect(filterRecipes(recipes, '   ', [])).toHaveLength(3);
  });
});
