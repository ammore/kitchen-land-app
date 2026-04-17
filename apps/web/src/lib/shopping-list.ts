import type { InventoryItem, RecipeIngredient, ShoppingCategory } from '@/shared';
import type { SavedMealPlan } from './meal-plan';

/**
 * Normalize an ingredient/inventory name for fuzzy matching.
 *
 * - Lowercase + trim whitespace + collapse internal whitespace
 * - Strip common English plural endings
 * - Strip trailing descriptors like ", chopped" / " (fresh)"
 *
 * Intentionally lossy — false positives ("kale" matching "lacinato kale") are
 * better than false negatives ("kale" not matching "kale, chopped") in the
 * shopping-list UX. A user can always add something manually.
 */
export function normalizeIngredientName(raw: string): string {
  if (!raw) return '';
  let n = raw.toLowerCase().trim();

  // Strip trailing descriptors: ", chopped", " (fresh)", etc.
  n = n.replace(/[,(].*$/, '').trim();

  // Collapse whitespace
  n = n.replace(/\s+/g, ' ');

  // Plural stripping — only strip "-es" for words that actually take it
  // (-ses, -xes, -zes, -ches, -shes, -oes). Otherwise fall through to -s
  // so "apples" → "apple" (not "appl").
  if (n.endsWith('ies') && n.length > 4) {
    n = n.slice(0, -3) + 'y';
  } else if (n.endsWith('ves') && n.length > 4) {
    n = n.slice(0, -3) + 'f';
  } else if (/(?:ses|xes|zes|ches|shes|oes)$/.test(n) && n.length > 3) {
    n = n.slice(0, -2);
  } else if (n.endsWith('s') && !n.endsWith('ss') && n.length > 3) {
    n = n.slice(0, -1);
  }

  return n;
}

/**
 * Match a recipe ingredient against the user's inventory.
 *
 * Returns true if any inventory item looks like the ingredient. Uses:
 * - Exact match on normalized names
 * - Substring match in either direction (recipe "kale" vs inventory
 *   "dinosaur kale", recipe "chicken breast" vs inventory "chicken")
 */
export function matchInventory(
  ingredientName: string,
  inventory: InventoryItem[]
): InventoryItem | null {
  const target = normalizeIngredientName(ingredientName);
  if (!target) return null;

  const candidates = inventory.map((item) => ({
    item,
    normalized: normalizeIngredientName(item.name),
  }));

  // 1. Exact match
  const exact = candidates.find((c) => c.normalized === target);
  if (exact) return exact.item;

  // 2. Substring match (either direction)
  const substringTokens = target.split(' ').filter((t) => t.length >= 3);
  if (substringTokens.length === 0) return null;

  const substringMatch = candidates.find((c) => {
    if (c.normalized.includes(target) || target.includes(c.normalized)) return true;
    // Any 3+ char token from the recipe ingredient appearing in inventory name
    return substringTokens.some((token) => c.normalized.includes(token));
  });

  return substringMatch?.item ?? null;
}

export interface ShoppingListLine {
  ingredient: string;     // canonical display name (first seen)
  quantity: string;        // first seen quantity (V1 doesn't sum)
  unit?: string | null;
  for_meals: string[];     // recipe titles that need this ingredient
  category: ShoppingCategory;
  inventory_item_id?: string; // set when matched
}

export interface ComputedShoppingList {
  needed: ShoppingListLine[];
  in_stock: ShoppingListLine[];
  unplanned: string[];     // meal names (custom meals we can't introspect)
}

/**
 * Walk the saved meal plan's days, collect ingredients from each library
 * recipe, dedupe across days, and split into what you have vs. what you need.
 *
 * Custom meals (from_library = false, no recipe_id) go into `unplanned`
 * because we don't have their ingredient lists.
 */
export function computeShoppingList(
  plan: SavedMealPlan,
  inventory: InventoryItem[]
): ComputedShoppingList {
  const activeInventory = inventory.filter((i) => !i.used);

  // Key = normalized ingredient name
  const accumulator = new Map<string, ShoppingListLine>();
  const unplanned: string[] = [];

  for (const day of plan.days) {
    if (!day.recipe || !day.recipe.ingredients) {
      if (day.custom_meal_name) {
        unplanned.push(`${day.day_of_week}: ${day.custom_meal_name}`);
      }
      continue;
    }

    const recipeTitle = day.recipe.title;
    const ingredients = day.recipe.ingredients as RecipeIngredient[];

    for (const ing of ingredients) {
      const key = normalizeIngredientName(ing.name);
      if (!key) continue;

      if (accumulator.has(key)) {
        const existing = accumulator.get(key)!;
        if (!existing.for_meals.includes(recipeTitle)) {
          existing.for_meals.push(recipeTitle);
        }
      } else {
        accumulator.set(key, {
          ingredient: ing.name,
          quantity: ing.quantity,
          unit: ing.unit ?? undefined,
          for_meals: [recipeTitle],
          category: 'Other',
        });
      }
    }
  }

  const needed: ShoppingListLine[] = [];
  const in_stock: ShoppingListLine[] = [];

  for (const line of accumulator.values()) {
    const match = matchInventory(line.ingredient, activeInventory);
    if (match) {
      in_stock.push({ ...line, inventory_item_id: match.item_id });
    } else {
      needed.push(line);
    }
  }

  // Sort alphabetically within each bucket for stable UI
  needed.sort((a, b) => a.ingredient.localeCompare(b.ingredient));
  in_stock.sort((a, b) => a.ingredient.localeCompare(b.ingredient));

  return { needed, in_stock, unplanned };
}
