import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RecipeEditForm, { type EditableRecipe } from '../RecipeEditForm';

function baseRecipe(overrides: Partial<EditableRecipe> = {}): EditableRecipe {
  return {
    title: 'Kale Caesar',
    description: 'A light salad',
    ingredients: [
      { name: 'kale', quantity: '1', unit: 'bunch' },
      { name: 'lemon', quantity: '1', unit: '' },
    ],
    instructions: 'Massage kale. Dress.',
    prep_complexity: 'Easy',
    prep_time_minutes: 15,
    tags: ['salad', 'lunch'],
    ...overrides,
  };
}

describe('RecipeEditForm', () => {
  it('pre-fills all fields from the parsed recipe', () => {
    render(<RecipeEditForm initial={baseRecipe()} onSave={jest.fn()} onCancel={jest.fn()} saving={false} />);

    expect(screen.getByDisplayValue('Kale Caesar')).toBeInTheDocument();
    expect(screen.getByDisplayValue('A light salad')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Massage kale. Dress.')).toBeInTheDocument();
    expect(screen.getByDisplayValue('kale')).toBeInTheDocument();
    expect(screen.getByDisplayValue('salad, lunch')).toBeInTheDocument();
  });

  it('saves edited values', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(<RecipeEditForm initial={baseRecipe()} onSave={onSave} onCancel={jest.fn()} saving={false} />);

    const titleInput = screen.getByDisplayValue('Kale Caesar');
    await user.clear(titleInput);
    await user.type(titleInput, 'Massaged Kale');

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Massaged Kale' }));
  });

  it('lets user remove and add ingredients', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(<RecipeEditForm initial={baseRecipe()} onSave={onSave} onCancel={jest.fn()} saving={false} />);

    // Remove first ingredient
    const removeButtons = screen.getAllByLabelText('Remove ingredient');
    await user.click(removeButtons[0]);

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    const call = onSave.mock.calls[0][0];
    expect(call.ingredients).toHaveLength(1);
    expect(call.ingredients[0].name).toBe('lemon');
  });

  it('filters out empty ingredient rows on save', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(
      <RecipeEditForm
        initial={baseRecipe({ ingredients: [{ name: 'kale', quantity: '1', unit: 'bunch' }] })}
        onSave={onSave}
        onCancel={jest.fn()}
        saving={false}
      />
    );

    // Add a new blank ingredient row and save without filling
    await user.click(screen.getByRole('button', { name: /Add ingredient/i }));
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    const call = onSave.mock.calls[0][0];
    expect(call.ingredients).toHaveLength(1);
  });

  it('parses tags from comma-separated input', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(<RecipeEditForm initial={baseRecipe({ tags: [] })} onSave={onSave} onCancel={jest.fn()} saving={false} />);

    const tagInput = screen.getByPlaceholderText(/e.g. dinner/i);
    await user.type(tagInput, 'dinner, italian, quick');
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    const call = onSave.mock.calls[0][0];
    expect(call.tags).toEqual(['dinner', 'italian', 'quick']);
  });

  it('disables save when title is empty', () => {
    render(
      <RecipeEditForm
        initial={baseRecipe({ title: '' })}
        onSave={jest.fn()}
        onCancel={jest.fn()}
        saving={false}
      />
    );

    expect(screen.getByRole('button', { name: 'Save recipe' })).toBeDisabled();
  });

  it('calls onCancel when cancel clicked', async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();

    render(<RecipeEditForm initial={baseRecipe()} onSave={jest.fn()} onCancel={onCancel} saving={false} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('pre-fills and saves the source URL', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(
      <RecipeEditForm
        initial={baseRecipe({ source_url: 'https://example.com/recipe' })}
        onSave={onSave}
        onCancel={jest.fn()}
        saving={false}
      />
    );

    expect(screen.getByDisplayValue('https://example.com/recipe')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    const call = onSave.mock.calls[0][0];
    expect(call.source_url).toBe('https://example.com/recipe');
  });

  it('omits source_url when left blank', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(<RecipeEditForm initial={baseRecipe()} onSave={onSave} onCancel={jest.fn()} saving={false} />);
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    const call = onSave.mock.calls[0][0];
    expect(call.source_url).toBeUndefined();
  });
});
