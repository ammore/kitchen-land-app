'use client';

import { useState } from 'react';
import type { DayOfWeek, MealPlanAIDayOutput } from '@/shared';

interface Props {
  targetDay: DayOfWeek;
  currentMealName: string;
  suggestion: MealPlanAIDayOutput | null;
  loading: boolean;
  error: string;
  onSuggest: (preference: string) => void;
  onAccept: () => void;
  onCancel: () => void;
}

export default function SwapDayPanel({
  targetDay,
  currentMealName,
  suggestion,
  loading,
  error,
  onSuggest,
  onAccept,
  onCancel,
}: Props) {
  const [preference, setPreference] = useState('');

  return (
    <div className="bg-peach-50 border border-peach-200 rounded-xl p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-sage-800">
          Swap {targetDay}{' '}
          <span className="text-sm font-normal text-gray-500">
            (currently {currentMealName})
          </span>
        </h3>
        <button
          onClick={onCancel}
          className="text-xs text-gray-500 hover:text-gray-700"
        >
          Close
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          What do you want instead?{' '}
          <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <textarea
          value={preference}
          onChange={(e) => setPreference(e.target.value)}
          rows={2}
          placeholder="e.g. something quick, or use up the salmon"
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          disabled={loading}
        />
      </div>

      {suggestion && !loading && (
        <div className="bg-white border border-sage-200 rounded-lg p-3 space-y-1">
          <p className="text-xs uppercase tracking-wide text-gray-400">Suggested</p>
          <p className="font-semibold text-sage-800">{suggestion.meal_name}</p>
          {suggestion.note && (
            <p className="text-sm text-gray-600 italic">{suggestion.note}</p>
          )}
          {suggestion.key_inventory_items_used.length > 0 && (
            <p className="text-xs text-sage-600">
              Uses: {suggestion.key_inventory_items_used.join(', ')}
            </p>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => onSuggest(preference)}
          disabled={loading}
          className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-sm font-medium"
        >
          {loading
            ? 'Thinking…'
            : suggestion
              ? 'Try a different one'
              : 'Suggest a swap'}
        </button>
        {suggestion && !loading && (
          <button
            onClick={onAccept}
            className="bg-peach-500 hover:bg-peach-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium"
          >
            Use this
          </button>
        )}
      </div>
    </div>
  );
}
