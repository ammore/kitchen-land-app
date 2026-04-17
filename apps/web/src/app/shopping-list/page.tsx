'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { fetchActiveMealPlan, type SavedMealPlan } from '@/lib/meal-plan';
import { fetchInventory } from '@/lib/inventory';
import {
  computeShoppingList,
  type ComputedShoppingList,
  type ShoppingListLine,
} from '@/lib/shopping-list';
import {
  fetchShoppingListForPlan,
  createShoppingListFromComputed,
  toggleShoppingListItem,
  deleteShoppingList,
  type SavedShoppingList,
} from '@/lib/shopping-list-db';
import type { ShoppingListItem } from '@/shared';

type Stage = 'loading' | 'no-plan' | 'ready';

export default function ShoppingListPage() {
  const [stage, setStage] = useState<Stage>('loading');
  const [plan, setPlan] = useState<SavedMealPlan | null>(null);
  const [savedList, setSavedList] = useState<SavedShoppingList | null>(null);
  const [computed, setComputed] = useState<ComputedShoppingList | null>(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [showInStock, setShowInStock] = useState(false);

  useEffect(() => {
    loadEverything();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadEverything() {
    setError('');
    const supabase = createClient();

    try {
      const activePlan = await fetchActiveMealPlan(supabase);
      if (!activePlan) {
        setStage('no-plan');
        return;
      }

      setPlan(activePlan);

      const [inventory, existingList] = await Promise.all([
        fetchInventory(supabase),
        fetchShoppingListForPlan(supabase, activePlan.plan_id),
      ]);

      const freshlyComputed = computeShoppingList(activePlan, inventory);
      setComputed(freshlyComputed);

      if (existingList) {
        setSavedList(existingList);
      } else {
        // Auto-create on first visit so check state can persist
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const created = await createShoppingListFromComputed(
            supabase,
            user.id,
            activePlan.plan_id,
            freshlyComputed
          );
          setSavedList(created);
        }
      }

      setStage('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shopping list');
      setStage('ready');
    }
  }

  async function handleToggle(item: ShoppingListItem) {
    if (!savedList) return;
    const prev = savedList;
    const next = {
      ...savedList,
      items: savedList.items.map((i) =>
        i.list_item_id === item.list_item_id ? { ...i, checked: !item.checked } : i
      ),
    };
    setSavedList(next);

    try {
      const supabase = createClient();
      await toggleShoppingListItem(supabase, item.list_item_id, !item.checked);
    } catch (err) {
      setSavedList(prev);
      setError(err instanceof Error ? err.message : 'Failed to update');
    }
  }

  async function handleRefresh() {
    if (!plan || !savedList) return;
    if (!confirm('Regenerate the shopping list from your current plan + inventory? Your checked items will be lost.')) return;

    setWorking(true);
    setError('');

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not signed in');

      await deleteShoppingList(supabase, savedList.list_id);
      const inventory = await fetchInventory(supabase);
      const fresh = computeShoppingList(plan, inventory);
      const created = await createShoppingListFromComputed(
        supabase,
        user.id,
        plan.plan_id,
        fresh
      );
      setComputed(fresh);
      setSavedList(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh');
    } finally {
      setWorking(false);
    }
  }

  if (stage === 'loading') {
    return <p className="text-sm text-gray-500">Loading shopping list...</p>;
  }

  if (stage === 'no-plan') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-sage-800">Shopping List</h1>
        <div className="bg-white border border-gray-200 rounded-xl p-6 text-center space-y-3">
          <p className="text-gray-600">No active meal plan yet.</p>
          <p className="text-sm text-gray-500">
            Your shopping list is generated from your meal plan + inventory.
          </p>
          <Link
            href="/meal-plan"
            className="inline-block bg-sage-600 hover:bg-sage-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            Generate a meal plan →
          </Link>
        </div>
      </div>
    );
  }

  const needed = savedList?.items.filter((i) => !i.checked) ?? [];
  const checked = savedList?.items.filter((i) => i.checked) ?? [];
  const remaining = needed.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Shopping List</h1>
          <p className="text-sm text-gray-500 mt-1">
            {savedList?.items.length ?? 0} item{savedList?.items.length !== 1 ? 's' : ''}
            {remaining > 0 && <> · {remaining} to buy</>}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={working}
          className="text-sm text-gray-500 hover:text-sage-700 disabled:opacity-50"
        >
          {working ? 'Refreshing...' : '↻ Refresh from plan'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Unplanned meals warning */}
      {computed && computed.unplanned.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
          <p className="font-medium text-amber-800">
            Some meals aren&apos;t in your recipe library:
          </p>
          <ul className="mt-1 text-amber-700 list-disc pl-5 space-y-0.5">
            {computed.unplanned.map((meal) => (
              <li key={meal}>{meal}</li>
            ))}
          </ul>
          <p className="mt-2 text-amber-600 text-xs">
            You&apos;ll need to shop for these on your own — Kitchen Land can&apos;t see their ingredients.
          </p>
        </div>
      )}

      {/* To-buy list */}
      {needed.length === 0 && checked.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-gray-600 font-medium">You have everything you need!</p>
          <p className="text-sm text-gray-500">
            Every ingredient in this week&apos;s plan is already in your kitchen.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
              Need to buy ({needed.length})
            </h2>
          </div>
          {needed.length === 0 ? (
            <p className="p-6 text-center text-sm text-sage-700">
              ✓ All items checked off!
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {needed.map((item) => (
                <li key={item.list_item_id}>
                  <ShoppingRow item={item} onToggle={() => handleToggle(item)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Checked off */}
      {checked.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
              In cart ({checked.length})
            </h2>
          </div>
          <ul className="divide-y divide-gray-100">
            {checked.map((item) => (
              <li key={item.list_item_id}>
                <ShoppingRow item={item} onToggle={() => handleToggle(item)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* In stock (collapsed) */}
      {computed && computed.in_stock.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowInStock(!showInStock)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-50"
          >
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
              Already in kitchen ({computed.in_stock.length})
            </h2>
            <span className="text-gray-400">{showInStock ? '−' : '+'}</span>
          </button>
          {showInStock && (
            <ul className="divide-y divide-gray-100 border-t border-gray-100">
              {computed.in_stock.map((line) => (
                <li
                  key={line.ingredient}
                  className="px-4 py-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-gray-700">{line.ingredient}</p>
                    <p className="text-xs text-gray-400">
                      for {line.for_meals.join(', ')}
                    </p>
                  </div>
                  <span className="text-xs text-sage-600 flex-shrink-0">✓ have it</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

interface ShoppingRowProps {
  item: ShoppingListItem;
  onToggle: () => void;
}

function ShoppingRow({ item, onToggle }: ShoppingRowProps) {
  return (
    <button
      onClick={onToggle}
      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 text-left"
    >
      <span
        className={`w-5 h-5 rounded border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
          item.checked
            ? 'bg-sage-500 border-sage-500 text-white'
            : 'border-gray-300'
        }`}
      >
        {item.checked && (
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm ${
            item.checked ? 'line-through text-gray-400' : 'text-gray-900'
          }`}
        >
          <span className="font-medium">
            {item.quantity}
            {item.unit ? ` ${item.unit}` : ''}
          </span>{' '}
          {item.ingredient_name}
        </p>
      </div>
    </button>
  );
}
