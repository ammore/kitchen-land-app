import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddItemForm from '../AddItemForm';

describe('AddItemForm', () => {
  it('renders all form fields', () => {
    render(<AddItemForm onAdd={jest.fn()} />);

    expect(screen.getByPlaceholderText('Item name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Qty')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Unit')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('calls onAdd with form values on submit', async () => {
    const user = userEvent.setup();
    const onAdd = jest.fn();
    render(<AddItemForm onAdd={onAdd} />);

    await user.type(screen.getByPlaceholderText('Item name'), 'Salmon');
    await user.clear(screen.getByPlaceholderText('Qty'));
    await user.type(screen.getByPlaceholderText('Qty'), '2');
    await user.type(screen.getByPlaceholderText('Unit'), 'lbs');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Salmon',
        quantity: '2',
        unit: 'lbs',
        category: 'Produce',
        perishability_tier: 'use_this_week',
      })
    );
  });

  it('clears form after submission', async () => {
    const user = userEvent.setup();
    render(<AddItemForm onAdd={jest.fn()} />);

    const nameInput = screen.getByPlaceholderText('Item name');
    await user.type(nameInput, 'Kale');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(nameInput).toHaveValue('');
  });

  it('does not submit if name is empty', async () => {
    const user = userEvent.setup();
    const onAdd = jest.fn();
    render(<AddItemForm onAdd={onAdd} />);

    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(onAdd).not.toHaveBeenCalled();
  });
});
