'use client';

import { useEffect, useState } from 'react';
import type { InventoryItem, InventoryCategory, PerishabilityTier } from '@/shared';
import InventoryList, { type InventoryPatch } from '@/components/InventoryList';
import AddItemForm from '@/components/AddItemForm';
import AIParseInput from '@/components/AIParseInput';
import { createClient } from '@/lib/supabase/client';
import {
  fetchInventory,
  insertInventoryItem,
  insertInventoryItemsBulk,
  updateInventoryItem,
  deleteInventoryItem,
} from '@/lib/inventory';

type Tab = 'manual' | 'ai';

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>('manual');
  const [pendingAIItems, setPendingAIItems] = useState<Partial<InventoryItem>[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoadError('You must be signed in to view your kitchen.');
        setLoading(false);
        return;
      }

      setUserId(user.id);

      try {
        const fetched = await fetchInventory(supabase);
        setItems(fetched);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load inventory.';
        setLoadError(message);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function addItem(input: {
    name: string;
    quantity: string;
    unit: string;
    category: InventoryCategory;
    perishability_tier: PerishabilityTier;
    expiration_date: string;
  }) {
    if (!userId) return;
    const supabase = createClient();
    try {
      const saved = await insertInventoryItem(supabase, userId, {
        ...input,
        unit: input.unit || undefined,
        expiration_date: input.expiration_date || undefined,
        source: 'manual',
      });
      setItems((prev) => [saved, ...prev]);
    } catch (err) {
      console.error('Failed to add item:', err);
    }
  }

  function handleAIParsed(parsed: Partial<InventoryItem>[]) {
    setPendingAIItems(parsed);
  }

  async function acceptAIItems() {
    if (!userId) return;
    const supabase = createClient();
    const payload = pendingAIItems.map((p) => ({
      name: p.name || 'Unknown item',
      quantity: p.quantity || '1',
      unit: p.unit ?? undefined,
      category: p.category || ('Other' as InventoryCategory),
      perishability_tier: p.perishability_tier || ('use_this_week' as PerishabilityTier),
      expiration_date: p.expiration_date ?? undefined,
      source: 'text' as const,
    }));

    try {
      const saved = await insertInventoryItemsBulk(supabase, userId, payload);
      setItems((prev) => [...saved, ...prev]);
      setPendingAIItems([]);
    } catch (err) {
      console.error('Failed to add parsed items:', err);
    }
  }

  async function toggleUsed(itemId: string, used: boolean) {
    // Optimistic update
    setItems((prev) => prev.map((i) => (i.item_id === itemId ? { ...i, used } : i)));

    const supabase = createClient();
    try {
      await updateInventoryItem(supabase, itemId, { used });
    } catch (err) {
      console.error('Failed to update item, reverting:', err);
      setItems((prev) => prev.map((i) => (i.item_id === itemId ? { ...i, used: !used } : i)));
    }
  }

  async function editItem(itemId: string, patch: InventoryPatch) {
    const prev = items;
    setItems((cur) => cur.map((i) => (i.item_id === itemId ? { ...i, ...patch } as typeof i : i)));

    const supabase = createClient();
    try {
      await updateInventoryItem(supabase, itemId, patch);
    } catch (err) {
      console.error('Failed to edit item, reverting:', err);
      setItems(prev);
      throw err;
    }
  }

  async function deleteItem(itemId: string) {
    const prev = items;
    setItems((cur) => cur.filter((i) => i.item_id !== itemId));

    const supabase = createClient();
    try {
      await deleteInventoryItem(supabase, itemId);
    } catch (err) {
      console.error('Failed to delete item, reverting:', err);
      setItems(prev);
    }
  }

  const activeCount = items.filter((i) => !i.used).length;
  const urgentCount = items.filter((i) => !i.used && i.perishability_tier === 'use_this_week').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-sage-800">Your Kitchen</h1>
        <p className="text-sm text-gray-500 mt-1">
          {loading ? (
            'Loading...'
          ) : (
            <>
              {activeCount} item{activeCount !== 1 ? 's' : ''}
              {urgentCount > 0 && (
                <span className="text-red-500 ml-1">
                  ({urgentCount} to use this week)
                </span>
              )}
            </>
          )}
        </p>
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Add items section */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('manual')}
            className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-colors ${
              tab === 'manual'
                ? 'bg-sage-100 text-sage-700'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Add manually
          </button>
          <button
            onClick={() => setTab('ai')}
            className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-colors ${
              tab === 'ai'
                ? 'bg-peach-100 text-peach-700'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Voice or paste (AI)
          </button>
        </div>

        {tab === 'manual' ? (
          <AddItemForm onAdd={addItem} />
        ) : (
          <AIParseInput onItemsParsed={handleAIParsed} />
        )}
      </div>

      {/* AI parsed review */}
      {pendingAIItems.length > 0 && (
        <div className="bg-peach-50 border border-peach-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-peach-800">
            AI found {pendingAIItems.length} item{pendingAIItems.length !== 1 ? 's' : ''} — review and add:
          </h3>
          <ul className="space-y-1">
            {pendingAIItems.map((item, i) => (
              <li key={i} className="text-sm text-gray-700 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-peach-400 flex-shrink-0" />
                <span className="font-medium">{item.name}</span>
                <span className="text-gray-400">
                  {item.quantity}{item.unit ? ` ${item.unit}` : ''} — {item.category} — {item.perishability_tier?.replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button
              onClick={acceptAIItems}
              className="bg-peach-500 hover:bg-peach-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              Add all
            </button>
            <button
              onClick={() => setPendingAIItems([])}
              className="text-gray-500 hover:text-gray-700 px-4 py-1.5 rounded-lg text-sm transition-colors"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Inventory list */}
      {!loading && (
        <InventoryList
          items={items}
          onToggleUsed={toggleUsed}
          onDelete={deleteItem}
          onEdit={editItem}
        />
      )}
    </div>
  );
}
