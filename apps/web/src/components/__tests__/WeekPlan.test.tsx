import { render, screen } from '@testing-library/react';
import WeekPlan, { type DayEntry } from '../WeekPlan';

describe('WeekPlan', () => {
  it('renders all 7 days even with partial entries', () => {
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Kale Caesar', complexity: 'Easy', note: 'Use kale first' },
      { day: 'Wednesday', meal_name: 'Roast Chicken', complexity: 'Involved' },
    ];

    render(<WeekPlan days={days} />);

    expect(screen.getByText('Kale Caesar')).toBeInTheDocument();
    expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    expect(screen.getAllByText('No meal assigned').length).toBeGreaterThan(0);
  });

  it('preserves Monday-through-Sunday order regardless of input order', () => {
    const days: DayEntry[] = [
      { day: 'Friday', meal_name: 'Pizza' },
      { day: 'Monday', meal_name: 'Salad' },
      { day: 'Wednesday', meal_name: 'Tacos' },
    ];

    render(<WeekPlan days={days} />);

    const listItems = screen.getAllByRole('listitem');
    expect(listItems[0]).toHaveTextContent('Monday');
    expect(listItems[4]).toHaveTextContent('Friday');
  });

  it('shows Quick suggestion label for non-library meals', () => {
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Leftovers remix', from_library: false },
    ];

    render(<WeekPlan days={days} />);

    expect(screen.getByText('Quick suggestion')).toBeInTheDocument();
  });

  it('shows key inventory items when present', () => {
    const days: DayEntry[] = [
      {
        day: 'Monday',
        meal_name: 'Salmon Bowl',
        key_inventory_items_used: ['salmon', 'kale'],
      },
    ];

    render(<WeekPlan days={days} />);

    expect(screen.getByText(/Uses: salmon, kale/)).toBeInTheDocument();
  });

  it('renders the AI note in italic text', () => {
    const days: DayEntry[] = [
      { day: 'Tuesday', meal_name: 'Pasta', note: 'Easy midweek option' },
    ];

    render(<WeekPlan days={days} />);

    const note = screen.getByText('Easy midweek option');
    expect(note).toBeInTheDocument();
    expect(note.className).toContain('italic');
  });

  it('hides day-level action buttons in print mode via print-hide wrapper', () => {
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Salad', day_id: 'd1', recipe_id: 'r1' },
    ];

    render(<WeekPlan days={days} onToggleCooked={() => {}} />);

    const button = screen.getByRole('button', { name: /Mark as cooked/i });
    const wrapper = button.parentElement!;
    expect(wrapper.className).toContain('print-hide');
  });

  it('renders a Swap button when onRequestSwap is provided', () => {
    const onRequestSwap = jest.fn();
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Salad', day_id: 'd1', recipe_id: 'r1' },
    ];

    render(<WeekPlan days={days} onRequestSwap={onRequestSwap} />);

    const swap = screen.getByRole('button', { name: /Swap/i });
    swap.click();
    expect(onRequestSwap).toHaveBeenCalledWith('Monday');
  });

  it('hides the Swap button for the day currently being swapped', () => {
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Salad', day_id: 'd1' },
      { day: 'Tuesday', meal_name: 'Pasta', day_id: 'd2' },
    ];

    render(<WeekPlan days={days} onRequestSwap={() => {}} swappingDay="Monday" />);

    const swapButtons = screen.getAllByRole('button', { name: /Swap/i });
    expect(swapButtons).toHaveLength(1); // only Tuesday's Swap remains
  });

  it('hides the Swap button for a cooked day', () => {
    const days: DayEntry[] = [
      {
        day: 'Monday',
        meal_name: 'Salad',
        day_id: 'd1',
        cooked_at: '2026-04-21T19:00:00Z',
      },
    ];

    render(<WeekPlan days={days} onRequestSwap={() => {}} />);

    expect(screen.queryByRole('button', { name: /^Swap$/i })).not.toBeInTheDocument();
  });
});
