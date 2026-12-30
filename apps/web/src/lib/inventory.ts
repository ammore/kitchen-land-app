import type { InventoryItem, InventoryCategory, PerishabilityTier } from '@/shared';

export interface NewInventoryItem {
  name: string;
  quantity: string;
  unit?: string;
  category: InventoryCategory;
  perishability_tier: PerishabilityTier;
  expiration_date?: string;
  source?: 'manual' | 'audio' | 'text';
  notes?: string;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: fallbackMsg }));
    throw new Error(body.error || fallbackMsg);
  }
  return res.json();
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const res = await fetch('/api/inventory', { cache: 'no-store' });
  const data = await parseJson<{ items: InventoryItem[] }>(res, 'Failed to load inventory');
  return data.items ?? [];
}

export async function insertInventoryItem(item: NewInventoryItem): Promise<InventoryItem> {
  const res = await fetch('/api/inventory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...item,
      unit: item.unit || null,
      expiration_date: item.expiration_date || null,
      source: item.source ?? 'manual',
      notes: item.notes || null,
    }),
  });
  const data = await parseJson<{ item: InventoryItem }>(res, 'Failed to add item');
  return data.item;
}

export async function insertInventoryItemsBulk(
  items: NewInventoryItem[]
): Promise<InventoryItem[]> {
  const payload = items.map((item) => ({
    ...item,
    unit: item.unit || null,
    expiration_date: item.expiration_date || null,
    source: item.source ?? 'text',
    notes: item.notes || null,
  }));

  const res = await fetch('/api/inventory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: payload }),
  });
  const data = await parseJson<{ items: InventoryItem[] }>(res, 'Failed to add items');
  return data.items ?? [];
}

export async function updateInventoryItem(
  itemId: string,
  patch: Partial<
    Pick<
      InventoryItem,
      'used' | 'name' | 'quantity' | 'unit' | 'category' | 'perishability_tier' | 'expiration_date' | 'notes'
    >
  >
): Promise<void> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    clean[k] = v === '' ? null : v;
  }

  const res = await fetch(`/api/inventory/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(clean),
  });
  await parseJson(res, 'Failed to update item');
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  const res = await fetch(`/api/inventory/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
  await parseJson(res, 'Failed to delete item');
}
