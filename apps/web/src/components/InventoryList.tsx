'use client';

import { useState } from 'react';
import type { InventoryItem, InventoryCategory, PerishabilityTier } from '@/shared';

const CATEGORIES: InventoryCategory[] = ['Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Other'];
const TIERS: { value: PerishabilityTier; label: string }[] = [
  { value: 'use_this_week', label: 'Use this week' },
  { value: 'use_within_two_weeks', label: 'Within 2 weeks' },
  { value: 'pantry_staple', label: 'Pantry staple' },
];

const CATEGORY_COLORS: Record<InventoryCategory, string> = {
  Produce: 'bg-green-100 text-green-800',
  Protein: 'bg-red-100 text-red-800',
  Dairy: 'bg-blue-100 text-blue-800',
  Pantry: 'bg-amber-100 text-amber-800',
  Frozen: 'bg-cyan-100 text-cyan-800',
  Other: 'bg-gray-100 text-gray-800',
};

const TIER_LABELS: Record<PerishabilityTier, { label: string; color: string }> = {
  use_this_week: { label: 'Use this week', color: 'text-red-600' },
  use_within_two_weeks: { label: 'Use within 2 weeks', color: 'text-amber-600' },
  pantry_staple: { label: 'Pantry staple', color: 'text-green-700' },
};

export type InventoryPatch = Partial<
  Pick<
    InventoryItem,
    'name' | 'quantity' | 'unit' | 'category' | 'perishability_tier' | 'expiration_date'
  >
>;

interface InventoryListProps {
  items: InventoryItem[];
  onToggleUsed: (itemId: string, used: boolean) => void;
  onDelete: (itemId: string) => void;
  onEdit: (itemId: string, patch: InventoryPatch) => Promise<void>;
}

export default function InventoryList({ items, onToggleUsed, onDelete, onEdit }: InventoryListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p className="text-lg">No items in your kitchen yet.</p>
        <p className="text-sm mt-1">Add items manually or paste a list to get started.</p>
      </div>
    );
  }

  const grouped = items.reduce<Record<string, InventoryItem[]>>((acc, item) => {
    const key = item.category;
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([category, categoryItems]) => (
        <div key={category}>
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
            {category}
          </h3>
          <ul className="space-y-2">
            {categoryItems.map((item) =>
              editingId === item.item_id ? (
                <InlineEditRow
                  key={item.item_id}
                  item={item}
                  onSave={async (patch) => {
                    await onEdit(item.item_id, patch);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <DisplayRow
                  key={item.item_id}
                  item={item}
                  onToggleUsed={onToggleUsed}
                  onDelete={onDelete}
                  onEdit={() => setEditingId(item.item_id)}
                />
              )
            )}
          </ul>
        </div>
      ))}
    </div>
  );
}

interface DisplayRowProps {
  item: InventoryItem;
  onToggleUsed: (itemId: string, used: boolean) => void;
  onDelete: (itemId: string) => void;
  onEdit: () => void;
}

function DisplayRow({ item, onToggleUsed, onDelete, onEdit }: DisplayRowProps) {
  const tier = TIER_LABELS[item.perishability_tier];

  return (
    <li
      className={`flex items-center justify-between p-3 rounded-lg border ${
        item.used ? 'bg-gray-50 opacity-60' : 'bg-white'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => onToggleUsed(item.item_id, !item.used)}
          aria-label={item.used ? 'Mark as unused' : 'Mark as used'}
          className={`w-5 h-5 rounded border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
            item.used
              ? 'bg-sage-500 border-sage-500 text-white'
              : 'border-gray-300 hover:border-sage-400'
          }`}
        >
          {item.used && (
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
        <div className="min-w-0">
          <p className={`font-medium ${item.used ? 'line-through text-gray-400' : 'text-gray-900'}`}>
            {item.name}
            <span className="text-gray-500 font-normal ml-1">
              {item.quantity}{item.unit ? ` ${item.unit}` : ''}
            </span>
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-xs ${tier.color}`}>{tier.label}</span>
            {item.expiration_date && (
              <span className="text-xs text-gray-400">
                Exp: {new Date(item.expiration_date).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`text-xs px-2 py-0.5 rounded-full ${CATEGORY_COLORS[item.category]}`}>
          {item.category}
        </span>
        <button
          onClick={onEdit}
          aria-label="Edit item"
          className="text-gray-300 hover:text-sage-600 transition-colors p-1"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <button
          onClick={() => onDelete(item.item_id)}
          aria-label="Delete item"
          className="text-gray-300 hover:text-red-500 transition-colors p-1"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </li>
  );
}

interface InlineEditRowProps {
  item: InventoryItem;
  onSave: (patch: InventoryPatch) => Promise<void>;
  onCancel: () => void;
}

function InlineEditRow({ item, onSave, onCancel }: InlineEditRowProps) {
  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(item.quantity);
  const [unit, setUnit] = useState(item.unit || '');
  const [category, setCategory] = useState<InventoryCategory>(item.category);
  const [tier, setTier] = useState<PerishabilityTier>(item.perishability_tier);
  const [expDate, setExpDate] = useState(item.expiration_date || '');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        quantity: quantity || '1',
        unit: unit.trim() || undefined,
        category,
        perishability_tier: tier,
        expiration_date: expDate || undefined,
      });
    } catch {
      setSaving(false);
    }
  }

  return (
    <li className="bg-white border border-sage-300 rounded-lg p-3 space-y-2">
      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Item name"
            placeholder="Item name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
          <input
            type="text"
            aria-label="Quantity"
            placeholder="Qty"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-16 rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
          <input
            type="text"
            aria-label="Unit"
            placeholder="Unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-20 rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as InventoryCategory)}
            className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Perishability"
            value={tier}
            onChange={(e) => setTier(e.target.value as PerishabilityTier)}
            className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          >
            {TIERS.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Expiration date"
            value={expDate}
            onChange={(e) => setExpDate(e.target.value)}
            className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          />
          <div className="flex-1" />
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="text-sm text-gray-500 hover:text-gray-700 px-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-3 py-1 rounded-lg text-sm font-medium"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </li>
  );
}
