'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Recipe } from '@/shared';
import { createClient } from '@/lib/supabase/client';
import { fetchRecipes } from '@/lib/recipes';
import { collectTags, filterRecipes } from '@/lib/recipe-filter';

const COMPLEXITY_COLORS: Record<string, string> = {
  Easy: 'bg-green-100 text-green-800',
  Medium: 'bg-amber-100 text-amber-800',
  Involved: 'bg-red-100 text-red-800',
};

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  useEffect(() => {
    const supabase = createClient();
    fetchRecipes(supabase)
      .then(setRecipes)
      .catch((err) => setError(err.message || 'Failed to load recipes'))
      .finally(() => setLoading(false));
  }, []);

  const allTags = useMemo(() => collectTags(recipes), [recipes]);
  const filtered = useMemo(
    () => filterRecipes(recipes, search, selectedTags),
    [recipes, search, selectedTags]
  );

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  const hasRecipes = recipes.length > 0;
  const isFiltering = search.trim().length > 0 || selectedTags.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Recipes</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading
              ? 'Loading...'
              : isFiltering
                ? `${filtered.length} of ${recipes.length} recipe${recipes.length !== 1 ? 's' : ''}`
                : `${recipes.length} recipe${recipes.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <Link
          href="/recipes/new"
          className="bg-sage-600 hover:bg-sage-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          + Add recipe
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {hasRecipes && (
        <div className="space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, ingredient, or tag…"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {allTags.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                      active
                        ? 'bg-sage-600 text-white border-sage-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-sage-300'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
              {selectedTags.length > 0 && (
                <button
                  onClick={() => setSelectedTags([])}
                  className="text-xs px-2 py-1 text-gray-500 hover:text-sage-700"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!loading && recipes.length === 0 && !error && (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl">
          <p className="text-gray-400 text-lg">No recipes yet.</p>
          <p className="text-gray-400 text-sm mt-1">
            Upload a screenshot or PDF of a recipe, paste one in, or type it out.
          </p>
          <Link
            href="/recipes/new"
            className="inline-block mt-4 bg-sage-600 hover:bg-sage-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Add your first recipe
          </Link>
        </div>
      )}

      {hasRecipes && filtered.length === 0 && (
        <div className="text-center py-10 bg-white border border-gray-200 rounded-xl">
          <p className="text-gray-400 text-sm">No recipes match your filters.</p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedTags([]);
            }}
            className="text-sm text-sage-700 hover:text-sage-800 mt-2"
          >
            Clear filters
          </button>
        </div>
      )}

      {filtered.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((r) => (
            <li key={r.recipe_id}>
              <Link
                href={`/recipes/${r.recipe_id}`}
                className="block bg-white border border-gray-200 hover:border-sage-300 hover:shadow-sm rounded-xl p-4 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-sage-800">{r.title}</h3>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                      COMPLEXITY_COLORS[r.prep_complexity] ?? 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {r.prep_complexity}
                  </span>
                </div>
                {r.description && (
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">{r.description}</p>
                )}
                <div className="flex items-center gap-3 mt-3 text-xs text-gray-400">
                  {r.prep_time_minutes && <span>{r.prep_time_minutes} min</span>}
                  <span>{r.ingredients.length} ingredient{r.ingredients.length !== 1 ? 's' : ''}</span>
                  {r.source_file_path && <span className="text-peach-500">📎 File</span>}
                  {r.source_url && <span className="text-sage-600">🔗 URL</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
