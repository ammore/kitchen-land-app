'use client';

import { useState } from 'react';
import type { InventoryItem } from '@/shared';

interface AIParseInputProps {
  onItemsParsed: (items: Partial<InventoryItem>[]) => void;
}

export default function AIParseInput({ onItemsParsed }: AIParseInputProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  return (
    <div className="space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Paste or type a list of what\'s in your kitchen...\n\ne.g. "2 salmon fillets, a bunch of kale, half a bag of rice, Greek yogurt, 3 cans of black beans"'}
        rows={4}
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400 resize-none"
      />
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
