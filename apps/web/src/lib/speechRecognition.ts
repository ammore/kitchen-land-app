export interface SpeechCallbacks {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognizer {
  start: () => void;
  stop: () => void;
}

export function isSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  );
}

export function joinResults(results: Array<{ transcript?: string | null }>): string {
  return results
    .map((r) => (r?.transcript ?? '').trim())
    .filter(Boolean)
    .join(' ');
}

export function createSpeechRecognizer(callbacks: SpeechCallbacks): SpeechRecognizer | null {
  const SR =
    typeof window !== 'undefined'
      ? (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
          .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
          .webkitSpeechRecognition
      : null;
  if (!SR) return null;

  const recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onresult = (event: any) => {
    const alts: Array<{ transcript: string }> = [];
    for (let i = 0; i < event.results.length; i++) {
      alts.push({ transcript: event.results[i][0]?.transcript ?? '' });
    }
    callbacks.onTranscript(joinResults(alts));
  };
  recognition.onerror = (event: any) =>
    callbacks.onError(`Mic error: ${event.error}`);
  recognition.onend = () => callbacks.onEnd();

  return {
    start() {
      recognition.start();
    },
    stop() {
      recognition.stop();
    },
  };
}
