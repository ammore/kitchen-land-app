'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { fetchInventory } from '@/lib/inventory';
import { fetchRecipes } from '@/lib/recipes';
import {
  fetchActiveMealPlan,
  fetchMostRecentArchivedPlan,
  saveMealPlan,
  deleteMealPlan,
  markDayCooked,
  replaceMealPlanDay,
  getNextMonday,
  type SavedMealPlan,
} from '@/lib/meal-plan';
import type { DayOfWeek, MealPlanAIDayOutput, MealPlanAIResponse, SwapDayInput } from '@/shared';
import WeekPlan, { type DayEntry } from '@/components/WeekPlan';
import SwapDayPanel from '@/components/SwapDayPanel';

type Stage = 'loading' | 'empty' | 'generating' | 'preview' | 'saved';

export default function MealPlanPage() {
  const [stage, setStage] = useState<Stage>('loading');
  const [plan, setPlan] = useState<SavedMealPlan | null>(null);
  const [preview, setPreview] = useState<MealPlanAIResponse | null>(null);
  const [weekStart, setWeekStart] = useState(getNextMonday());
  const [preferences, setPreferences] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [recipeCount, setRecipeCount] = useState(0);
  const [inventoryCount, setInventoryCount] = useState(0);
  const [swappingDay, setSwappingDay] = useState<DayOfWeek | null>(null);
  const [swapSuggestion, setSwapSuggestion] = useState<MealPlanAIDayOutput | null>(null);
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapError, setSwapError] = useState('');

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      try {
        const [existingPlan, recipes, inventory] = await Promise.all([
          fetchActiveMealPlan(supabase),
          fetchRecipes(supabase),
          fetchInventory(supabase),
        ]);

        setRecipeCount(recipes.length);
        setInventoryCount(inventory.filter((i) => !i.used).length);

        if (existingPlan) {
          setPlan(existingPlan);
          setStage('saved');
        } else {
          setStage('empty');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
        setStage('empty');
      }
    }

    load();
  }, []);

  async function handleGenerate() {
    setError('');
    setStage('generating');

    const supabase = createClient();

    try {
      const [inventory, recipes, previousPlan] = await Promise.all([
        fetchInventory(supabase),
        fetchRecipes(supabase),
        fetchMostRecentArchivedPlan(supabase),
      ]);

      if (recipes.length === 0) {
        throw new Error('Add at least one recipe to your library before generating a plan.');
      }
      if (inventory.filter((i) => !i.used).length === 0) {
        throw new Error('Add items to your inventory so Kitchen Land knows what to work with.');
      }

      const activeInventory = inventory.filter((i) => !i.used);

      // Skip anti-repetition when the library is too small to absorb the constraint.
      const previousMealPlan = recipes.length >= 5 ? previousPlan : null;

      const res = await fetch('/api/meal-plan/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inventory: activeInventory,
          recipeLibrary: recipes,
          previousMealPlan,
          userInput: preferences || undefined,
          weekStartDate: weekStart,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Generation failed' }));
        throw new Error(body.error || 'Generation failed');
      }

      const aiPlan: MealPlanAIResponse = await res.json();
      setPreview(aiPlan);
      setStage('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate meal plan');
      setStage('empty');
    }
  }

  async function handleSave() {
    if (!preview) return;
    setSaving(true);
    setError('');

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be signed in.');

      const saved = await saveMealPlan(supabase, user.id, weekStart, preview);
      setPlan(saved);
      setPreview(null);
      setStage('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save plan');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!plan) return;
    if (!confirm('Delete this meal plan? You can always generate a new one.')) return;

    try {
      const supabase = createClient();
      await deleteMealPlan(supabase, plan.plan_id);
      setPlan(null);
      setStage('empty');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete plan');
    }
  }

  function handleRegenerate() {
    setPreview(null);
    setStage('empty');
  }

  function handleRequestSwap(day: DayOfWeek) {
    setSwappingDay(day);
    setSwapSuggestion(null);
    setSwapError('');
  }

  function handleCancelSwap() {
    setSwappingDay(null);
    setSwapSuggestion(null);
    setSwapError('');
  }

  async function handleSuggestSwap(preference: string) {
    if (!plan || !swappingDay) return;

    setSwapLoading(true);
    setSwapError('');

    try {
      const supabase = createClient();
      const [inventory, recipes] = await Promise.all([
        fetchInventory(supabase),
        fetchRecipes(supabase),
      ]);

      const input: SwapDayInput = {
        inventory: inventory.filter((i) => !i.used),
        recipeLibrary: recipes,
        weekStartDate: plan.week_start_date,
        currentPlanDays: plan.days.map((d) => ({
          day: d.day_of_week,
          meal_name: d.recipe?.title ?? d.custom_meal_name ?? 'Unnamed meal',
          from_library: d.from_library,
          recipe_id: d.recipe_id ?? null,
        })),
        targetDay: swappingDay,
        preference: preference.trim() || undefined,
      };

      const res = await fetch('/api/meal-plan/swap-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Swap failed' }));
        throw new Error(body.error || 'Swap failed');
      }

      const suggestion: MealPlanAIDayOutput = await res.json();
      setSwapSuggestion(suggestion);
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Failed to suggest swap');
    } finally {
      setSwapLoading(false);
    }
  }

  async function handleAcceptSwap() {
    if (!plan || !swappingDay || !swapSuggestion) return;

    const day = plan.days.find((d) => d.day_of_week === swappingDay);
    if (!day) return;

    const supabase = createClient();

    try {
      await replaceMealPlanDay(supabase, day.day_id, swapSuggestion);

      const refreshed = await fetchActiveMealPlan(supabase);
      if (refreshed) setPlan(refreshed);

      setSwappingDay(null);
      setSwapSuggestion(null);
      setSwapError('');
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Failed to save swap');
    }
  }

  async function handleToggleCooked(
    dayId: string,
    recipeId: string | null | undefined,
    cooked: boolean
  ) {
    if (!plan) return;

    const prev = plan;
    const nextPlan = {
      ...plan,
      days: plan.days.map((d) =>
        d.day_id === dayId
          ? { ...d, cooked_at: cooked ? new Date().toISOString() : null }
          : d
      ),
    };
    setPlan(nextPlan);

    try {
      const supabase = createClient();
      await markDayCooked(supabase, dayId, recipeId ?? null, cooked);
    } catch (err) {
      console.error('Failed to toggle cooked, reverting:', err);
      setPlan(prev);
      setError(err instanceof Error ? err.message : 'Failed to update');
    }
  }

  // Loading state
  if (stage === 'loading') {
    return <p className="text-sm text-gray-500">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Meal Plan</h1>
          <p className="text-sm text-gray-500 mt-1">
            {inventoryCount} item{inventoryCount !== 1 ? 's' : ''} in kitchen · {recipeCount} recipe{recipeCount !== 1 ? 's' : ''} saved
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {stage === 'empty' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-sage-800">Generate a 7-day plan</h2>
            <p className="text-sm text-gray-500 mt-1">
              Kitchen Land will pull from your {recipeCount} saved recipe{recipeCount !== 1 ? 's' : ''} and
              your {inventoryCount} active inventory item{inventoryCount !== 1 ? 's' : ''}, prioritizing
              what&apos;s about to expire.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Week starting</label>
              <input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Preferences for the week <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              rows={4}
              placeholder={
                "Anything you want Kitchen Land to know — day-specific notes work great here.\n\ne.g. Monday is an easy night (dance class) — thinking soup dumplings or rotisserie chicken caesar.\nFriday we're eating out. Use up the salmon before Thursday."
              }
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
            />
          </div>

          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <button
              onClick={handleGenerate}
              disabled={recipeCount === 0 || inventoryCount === 0}
              className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              Generate plan
            </button>
            {recipeCount === 0 && (
              <Link href="/recipes/new" className="text-sm text-sage-700 self-center hover:text-sage-800">
                Add recipes first →
              </Link>
            )}
            {inventoryCount === 0 && recipeCount > 0 && (
              <Link href="/inventory" className="text-sm text-sage-700 self-center hover:text-sage-800">
                Add inventory first →
              </Link>
            )}
          </div>
        </div>
      )}

      {stage === 'generating' && (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="inline-block w-8 h-8 border-4 border-sage-200 border-t-sage-600 rounded-full animate-spin mb-4" />
          <p className="text-sm text-gray-500">Planning your week...</p>
          <p className="text-xs text-gray-400 mt-1">This can take 10–20 seconds</p>
        </div>
      )}

      {stage === 'preview' && preview && (
        <div className="space-y-4">
          {preview.inventory_coverage_warning && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              ⚠️ {preview.inventory_coverage_warning}
            </div>
          )}

          <WeekPlan
            days={preview.days.map<DayEntry>((d) => ({
              day: d.day,
              meal_name: d.meal_name,
              complexity: d.complexity,
              note: d.note,
              key_inventory_items_used: d.key_inventory_items_used,
              from_library: d.from_library,
              recipe_id: d.recipe_id,
            }))}
          />

          {preview.shopping_list_gaps.length > 0 && (
            <div className="bg-peach-50 border border-peach-200 rounded-xl p-4">
              <h3 className="font-semibold text-peach-800 text-sm">Shopping list gaps</h3>
              <p className="text-xs text-peach-700 mt-1 mb-2">
                You&apos;ll need these to complete the plan:
              </p>
              <ul className="text-sm text-gray-700 space-y-1">
                {preview.shopping_list_gaps.map((gap, i) => (
                  <li key={i} className="flex items-baseline gap-2">
                    <span className="font-medium">{gap.quantity}</span>
                    <span>{gap.ingredient}</span>
                    {gap.needed_for?.length > 0 && (
                      <span className="text-xs text-gray-400">for {gap.needed_for.join(', ')}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              {saving ? 'Saving...' : 'Save as this week\'s plan'}
            </button>
            <button
              onClick={handleRegenerate}
              disabled={saving}
              className="text-sm text-gray-600 hover:text-gray-800 px-3"
            >
              ← Regenerate
            </button>
          </div>
        </div>
      )}

      {stage === 'saved' && plan && (
        <div className="space-y-4 print-stack">
          <div className="hidden print:block">
            <h2 className="text-xl font-bold text-sage-800">
              Meal Plan — Week of {formatWeek(plan.week_start_date)}
            </h2>
          </div>
          <div className="flex items-baseline justify-between print-hide">
            <p className="text-sm text-gray-500">
              Week of <span className="font-medium text-sage-700">{formatWeek(plan.week_start_date)}</span>
            </p>
            <div className="flex items-center gap-4">
              <button
                onClick={() => window.print()}
                className="text-sm text-sage-700 hover:text-sage-800"
              >
                Print
              </button>
              <button
                onClick={handleRegenerate}
                className="text-sm text-sage-700 hover:text-sage-800"
              >
                Generate a new plan →
              </button>
            </div>
          </div>

          <div className="print-tight">
            <WeekPlan
              days={plan.days.map<DayEntry>((d) => ({
                day: d.day_of_week,
                meal_name: d.recipe?.title ?? d.custom_meal_name ?? 'Unnamed meal',
                complexity: d.recipe?.prep_complexity,
                note: d.ai_note,
                key_inventory_items_used: d.key_inventory_items_used,
                from_library: d.from_library,
                recipe_id: d.recipe_id,
                day_id: d.day_id,
                cooked_at: d.cooked_at,
              }))}
              onToggleCooked={handleToggleCooked}
              onRequestSwap={handleRequestSwap}
              swappingDay={swappingDay}
            />
          </div>

          {swappingDay && (
            <div className="print-hide">
              <SwapDayPanel
                targetDay={swappingDay}
                currentMealName={
                  plan.days.find((d) => d.day_of_week === swappingDay)?.recipe?.title ??
                  plan.days.find((d) => d.day_of_week === swappingDay)?.custom_meal_name ??
                  'this meal'
                }
                suggestion={swapSuggestion}
                loading={swapLoading}
                error={swapError}
                onSuggest={handleSuggestSwap}
                onAccept={handleAcceptSwap}
                onCancel={handleCancelSwap}
              />
            </div>
          )}

          <div className="pt-4 border-t border-gray-100 print-hide">
            <button
              onClick={handleDelete}
              className="text-sm text-red-600 hover:text-red-700"
            >
              Delete this plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatWeek(isoDate: string): string {
  try {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
  } catch {
    return isoDate;
  }
}
