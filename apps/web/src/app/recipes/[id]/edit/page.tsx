'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { Recipe } from '@/shared';
import { createClient } from '@/lib/supabase/client';
import { fetchRecipeById, updateRecipe } from '@/lib/recipes';
import RecipeEditForm, { type EditableRecipe } from '@/components/RecipeEditForm';

interface Props {
  params: { id: string };
}

export default function EditRecipePage({ params }: Props) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    fetchRecipeById(supabase, params.id)
      .then((r) => {
        if (!r) setError('Recipe not found.');
        else setRecipe(r);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSave(edited: EditableRecipe) {
    setSaving(true);
    setError('');

    try {
      const supabase = createClient();
      await updateRecipe(supabase, params.id, edited);
      router.push(`/recipes/${params.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-gray-500">Loading...</p>;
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

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/recipes/${params.id}`}
          className="text-sm text-gray-500 hover:text-sage-700"
        >
          ← Back to recipe
        </Link>
        <h1 className="text-2xl font-bold text-sage-800 mt-2">Edit recipe</h1>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <RecipeEditForm
          initial={{
            title: recipe.title,
            description: recipe.description || null,
            ingredients: recipe.ingredients,
            instructions: recipe.instructions || '',
            prep_complexity: recipe.prep_complexity,
            prep_time_minutes: recipe.prep_time_minutes ?? null,
            tags: recipe.tags ?? [],
            source_url: recipe.source_url,
          }}
          onSave={handleSave}
          onCancel={() => router.push(`/recipes/${params.id}`)}
          saving={saving}
        />
      </div>
    </div>
  );
}
