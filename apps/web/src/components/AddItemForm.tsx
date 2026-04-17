'use client';

import { useState } from 'react';
import type { InventoryCategory, PerishabilityTier } from '@/shared';

const CATEGORIES: InventoryCategory[] = ['Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Other'];
const TIERS: { value: PerishabilityTier; label: string }[] = [
  { value: 'use_this_week', label: 'Use this week' },
  { value: 'use_within_two_weeks', label: 'Within 2 weeks' },
  { value: 'pantry_staple', label: 'Pantry staple' },
];

interface AddItemFormProps {
  onAdd: (item: {
    name: string;
    quantity: string;
    unit: string;
    category: InventoryCategory;
    perishability_tier: PerishabilityTier;
    expiration_date: string;
  }) => void;
}

export default function AddItemForm({ onAdd }: AddItemFormProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('');
  const [category, setCategory] = useState<InventoryCategory>('Produce');
  const [tier, setTier] = useState<PerishabilityTier>('use_this_week');
  const [expDate, setExpDate] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    onAdd({
      name: name.trim(),
      quantity,
      unit: unit.trim(),
      category,
      perishability_tier: tier,
      expiration_date: expDate,
    });

    setName('');
    setQuantity('1');
    setUnit('');
    setExpDate('');
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
          required
        />
        <input
          type="text"
          placeholder="Qty"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="w-16 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
        <input
          type="text"
          placeholder="Unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="w-20 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
      </div>
      <div className="flex gap-2 flex-wrap">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as InventoryCategory)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value as PerishabilityTier)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        >
          {TIERS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        <input
          type="date"
          value={expDate}
          onChange={(e) => setExpDate(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
        />
        <button
          type="submit"
          className="bg-sage-600 hover:bg-sage-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Add
        </button>
      </div>
    </form>
  );
}
