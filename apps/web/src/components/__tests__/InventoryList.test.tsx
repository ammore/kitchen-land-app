import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InventoryList from '../InventoryList';
import type { InventoryItem } from '@/shared';

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    item_id: crypto.randomUUID(),
    user_id: 'local',
    name: 'Test Item',
    quantity: '1',
    category: 'Produce',
    perishability_tier: 'use_this_week',
    source: 'manual',
    added_at: new Date().toISOString(),
    used: false,
    ...overrides,
  };
}

const noopEdit = async () => {};

describe('InventoryList', () => {
  it('shows empty state when no items', () => {
    render(<InventoryList items={[]} onToggleUsed={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('No items in your kitchen yet.')).toBeInTheDocument();
  });

  it('renders items grouped by category', () => {
    const items = [
      makeItem({ name: 'Kale', category: 'Produce' }),
      makeItem({ name: 'Chicken', category: 'Protein' }),
      makeItem({ name: 'Milk', category: 'Dairy' }),
    ];

    render(<InventoryList items={items} onToggleUsed={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('Kale')).toBeInTheDocument();
    expect(screen.getByText('Chicken')).toBeInTheDocument();
    expect(screen.getByText('Milk')).toBeInTheDocument();
  });

  it('shows perishability tier label', () => {
    const items = [makeItem({ name: 'Salmon', perishability_tier: 'use_this_week' })];

    render(<InventoryList items={items} onToggleUsed={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByText('Use this week')).toBeInTheDocument();
  });

  it('calls onToggleUsed when checkbox clicked', async () => {
    const user = userEvent.setup();
    const onToggleUsed = jest.fn();
    const item = makeItem({ item_id: 'abc', name: 'Kale', used: false });

    render(<InventoryList items={[item]} onToggleUsed={onToggleUsed} onDelete={jest.fn()} />);

    // The checkbox button is the first button in each item row
    const buttons = screen.getAllByRole('button');
    const checkbox = buttons[0];
    await user.click(checkbox);

    expect(onToggleUsed).toHaveBeenCalledWith('abc', true);
  });

  it('calls onDelete when delete button clicked', async () => {
    const user = userEvent.setup();
    const onDelete = jest.fn();
    const item = makeItem({ item_id: 'xyz', name: 'Old Milk' });

    render(<InventoryList items={[item]} onToggleUsed={jest.fn()} onDelete={onDelete} />);

    // Delete button is the last button in each item row
    const buttons = screen.getAllByRole('button');
    const deleteBtn = buttons[buttons.length - 1];
    await user.click(deleteBtn);

    expect(onDelete).toHaveBeenCalledWith('xyz');
  });

  it('applies strikethrough style to used items', () => {
    const items = [makeItem({ name: 'Used Item', used: true })];

    render(<InventoryList items={items} onToggleUsed={jest.fn()} onDelete={jest.fn()} />);

    const itemName = screen.getByText('Used Item');
    expect(itemName.className).toContain('line-through');
  });

  it('shows inline edit form when edit button clicked', async () => {
    const user = userEvent.setup();
    const item = makeItem({ item_id: 'e1', name: 'Kale', quantity: '1', unit: 'bunch' });

    render(
      <InventoryList
        items={[item]}
        onToggleUsed={jest.fn()}
        onDelete={jest.fn()}
        onEdit={noopEdit}
      />
    );

    const editBtn = screen.getByLabelText('Edit item');
    await user.click(editBtn);

    expect(screen.getByLabelText('Item name')).toHaveValue('Kale');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('calls onEdit with patched values on save', async () => {
    const user = userEvent.setup();
    const onEdit = jest.fn().mockResolvedValue(undefined);
    const item = makeItem({ item_id: 'e2', name: 'Kale', quantity: '1' });

    render(
      <InventoryList
        items={[item]}
        onToggleUsed={jest.fn()}
        onDelete={jest.fn()}
        onEdit={onEdit}
      />
    );

    await user.click(screen.getByLabelText('Edit item'));

    const nameInput = screen.getByLabelText('Item name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Dinosaur Kale');

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onEdit).toHaveBeenCalledWith(
      'e2',
      expect.objectContaining({ name: 'Dinosaur Kale' })
    );
  });

  it('cancels inline edit without calling onEdit', async () => {
    const user = userEvent.setup();
    const onEdit = jest.fn();
    const item = makeItem({ item_id: 'e3', name: 'Kale' });

    render(
      <InventoryList
        items={[item]}
        onToggleUsed={jest.fn()}
        onDelete={jest.fn()}
        onEdit={onEdit}
      />
    );

    await user.click(screen.getByLabelText('Edit item'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onEdit).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});
