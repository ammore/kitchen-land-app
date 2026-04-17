import type { SupabaseClient } from '@supabase/supabase-js';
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

export async function fetchInventory(supabase: SupabaseClient): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .order('added_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as InventoryItem[];
}

export async function insertInventoryItem(
  supabase: SupabaseClient,
  userId: string,
  item: NewInventoryItem
): Promise<InventoryItem> {
  const { data, error } = await supabase
    .from('inventory_items')
    .insert({
      user_id: userId,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit || null,
      category: item.category,
      perishability_tier: item.perishability_tier,
      expiration_date: item.expiration_date || null,
      source: item.source ?? 'manual',
      notes: item.notes || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as InventoryItem;
}

export async function insertInventoryItemsBulk(
  supabase: SupabaseClient,
  userId: string,
  items: NewInventoryItem[]
): Promise<InventoryItem[]> {
  const rows = items.map((item) => ({
    user_id: userId,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit || null,
    category: item.category,
    perishability_tier: item.perishability_tier,
    expiration_date: item.expiration_date || null,
    source: item.source ?? 'text',
    notes: item.notes || null,
  }));

  const { data, error } = await supabase.from('inventory_items').insert(rows).select();

  if (error) throw error;
  return (data ?? []) as InventoryItem[];
}

export async function updateInventoryItem(
  supabase: SupabaseClient,
  itemId: string,
  patch: Partial<
    Pick<
      InventoryItem,
      'used' | 'name' | 'quantity' | 'unit' | 'category' | 'perishability_tier' | 'expiration_date' | 'notes'
    >
  >
): Promise<void> {
  // Convert empty strings to null for optional fields so Postgres doesn't reject them
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    clean[k] = v === '' ? null : v;
  }

  const { error } = await supabase.from('inventory_items').update(clean).eq('item_id', itemId);
  if (error) throw error;
}

export async function deleteInventoryItem(
  supabase: SupabaseClient,
  itemId: string
): Promise<void> {
  const { error } = await supabase.from('inventory_items').delete().eq('item_id', itemId);
  if (error) throw error;
}
