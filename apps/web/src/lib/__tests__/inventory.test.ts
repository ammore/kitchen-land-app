import {
  fetchInventory,
  insertInventoryItem,
  insertInventoryItemsBulk,
  updateInventoryItem,
  deleteInventoryItem,
} from '../inventory';

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

beforeEach(() => {
  mockFetch.mockReset();
});

describe('inventory lib', () => {
  describe('fetchInventory', () => {
    it('returns items from /api/inventory', async () => {
      const items = [{ item_id: '1', name: 'Kale' }];
      mockFetch.mockResolvedValueOnce(jsonResponse({ items }));

      const result = await fetchInventory();

      expect(mockFetch).toHaveBeenCalledWith('/api/inventory', { cache: 'no-store' });
      expect(result).toEqual(items);
    });

    it('returns empty array when items missing', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({}));
      expect(await fetchInventory()).toEqual([]);
    });

    it('throws on error response', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'boom' }, false, 500));
      await expect(fetchInventory()).rejects.toThrow('boom');
    });
  });

  describe('insertInventoryItem', () => {
    it('POSTs and returns the created row', async () => {
      const created = { item_id: 'abc', name: 'Kale' };
      mockFetch.mockResolvedValueOnce(jsonResponse({ item: created }, true, 201));

      const result = await insertInventoryItem({
        name: 'Kale',
        quantity: '1',
        unit: '',
        category: 'Produce',
        perishability_tier: 'use_this_week',
        expiration_date: '',
      });

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe('/api/inventory');
      expect(init.method).toBe('POST');
      const payload = JSON.parse(init.body);
      expect(payload.source).toBe('manual');
      expect(payload.unit).toBeNull();
      expect(payload.expiration_date).toBeNull();
      expect(result).toEqual(created);
    });
  });

  describe('insertInventoryItemsBulk', () => {
    it('POSTs bulk items with default text source', async () => {
      mockFetch.mockResolvedValueOnce(
        jsonResponse({ items: [{ item_id: '1' }, { item_id: '2' }] }, true, 201)
      );

      const result = await insertInventoryItemsBulk([
        { name: 'Kale', quantity: '1', category: 'Produce', perishability_tier: 'use_this_week' },
        { name: 'Chicken', quantity: '2', category: 'Protein', perishability_tier: 'use_within_two_weeks' },
      ]);

      const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(payload.items).toHaveLength(2);
      expect(payload.items[0].source).toBe('text');
      expect(result).toHaveLength(2);
    });
  });

  describe('updateInventoryItem', () => {
    it('PATCHes the item by id', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));

      await updateInventoryItem('item-123', { used: true, unit: '' });

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe('/api/inventory/item-123');
      expect(init.method).toBe('PATCH');
      expect(JSON.parse(init.body)).toEqual({ used: true, unit: null });
    });

    it('throws on error', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ error: 'no permission' }, false, 403));
      await expect(updateInventoryItem('item-123', { used: true })).rejects.toThrow('no permission');
    });
  });

  describe('deleteInventoryItem', () => {
    it('DELETEs the item by id', async () => {
      mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));

      await deleteInventoryItem('item-123');

      expect(mockFetch).toHaveBeenCalledWith('/api/inventory/item-123', { method: 'DELETE' });
    });
  });
});
