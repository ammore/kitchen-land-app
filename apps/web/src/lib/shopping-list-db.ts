import type { SupabaseClient } from '@supabase/supabase-js';
import type { ShoppingList, ShoppingListItem } from '@/shared';
import type { ComputedShoppingList, ShoppingListLine } from './shopping-list';

export interface SavedShoppingList extends ShoppingList {
  items: ShoppingListItem[];
}

export async function fetchShoppingListForPlan(
  supabase: SupabaseClient,
  planId: string
): Promise<SavedShoppingList | null> {
  const { data: list, error } = await supabase
    .from('shopping_lists')
    .select('*')
    .eq('plan_id', planId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!list) return null;

  const { data: items, error: itemsErr } = await supabase
    .from('shopping_list_items')
    .select('*')
    .eq('list_id', list.list_id)
    .order('ingredient_name', { ascending: true });

  if (itemsErr) throw itemsErr;
  return { ...list, items: (items ?? []) as ShoppingListItem[] };
}

export async function createShoppingListFromComputed(
  supabase: SupabaseClient,
  userId: string,
  planId: string,
  computed: ComputedShoppingList
): Promise<SavedShoppingList> {
  const { data: list, error: listErr } = await supabase
    .from('shopping_lists')
    .insert({ plan_id: planId, user_id: userId })
    .select()
    .single();

  if (listErr) throw listErr;

  const lineToRow = (line: ShoppingListLine) => ({
    list_id: list.list_id,
    ingredient_name: line.ingredient,
    quantity: line.quantity || '1',
    unit: line.unit ?? null,
    meal_plan_day_ids: [],
    category: line.category,
    checked: false,
  });

  const rows = computed.needed.map(lineToRow);
  if (rows.length > 0) {
    const { error: itemsErr } = await supabase.from('shopping_list_items').insert(rows);
    if (itemsErr) throw itemsErr;
  }

  const loaded = await fetchShoppingListForPlan(supabase, planId);
  if (!loaded) throw new Error('Could not read back shopping list after creating it.');
  return loaded;
}

export async function toggleShoppingListItem(
  supabase: SupabaseClient,
  listItemId: string,
  checked: boolean
): Promise<void> {
  const { error } = await supabase
    .from('shopping_list_items')
    .update({ checked })
    .eq('list_item_id', listItemId);

  if (error) throw error;
}

export async function deleteShoppingList(
  supabase: SupabaseClient,
  listId: string
): Promise<void> {
  // ON DELETE CASCADE on shopping_list_items will clear children
  const { error } = await supabase.from('shopping_lists').delete().eq('list_id', listId);
  if (error) throw error;
}
