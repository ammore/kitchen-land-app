import {
  fetchInventory,
  insertInventoryItem,
  insertInventoryItemsBulk,
  updateInventoryItem,
  deleteInventoryItem,
} from '../inventory';

function makeMockSupabase(handlers: Record<string, any> = {}) {
  const chain: any = {
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    single: jest.fn(),
    ...handlers,
  };

  const from = jest.fn().mockReturnValue(chain);
  return { from, chain };
}

describe('inventory lib', () => {
  describe('fetchInventory', () => {
    it('returns items sorted by added_at desc', async () => {
      const items = [{ item_id: '1', name: 'Kale' }];
      const { from, chain } = makeMockSupabase({
        order: jest.fn().mockResolvedValue({ data: items, error: null }),
      });

      const result = await fetchInventory({ from } as any);

      expect(from).toHaveBeenCalledWith('inventory_items');
      expect(chain.select).toHaveBeenCalledWith('*');
      expect(chain.order).toHaveBeenCalledWith('added_at', { ascending: false });
      expect(result).toEqual(items);
    });

    it('returns empty array when data is null', async () => {
      const { from } = makeMockSupabase({
        order: jest.fn().mockResolvedValue({ data: null, error: null }),
      });

      const result = await fetchInventory({ from } as any);
      expect(result).toEqual([]);
    });

    it('throws on error', async () => {
      const { from } = makeMockSupabase({
        order: jest.fn().mockResolvedValue({ data: null, error: new Error('boom') }),
      });

      await expect(fetchInventory({ from } as any)).rejects.toThrow('boom');
    });
  });

  describe('insertInventoryItem', () => {
    it('inserts and returns the created row', async () => {
      const created = { item_id: 'abc', name: 'Kale' };
      const { from, chain } = makeMockSupabase({
        single: jest.fn().mockResolvedValue({ data: created, error: null }),
      });

      const result = await insertInventoryItem({ from } as any, 'user-1', {
        name: 'Kale',
        quantity: '1',
        category: 'Produce',
        perishability_tier: 'use_this_week',
      });

      expect(from).toHaveBeenCalledWith('inventory_items');
      expect(chain.insert).toHaveBeenCalledWith(
        expect.objectContaining({ user_id: 'user-1', name: 'Kale', source: 'manual' })
      );
      expect(result).toEqual(created);
    });

    it('converts empty-string unit/expiration to null', async () => {
      const { from, chain } = makeMockSupabase({
        single: jest.fn().mockResolvedValue({ data: {}, error: null }),
      });

      await insertInventoryItem({ from } as any, 'user-1', {
        name: 'Kale',
        quantity: '1',
        unit: '',
        category: 'Produce',
        perishability_tier: 'use_this_week',
        expiration_date: '',
      });

      const payload = chain.insert.mock.calls[0][0];
      expect(payload.unit).toBeNull();
      expect(payload.expiration_date).toBeNull();
    });
  });

  describe('insertInventoryItemsBulk', () => {
    it('inserts an array of rows with default text source', async () => {
      const { from, chain } = makeMockSupabase({
        select: jest.fn().mockResolvedValue({ data: [{ item_id: '1' }, { item_id: '2' }], error: null }),
      });

      const result = await insertInventoryItemsBulk({ from } as any, 'user-1', [
        { name: 'Kale', quantity: '1', category: 'Produce', perishability_tier: 'use_this_week' },
        { name: 'Chicken', quantity: '2', category: 'Protein', perishability_tier: 'use_within_two_weeks' },
      ]);

      const payload = chain.insert.mock.calls[0][0];
      expect(payload).toHaveLength(2);
      expect(payload[0].source).toBe('text');
      expect(result).toHaveLength(2);
    });
  });

  describe('updateInventoryItem', () => {
    it('updates the item by id', async () => {
      const { from, chain } = makeMockSupabase({
        eq: jest.fn().mockResolvedValue({ error: null }),
      });

      await updateInventoryItem({ from } as any, 'item-123', { used: true });

      expect(chain.update).toHaveBeenCalledWith({ used: true });
      expect(chain.eq).toHaveBeenCalledWith('item_id', 'item-123');
    });

    it('throws on error', async () => {
      const { from } = makeMockSupabase({
        eq: jest.fn().mockResolvedValue({ error: new Error('no permission') }),
      });

      await expect(updateInventoryItem({ from } as any, 'item-123', { used: true })).rejects.toThrow(
        'no permission'
      );
    });
  });

  describe('deleteInventoryItem', () => {
    it('deletes the item by id', async () => {
      const { from, chain } = makeMockSupabase({
        eq: jest.fn().mockResolvedValue({ error: null }),
      });

      await deleteInventoryItem({ from } as any, 'item-123');

      expect(chain.delete).toHaveBeenCalled();
      expect(chain.eq).toHaveBeenCalledWith('item_id', 'item-123');
    });
  });
});
