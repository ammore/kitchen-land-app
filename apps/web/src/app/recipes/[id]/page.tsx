'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { Recipe } from '@/shared';
import { createClient } from '@/lib/supabase/client';
import { fetchRecipeById, getRecipeFileUrl, deleteRecipe } from '@/lib/recipes';
import { fetchPlansUsingRecipe, type RecipeUsage } from '@/lib/meal-plan';
import { formatInstructions } from '@/lib/format';

interface Props {
  params: { id: string };
}

export default function RecipeDetailPage({ params }: Props) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [usages, setUsages] = useState<RecipeUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      try {
        const [r, planUsages] = await Promise.all([
          fetchRecipeById(supabase, params.id),
          fetchPlansUsingRecipe(supabase, params.id),
        ]);

        if (!r) {
          setError('Recipe not found.');
          return;
        }
        setRecipe(r);
        setUsages(planUsages);

        if (r.source_file_path) {
          const url = await getRecipeFileUrl(supabase, r.source_file_path);
          setSourceUrl(url);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load recipe');
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [params.id]);

  async function handleDelete() {
    if (!recipe) return;
    if (!confirm(`Delete "${recipe.title}"? This cannot be undone.`)) return;

    setDeleting(true);
    try {
      const supabase = createClient();
      await deleteRecipe(supabase, recipe.recipe_id, recipe.source_file_path);
      router.push('/recipes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">Loading recipe...</p>;
  }

  if (error || !recipe) {
    return (
      <div className="space-y-4">
        <Link href="/recipes" className="text-sm text-gray-500 hover:text-sage-700">
          ← Back to recipes
        </Link>
        <p className="text-sm text-red-600">{error || 'Recipe not found'}</p>
      </div>
    );
  }

  const isImage = recipe.source_file_type?.startsWith('image/');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/recipes" className="text-sm text-gray-500 hover:text-sage-700">
          ← Back to recipes
        </Link>
        <Link
          href={`/recipes/${recipe.recipe_id}/edit`}
          className="text-sm text-sage-700 hover:text-sage-800 font-medium"
        >
          Edit
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-sage-800">{recipe.title}</h1>
        {recipe.description && <p className="text-gray-600">{recipe.description}</p>}
        <div className="flex items-center gap-3 text-xs flex-wrap">
          <span className="bg-sage-100 text-sage-700 px-2 py-0.5 rounded-full">
            {recipe.prep_complexity}
          </span>
          {recipe.prep_time_minutes && (
            <span className="text-gray-500">{recipe.prep_time_minutes} min</span>
          )}
          {recipe.tags?.map((tag) => (
            <span key={tag} className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
              {tag}
            </span>
          ))}
        </div>
        {recipe.source_url && (
          <p className="text-xs text-gray-500 pt-1">
            Source:{' '}
            <a
              href={recipe.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sage-700 hover:text-sage-800 underline"
            >
              {(() => {
                try {
                  return new URL(recipe.source_url).hostname.replace(/^www\./, '');
                } catch {
                  return recipe.source_url;
                }
              })()}
            </a>
          </p>
        )}
      </header>

      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <h2 className="font-semibold text-sage-800 mb-3">Ingredients</h2>
        <ul className="space-y-1">
          {recipe.ingredients.map((ing, i) => (
            <li key={i} className="text-sm text-gray-700">
              <span className="font-medium">
                {ing.quantity}
                {ing.unit ? ` ${ing.unit}` : ''}
              </span>{' '}
              {ing.name}
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <h2 className="font-semibold text-sage-800 mb-3">Instructions</h2>
        <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
          {formatInstructions(recipe.instructions)}
        </div>
      </section>

      {recipe.source_file_path && sourceUrl && (
        <section className="bg-peach-50 border border-peach-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-semibold text-peach-800">Original source</h2>
              <p className="text-xs text-peach-700 mt-1">
                {recipe.source_file_name || 'Uploaded file'} — use this to double-check any AI mistakes
              </p>
            </div>
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-peach-500 hover:bg-peach-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium"
            >
              Open
            </a>
          </div>
          {isImage && (
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="block">
              <img
                src={sourceUrl}
                alt={`Original source for ${recipe.title}`}
                className="w-full rounded-lg border border-peach-200 max-h-96 object-contain bg-white"
              />
            </a>
          )}
        </section>
      )}

      {usages.length > 0 && (
        <section className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 className="font-semibold text-sage-800 mb-3">
            Used in {usages.length} plan{usages.length !== 1 ? 's' : ''}
          </h2>
          <ul className="space-y-1.5">
            {usages.map((u) => (
              <li
                key={`${u.plan_id}-${u.day_of_week}`}
                className="text-sm text-gray-700 flex items-baseline gap-2 flex-wrap"
              >
                <span className="font-medium text-sage-700">
                  Week of {formatWeek(u.week_start_date)}
                </span>
                <span className="text-gray-500">— {u.day_of_week}</span>
                {u.status === 'active' && (
                  <span className="text-xs bg-sage-100 text-sage-700 px-1.5 py-0.5 rounded-full">
                    current
                  </span>
                )}
                {u.cooked_at && (
                  <span className="text-xs text-gray-400">cooked</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="pt-4 border-t border-gray-100">
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
        >
          {deleting ? 'Deleting...' : 'Delete recipe'}
        </button>
      </div>
    </div>
  );
}

function formatWeek(isoDate: string): string {
  try {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return isoDate;
  }
}
