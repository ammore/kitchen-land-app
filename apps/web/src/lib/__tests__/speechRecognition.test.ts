import {
  createSpeechRecognizer,
  isSpeechSupported,
  joinResults,
} from '../speechRecognition';

describe('joinResults', () => {
  it('joins multiple transcripts with single spaces', () => {
    expect(
      joinResults([{ transcript: 'two pounds' }, { transcript: 'of salmon' }])
    ).toBe('two pounds of salmon');
  });

  it('trims and ignores empty/null transcripts', () => {
    expect(
      joinResults([
        { transcript: '  hello  ' },
        { transcript: '' },
        { transcript: null },
        { transcript: 'world' },
      ])
    ).toBe('hello world');
  });

  it('returns empty string for empty input', () => {
    expect(joinResults([])).toBe('');
  });
});

describe('isSpeechSupported', () => {
  afterEach(() => {
    delete (window as any).SpeechRecognition;
    delete (window as any).webkitSpeechRecognition;
  });

  it('returns false when neither global is present', () => {
    expect(isSpeechSupported()).toBe(false);
  });

  it('returns true when SpeechRecognition exists', () => {
    (window as any).SpeechRecognition = jest.fn();
    expect(isSpeechSupported()).toBe(true);
  });

  it('returns true when webkitSpeechRecognition exists', () => {
    (window as any).webkitSpeechRecognition = jest.fn();
    expect(isSpeechSupported()).toBe(true);
  });
});

describe('createSpeechRecognizer', () => {
  afterEach(() => {
    delete (window as any).SpeechRecognition;
    delete (window as any).webkitSpeechRecognition;
  });

  it('returns null when no SpeechRecognition global exists', () => {
    const r = createSpeechRecognizer({
      onTranscript: jest.fn(),
      onError: jest.fn(),
      onEnd: jest.fn(),
    });
    expect(r).toBeNull();
  });

  it('configures continuous + interim results and en-US lang', () => {
    let created: any;
    (window as any).SpeechRecognition = jest.fn().mockImplementation(() => {
      created = {
        start: jest.fn(),
        stop: jest.fn(),
        continuous: false,
        interimResults: false,
        lang: '',
      };
      return created;
    });

    createSpeechRecognizer({
      onTranscript: jest.fn(),
      onError: jest.fn(),
      onEnd: jest.fn(),
    });

    expect(created.continuous).toBe(true);
    expect(created.interimResults).toBe(true);
    expect(created.lang).toBe('en-US');
  });

  it('forwards transcript events through joinResults', () => {
    let created: any;
    (window as any).SpeechRecognition = jest.fn().mockImplementation(() => {
      created = { start: jest.fn(), stop: jest.fn() };
      return created;
    });

    const onTranscript = jest.fn();
    createSpeechRecognizer({ onTranscript, onError: jest.fn(), onEnd: jest.fn() });

    created.onresult({
      results: [[{ transcript: 'hello' }], [{ transcript: 'world' }]],
    });

    expect(onTranscript).toHaveBeenCalledWith('hello world');
  });

  it('surfaces onerror with the event.error string', () => {
    let created: any;
    (window as any).SpeechRecognition = jest.fn().mockImplementation(() => {
      created = { start: jest.fn(), stop: jest.fn() };
      return created;
    });

    const onError = jest.fn();
    createSpeechRecognizer({ onTranscript: jest.fn(), onError, onEnd: jest.fn() });

    created.onerror({ error: 'not-allowed' });

    expect(onError).toHaveBeenCalledWith('Mic error: not-allowed');
  });
});
