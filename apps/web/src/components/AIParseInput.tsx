'use client';

import { useEffect, useRef, useState } from 'react';
import type { InventoryItem } from '@/shared';
import { createSpeechRecognizer, isSpeechSupported, type SpeechRecognizer } from '@/lib/speechRecognition';

interface AIParseInputProps {
  onItemsParsed: (items: Partial<InventoryItem>[]) => void;
}

export default function AIParseInput({ onItemsParsed }: AIParseInputProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);

  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const baseTextRef = useRef('');

  useEffect(() => {
    setSupported(isSpeechSupported());
  }, []);

  async function handleParse() {
    if (!text.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/inventory/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!res.ok) throw new Error('Parse failed');

      const { items } = await res.json();
      onItemsParsed(items);
      setText('');
    } catch {
      setError('Failed to parse. Check your API key and try again.');
    } finally {
      setLoading(false);
    }
  }

  function startListening() {
    setError('');
    if (!isSpeechSupported()) {
      setSupported(false);
      setError('Voice input is not supported in this browser.');
      return;
    }

    baseTextRef.current = text;

    const recognizer = createSpeechRecognizer({
      onTranscript: (transcript) => {
        setText(baseTextRef.current ? `${baseTextRef.current} ${transcript}`.trim() : transcript);
      },
      onError: (message) => {
        setError(message);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        recognizerRef.current = null;
      },
    });

    if (!recognizer) {
      setSupported(false);
      setError('Voice input is not supported in this browser.');
      return;
    }

    recognizerRef.current = recognizer;
    try {
      recognizer.start();
      setListening(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start microphone');
      setListening(false);
    }
  }

  function stopListening() {
    recognizerRef.current?.stop();
  }

  function toggleListening() {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'Paste, type, or tap the mic and read off your kitchen...\n\ne.g. "2 salmon fillets, a bunch of kale, half a bag of rice, Greek yogurt, 3 cans of black beans"'}
          rows={4}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400 resize-none"
        />
        {supported && (
          <button
            type="button"
            onClick={toggleListening}
            disabled={loading}
            aria-label={listening ? 'Stop recording' : 'Start voice input'}
            className={`absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center transition-colors disabled:opacity-50 ${
              listening
                ? 'bg-red-500 text-white animate-pulse'
                : 'bg-sage-100 text-sage-700 hover:bg-sage-200'
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14a3 3 0 003-3V5a3 3 0 00-6 0v6a3 3 0 003 3z" />
              <path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V20H8a1 1 0 100 2h8a1 1 0 100-2h-3v-2.08A7 7 0 0019 11z" />
            </svg>
          </button>
        )}
      </div>

      {listening && (
        <p className="text-xs text-red-600">Listening… tap the mic to stop.</p>
      )}

      {error && <p className="text-red-500 text-xs">{error}</p>}

      <button
        onClick={handleParse}
        disabled={loading || !text.trim()}
        className="bg-peach-500 hover:bg-peach-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
      >
        {loading ? (
          <>
            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
              <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
            </svg>
            Parsing...
          </>
        ) : (
          'Parse with AI'
        )}
      </button>
    </div>
  );
}
