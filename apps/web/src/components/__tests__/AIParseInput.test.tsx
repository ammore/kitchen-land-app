import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AIParseInput from '../AIParseInput';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('AIParseInput', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('renders textarea and parse button', () => {
    render(<AIParseInput onItemsParsed={jest.fn()} />);

    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Parse with AI' })).toBeInTheDocument();
  });

  it('disables button when textarea is empty', () => {
    render(<AIParseInput onItemsParsed={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Parse with AI' })).toBeDisabled();
  });

  it('calls API and returns parsed items on success', async () => {
    const user = userEvent.setup();
    const onItemsParsed = jest.fn();
    const mockItems = [
      { name: 'Salmon', quantity: '2', unit: 'lbs', category: 'Protein', perishability_tier: 'use_this_week' },
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: mockItems }),
    });

    render(<AIParseInput onItemsParsed={onItemsParsed} />);

    await user.type(screen.getByRole('textbox'), '2 lbs salmon');
    await user.click(screen.getByRole('button', { name: 'Parse with AI' }));

    await waitFor(() => {
      expect(onItemsParsed).toHaveBeenCalledWith(mockItems);
    });

    expect(mockFetch).toHaveBeenCalledWith('/api/inventory/parse', expect.objectContaining({
      method: 'POST',
    }));
  });

  it('shows error on API failure', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({ ok: false });

    render(<AIParseInput onItemsParsed={jest.fn()} />);

    await user.type(screen.getByRole('textbox'), 'some food');
    await user.click(screen.getByRole('button', { name: 'Parse with AI' }));

    await waitFor(() => {
      expect(screen.getByText(/Failed to parse/)).toBeInTheDocument();
    });
  });

  it('clears textarea after successful parse', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [] }),
    });

    render(<AIParseInput onItemsParsed={jest.fn()} />);

    const textarea = screen.getByRole('textbox');
    await user.type(textarea, 'some items');
    await user.click(screen.getByRole('button', { name: 'Parse with AI' }));

    await waitFor(() => {
      expect(textarea).toHaveValue('');
    });
  });
});
