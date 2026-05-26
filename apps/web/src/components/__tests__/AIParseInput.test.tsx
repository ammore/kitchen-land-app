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

  describe('voice input (Web Speech API)', () => {
    let recognizerInstances: Array<{
      start: jest.Mock;
      stop: jest.Mock;
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: ((e: any) => void) | null;
      onerror: ((e: any) => void) | null;
      onend: (() => void) | null;
    }>;

    beforeEach(() => {
      recognizerInstances = [];

      (window as any).SpeechRecognition = jest.fn().mockImplementation(() => {
        const instance: any = {
          start: jest.fn(),
          stop: jest.fn(),
          continuous: false,
          interimResults: false,
          lang: '',
          onresult: null,
          onerror: null,
          onend: null,
        };
        instance.stop.mockImplementation(() => instance.onend?.());
        recognizerInstances.push(instance);
        return instance;
      });
    });

    afterEach(() => {
      delete (window as any).SpeechRecognition;
      delete (window as any).webkitSpeechRecognition;
    });

    function emitTranscript(instance: typeof recognizerInstances[number], transcript: string) {
      instance.onresult?.({
        results: [[{ transcript }]],
      });
    }

    it('starts a recognizer, transcribes, and populates the textarea on stop', async () => {
      const user = userEvent.setup();
      render(<AIParseInput onItemsParsed={jest.fn()} />);

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));

      expect(recognizerInstances).toHaveLength(1);
      const r = recognizerInstances[0];
      expect(r.start).toHaveBeenCalled();
      expect(r.continuous).toBe(true);
      expect(r.interimResults).toBe(true);

      emitTranscript(r, 'two pounds of salmon and some kale');

      const textarea = screen.getByRole('textbox');
      await waitFor(() =>
        expect(textarea).toHaveValue('two pounds of salmon and some kale')
      );

      // Stop recording
      await user.click(screen.getByRole('button', { name: /Stop recording/i }));
      expect(r.stop).toHaveBeenCalled();
    });

    it('appends the live transcript to existing typed text without overwriting', async () => {
      const user = userEvent.setup();
      render(<AIParseInput onItemsParsed={jest.fn()} />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'salmon, kale');

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));
      const r = recognizerInstances[0];

      emitTranscript(r, 'and three cans of beans');

      await waitFor(() =>
        expect(textarea).toHaveValue('salmon, kale and three cans of beans')
      );
    });

    it('shows an error when the recognizer emits onerror', async () => {
      const user = userEvent.setup();
      render(<AIParseInput onItemsParsed={jest.fn()} />);

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));
      const r = recognizerInstances[0];

      r.onerror?.({ error: 'not-allowed' });

      await waitFor(() => {
        expect(screen.getByText(/Mic error: not-allowed/i)).toBeInTheDocument();
      });
    });

    it('hides the mic button when SpeechRecognition is unsupported', () => {
      delete (window as any).SpeechRecognition;
      delete (window as any).webkitSpeechRecognition;

      render(<AIParseInput onItemsParsed={jest.fn()} />);

      expect(
        screen.queryByRole('button', { name: /Start voice input/i })
      ).not.toBeInTheDocument();
    });
  });
});
