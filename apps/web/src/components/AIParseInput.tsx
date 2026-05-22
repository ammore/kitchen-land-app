'use client';

import { useRef, useState } from 'react';
import type { InventoryItem } from '@/shared';

interface AIParseInputProps {
  onItemsParsed: (items: Partial<InventoryItem>[]) => void;
}

type VoiceMode = 'idle' | 'recording' | 'transcribing';

export default function AIParseInput({ onItemsParsed }: AIParseInputProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('idle');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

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

  async function transcribe(blob: Blob) {
    setVoiceMode('transcribing');
    try {
      const form = new FormData();
      form.append('audio', blob, 'recording.webm');
      const res = await fetch('/api/inventory/transcribe', {
        method: 'POST',
        body: form,
      });
      if (!res.ok) throw new Error('Transcribe failed');
      const { text: transcript } = await res.json();
      setText((prev) => (prev ? `${prev} ${transcript}`.trim() : transcript));
    } catch {
      setError('Failed to transcribe. Try again or type instead.');
    } finally {
      setVoiceMode('idle');
    }
  }

  async function startRecording() {
    setError('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Voice input is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        void transcribe(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setVoiceMode('recording');
    } catch {
      setError('Microphone access denied.');
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
  }

  function toggleRecording() {
    if (voiceMode === 'recording') {
      stopRecording();
    } else if (voiceMode === 'idle') {
      void startRecording();
    }
  }

  const micDisabled = voiceMode === 'transcribing' || loading;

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
        <button
          type="button"
          onClick={toggleRecording}
          disabled={micDisabled}
          aria-label={
            voiceMode === 'recording'
              ? 'Stop recording'
              : voiceMode === 'transcribing'
                ? 'Transcribing'
                : 'Start voice input'
          }
          className={`absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center transition-colors disabled:opacity-50 ${
            voiceMode === 'recording'
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-sage-100 text-sage-700 hover:bg-sage-200'
          }`}
        >
          {voiceMode === 'transcribing' ? (
            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
              <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
            </svg>
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14a3 3 0 003-3V5a3 3 0 00-6 0v6a3 3 0 003 3z" />
              <path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V20H8a1 1 0 100 2h8a1 1 0 100-2h-3v-2.08A7 7 0 0019 11z" />
            </svg>
          )}
        </button>
      </div>

      {voiceMode === 'recording' && (
        <p className="text-xs text-red-600">Recording… tap the mic to stop.</p>
      )}
      {voiceMode === 'transcribing' && (
        <p className="text-xs text-gray-500">Transcribing…</p>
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
