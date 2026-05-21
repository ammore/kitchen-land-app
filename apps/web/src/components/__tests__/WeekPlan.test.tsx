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

  it('marks the Mark-as-cooked button with print-hide so it disappears in print mode', () => {
    const days: DayEntry[] = [
      { day: 'Monday', meal_name: 'Salad', day_id: 'd1', recipe_id: 'r1' },
    ];

    render(<WeekPlan days={days} onToggleCooked={() => {}} />);

    const button = screen.getByRole('button', { name: /Mark as cooked/i });
    expect(button.className).toContain('print-hide');
  });
});
