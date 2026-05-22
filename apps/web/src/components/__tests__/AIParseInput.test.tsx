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

  describe('voice input', () => {
    let mockStop: jest.Mock;
    let mockGetUserMedia: jest.Mock;
    let recorderInstances: Array<{
      start: jest.Mock;
      stop: jest.Mock;
      ondataavailable: ((e: { data: Blob }) => void) | null;
      onstop: (() => void) | null;
    }>;

    beforeEach(() => {
      recorderInstances = [];
      mockStop = jest.fn();

      mockGetUserMedia = jest.fn().mockResolvedValue({
        getTracks: () => [{ stop: mockStop }],
      });

      Object.defineProperty(global.navigator, 'mediaDevices', {
        value: { getUserMedia: mockGetUserMedia },
        configurable: true,
      });

      (global as any).MediaRecorder = jest.fn().mockImplementation(() => {
        const instance = {
          start: jest.fn(),
          stop: jest.fn(),
          ondataavailable: null as ((e: { data: Blob }) => void) | null,
          onstop: null as (() => void) | null,
        };
        instance.stop.mockImplementation(() => instance.onstop?.());
        recorderInstances.push(instance);
        return instance;
      });
    });

    it('requests mic, records, transcribes, and populates the textarea', async () => {
      const user = userEvent.setup();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ text: 'two pounds of salmon and some kale' }),
      });

      render(<AIParseInput onItemsParsed={jest.fn()} />);

      const micButton = screen.getByRole('button', { name: /Start voice input/i });
      await user.click(micButton);

      await waitFor(() => expect(mockGetUserMedia).toHaveBeenCalled());
      expect(recorderInstances).toHaveLength(1);
      expect(recorderInstances[0].start).toHaveBeenCalled();

      // Sanity: button is now "Stop recording"
      expect(screen.getByRole('button', { name: /Stop recording/i })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Stop recording/i }));

      await waitFor(() =>
        expect(mockFetch).toHaveBeenCalledWith(
          '/api/inventory/transcribe',
          expect.objectContaining({ method: 'POST' })
        )
      );

      const textarea = screen.getByRole('textbox');
      await waitFor(() =>
        expect(textarea).toHaveValue('two pounds of salmon and some kale')
      );
      expect(mockStop).toHaveBeenCalled(); // mic track was released
    });

    it('appends transcript to existing typed text instead of overwriting', async () => {
      const user = userEvent.setup();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ text: 'and three cans of beans' }),
      });

      render(<AIParseInput onItemsParsed={jest.fn()} />);

      const textarea = screen.getByRole('textbox');
      await user.type(textarea, 'salmon, kale');

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));
      await waitFor(() => expect(recorderInstances).toHaveLength(1));
      await user.click(screen.getByRole('button', { name: /Stop recording/i }));

      await waitFor(() =>
        expect(textarea).toHaveValue('salmon, kale and three cans of beans')
      );
    });

    it('surfaces permission errors without crashing', async () => {
      const user = userEvent.setup();
      mockGetUserMedia.mockRejectedValueOnce(new Error('NotAllowedError'));

      render(<AIParseInput onItemsParsed={jest.fn()} />);

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));

      await waitFor(() => {
        expect(screen.getByText(/Microphone access denied/i)).toBeInTheDocument();
      });
    });

    it('shows an error when transcription fails', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({ ok: false });

      render(<AIParseInput onItemsParsed={jest.fn()} />);

      await user.click(screen.getByRole('button', { name: /Start voice input/i }));
      await waitFor(() => expect(recorderInstances).toHaveLength(1));
      await user.click(screen.getByRole('button', { name: /Stop recording/i }));

      await waitFor(() => {
        expect(screen.getByText(/Failed to transcribe/i)).toBeInTheDocument();
      });
    });
  });
});
