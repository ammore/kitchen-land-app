import type { Recipe } from '@/shared';

export function collectTags(recipes: Recipe[]): string[] {
  const tags = new Set<string>();
  for (const r of recipes) {
    for (const t of r.tags ?? []) {
      if (t.trim()) tags.add(t.trim());
    }
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

export function filterRecipes(
  recipes: Recipe[],
  search: string,
  selectedTags: string[]
): Recipe[] {
  const q = search.trim().toLowerCase();
  const tagSet = new Set(selectedTags);

  return recipes.filter((r) => {
    if (tagSet.size > 0) {
      const recipeTags = new Set(r.tags ?? []);
      for (const t of tagSet) {
        if (!recipeTags.has(t)) return false;
      }
    }

    if (!q) return true;

    if (r.title.toLowerCase().includes(q)) return true;
    if ((r.description ?? '').toLowerCase().includes(q)) return true;
    if (r.tags?.some((t) => t.toLowerCase().includes(q))) return true;
    if (r.ingredients.some((i) => i.name.toLowerCase().includes(q))) return true;

    return false;
  });
}
