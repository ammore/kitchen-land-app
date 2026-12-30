'use client';

import { useState } from 'react';
import type { ParsedRecipe } from '@/lib/recipes';
import type { PrepComplexity } from '@/shared';

const COMPLEXITIES: PrepComplexity[] = ['Easy', 'Medium', 'Involved'];

export interface EditableRecipe extends ParsedRecipe {
  source_url?: string;
}

interface Props {
  initial: EditableRecipe;
  onSave: (recipe: EditableRecipe) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
}

export default function RecipeEditForm({ initial, onSave, onCancel, saving }: Props) {
  const [title, setTitle] = useState(initial.title || '');
  const [description, setDescription] = useState(initial.description || '');
  const [instructions, setInstructions] = useState(initial.instructions || '');
  const [complexity, setComplexity] = useState<PrepComplexity>(initial.prep_complexity || 'Easy');
  const [prepTime, setPrepTime] = useState(initial.prep_time_minutes?.toString() || '');
  const [tagsStr, setTagsStr] = useState((initial.tags || []).join(', '));
  const [sourceUrl, setSourceUrl] = useState(initial.source_url || '');
  const [ingredients, setIngredients] = useState(
    (initial.ingredients || []).map((ing) => ({
      name: ing.name ?? '',
      quantity: ing.quantity ?? '',
      unit: ing.unit ?? '',
    }))
  );

  function updateIngredient(index: number, field: 'name' | 'quantity' | 'unit', value: string) {
    setIngredients((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  function removeIngredient(index: number) {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }

  function addIngredient() {
    setIngredients((prev) => [...prev, { name: '', quantity: '', unit: '' }]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await onSave({
      title: title.trim(),
      description: description.trim() || null,
      ingredients: ingredients
        .filter((i) => (i.name ?? '').trim())
        .map((i) => ({
          name: (i.name ?? '').trim(),
          quantity: (i.quantity ?? '').trim() || '1',
          unit: i.unit?.trim() || undefined,
        })),
      instructions: instructions.trim(),
      prep_complexity: complexity,
      prep_time_minutes: prepTime ? parseInt(prepTime, 10) : null,
      tags,
      source_url: sourceUrl.trim() || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Complexity</label>
          <select
            value={complexity}
            onChange={(e) => setComplexity(e.target.value as PrepComplexity)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          >
            {COMPLEXITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Prep time (min)</label>
          <input
            type="number"
            min="0"
            value={prepTime}
            onChange={(e) => setPrepTime(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-sm font-medium text-gray-700">Ingredients</label>
          <button
            type="button"
            onClick={addIngredient}
            className="text-xs text-sage-600 hover:text-sage-700"
          >
            + Add ingredient
          </button>
        </div>
        <div className="space-y-2">
          {ingredients.map((ing, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input
                type="text"
                placeholder="Name"
                value={ing.name ?? ''}
                onChange={(e) => updateIngredient(i, 'name', e.target.value)}
                className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
              />
              <input
                type="text"
                placeholder="Qty"
                value={ing.quantity ?? ''}
                onChange={(e) => updateIngredient(i, 'quantity', e.target.value)}
                className="w-20 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
              />
              <input
                type="text"
                placeholder="Unit"
                value={ing.unit || ''}
                onChange={(e) => updateIngredient(i, 'unit', e.target.value)}
                className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
              />
              <button
                type="button"
                onClick={() => removeIngredient(i)}
                className="text-gray-300 hover:text-red-500 p-1 flex-shrink-0"
                aria-label="Remove ingredient"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={8}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400 font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
        <input
          type="text"
          value={tagsStr}
          onChange={(e) => setTagsStr(e.target.value)}
          placeholder="e.g. dinner, vegetarian, italian"
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
      </div>

      <div>
        <label htmlFor="source-url" className="block text-sm font-medium text-gray-700 mb-1">
          Source URL <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <input
          id="source-url"
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://..."
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
      </div>

      <div className="flex gap-2 justify-end pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || !title.trim()}
          className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          {saving ? 'Saving...' : 'Save recipe'}
        </button>
      </div>
    </form>
  );
}
