import type { ShoppingList, ShoppingListItem } from '@/shared';
import type { ComputedShoppingList } from './shopping-list';

export interface SavedShoppingList extends ShoppingList {
  items: ShoppingListItem[];
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: fallbackMsg }));
    throw new Error(body.error || fallbackMsg);
  }
  return res.json();
}

export async function fetchShoppingListForPlan(
  planId: string
): Promise<SavedShoppingList | null> {
  const res = await fetch(`/api/shopping-list?planId=${encodeURIComponent(planId)}`, {
    cache: 'no-store',
  });
  const data = await parseJson<{ list: SavedShoppingList | null }>(
    res,
    'Failed to load shopping list'
  );
  return data.list ?? null;
}

export async function createShoppingListFromComputed(
  planId: string,
  computed: ComputedShoppingList
): Promise<SavedShoppingList> {
  const res = await fetch('/api/shopping-list', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planId, computed }),
  });
  const data = await parseJson<{ list: SavedShoppingList }>(
    res,
    'Failed to create shopping list'
  );
  return data.list;
}

export async function toggleShoppingListItem(
  listItemId: string,
  checked: boolean
): Promise<void> {
  const res = await fetch(`/api/shopping-list/items/${encodeURIComponent(listItemId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ checked }),
  });
  await parseJson(res, 'Failed to update shopping list item');
}

export async function deleteShoppingList(listId: string): Promise<void> {
  const res = await fetch(`/api/shopping-list/${encodeURIComponent(listId)}`, {
    method: 'DELETE',
  });
  await parseJson(res, 'Failed to delete shopping list');
}
