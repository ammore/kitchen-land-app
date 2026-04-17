'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { createRecipe, uploadRecipeFile, type ParsedRecipe } from '@/lib/recipes';
import RecipeEditForm from '@/components/RecipeEditForm';

type Mode = 'choose' | 'upload' | 'paste' | 'url' | 'parsing' | 'review';

export default function NewRecipePage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('choose');
  const [parsed, setParsed] = useState<ParsedRecipe | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [pastedUrl, setPastedUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function parseFromFile(file: File) {
    setError('');
    setMode('parsing');
    setPendingFile(file);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/recipes/parse', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const { error: msg } = await res.json().catch(() => ({ error: 'Parse failed' }));
        throw new Error(msg);
      }

      const { recipe } = await res.json();
      setParsed(recipe);
      setMode('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse recipe');
      setMode('upload');
    }
  }

  async function parseFromText() {
    if (!pastedText.trim()) return;
    setError('');
    setMode('parsing');

    try {
      const res = await fetch('/api/recipes/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: pastedText }),
      });

      if (!res.ok) {
        const { error: msg } = await res.json().catch(() => ({ error: 'Parse failed' }));
        throw new Error(msg);
      }

      const { recipe } = await res.json();
      setParsed(recipe);
      setMode('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse recipe');
      setMode('paste');
    }
  }

  async function parseFromUrl() {
    if (!pastedUrl.trim()) return;
    setError('');
    setMode('parsing');

    try {
      const res = await fetch('/api/recipes/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: pastedUrl }),
      });

      if (!res.ok) {
        const { error: msg } = await res.json().catch(() => ({ error: 'Parse failed' }));
        throw new Error(msg);
      }

      const { recipe, source_url } = await res.json();
      setParsed(recipe);
      setSourceUrl(source_url ?? pastedUrl);
      setMode('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse recipe');
      setMode('url');
    }
  }

  async function saveRecipe(edited: ParsedRecipe & { source_url?: string }) {
    setSaving(true);
    setError('');

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be signed in to save recipes.');

      let filePath: string | undefined;
      let fileType: string | undefined;
      let fileName: string | undefined;

      if (pendingFile) {
        const uploaded = await uploadRecipeFile(supabase, user.id, pendingFile);
        filePath = uploaded.path;
        fileType = uploaded.type;
        fileName = uploaded.name;
      }

      const recipe = await createRecipe(supabase, user.id, {
        ...edited,
        source_file_path: filePath,
        source_file_type: fileType,
        source_file_name: fileName,
        source_url: edited.source_url || sourceUrl || undefined,
      });

      router.push(`/recipes/${recipe.recipe_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save recipe');
      setSaving(false);
    }
  }

  function reset() {
    setMode('choose');
    setParsed(null);
    setPendingFile(null);
    setPastedText('');
    setPastedUrl('');
    setSourceUrl('');
    setError('');
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/recipes" className="text-sm text-gray-500 hover:text-sage-700">
            ← Back to recipes
          </Link>
          <h1 className="text-2xl font-bold text-sage-800 mt-2">Add recipe</h1>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {mode === 'choose' && (
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            onClick={() => setMode('upload')}
            className="bg-white border border-gray-200 hover:border-sage-300 rounded-xl p-5 text-left transition-all"
          >
            <div className="text-2xl mb-2">📷</div>
            <h3 className="font-semibold text-sage-800">Upload a file</h3>
            <p className="text-xs text-gray-500 mt-1">Screenshot, photo, PDF, or HTML</p>
          </button>
          <button
            onClick={() => setMode('url')}
            className="bg-white border border-gray-200 hover:border-sage-300 rounded-xl p-5 text-left transition-all"
          >
            <div className="text-2xl mb-2">🔗</div>
            <h3 className="font-semibold text-sage-800">From a URL</h3>
            <p className="text-xs text-gray-500 mt-1">Recipe blog, NYT Cooking, etc.</p>
          </button>
          <button
            onClick={() => setMode('paste')}
            className="bg-white border border-gray-200 hover:border-sage-300 rounded-xl p-5 text-left transition-all"
          >
            <div className="text-2xl mb-2">📋</div>
            <h3 className="font-semibold text-sage-800">Paste text</h3>
            <p className="text-xs text-gray-500 mt-1">Copy from anywhere</p>
          </button>
          <button
            onClick={() => {
              setParsed({
                title: '',
                description: '',
                ingredients: [{ name: '', quantity: '', unit: '' }],
                instructions: '',
                prep_complexity: 'Easy',
                prep_time_minutes: null,
                tags: [],
              });
              setMode('review');
            }}
            className="bg-white border border-gray-200 hover:border-sage-300 rounded-xl p-5 text-left transition-all"
          >
            <div className="text-2xl mb-2">✏️</div>
            <h3 className="font-semibold text-sage-800">Type it out</h3>
            <p className="text-xs text-gray-500 mt-1">Enter it manually</p>
          </button>
        </div>
      )}

      {mode === 'upload' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-2">
              Choose an image, PDF, or HTML file
            </span>
            <input
              type="file"
              accept="image/*,application/pdf,text/html,.html,.htm"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) parseFromFile(file);
              }}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-sage-600 file:text-white hover:file:bg-sage-700"
            />
          </label>
          <p className="text-xs text-gray-400">
            Kitchen Land will extract the recipe using AI, then let you review and edit before saving.
            The original file is saved so you can double-check anything that looks wrong.
          </p>
          <button onClick={reset} className="text-sm text-gray-500 hover:text-gray-700">
            ← Change method
          </button>
        </div>
      )}

      {mode === 'url' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-2">Recipe URL</span>
            <input
              type="url"
              value={pastedUrl}
              onChange={(e) => setPastedUrl(e.target.value)}
              placeholder="https://cooking.nytimes.com/recipes/..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && pastedUrl.trim()) parseFromUrl();
              }}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
            />
          </label>
          <p className="text-xs text-gray-400">
            Kitchen Land will fetch the page and extract the recipe. The original URL is saved
            so you can always open the source.
          </p>
          <div className="flex gap-2">
            <button
              onClick={parseFromUrl}
              disabled={!pastedUrl.trim()}
              className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              Fetch and parse
            </button>
            <button onClick={reset} className="text-sm text-gray-500 hover:text-gray-700 px-2">
              ← Change method
            </button>
          </div>
        </div>
      )}

      {mode === 'paste' && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-2">
              Paste the recipe text
            </span>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={12}
              placeholder="Paste ingredients, steps, title — whatever you have."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-400"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={parseFromText}
              disabled={!pastedText.trim()}
              className="bg-sage-600 hover:bg-sage-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              Parse with AI
            </button>
            <button onClick={reset} className="text-sm text-gray-500 hover:text-gray-700 px-2">
              ← Change method
            </button>
          </div>
        </div>
      )}

      {mode === 'parsing' && (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <div className="inline-block w-8 h-8 border-4 border-sage-200 border-t-sage-600 rounded-full animate-spin mb-4" />
          <p className="text-sm text-gray-500">Reading your recipe...</p>
        </div>
      )}

      {mode === 'review' && parsed && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="mb-4 pb-4 border-b border-gray-100">
            <h2 className="font-semibold text-sage-800">Review and edit</h2>
            <p className="text-xs text-gray-500 mt-1">
              Check the AI&apos;s work. You can fix anything before saving.
              {pendingFile && ' The original file will be saved so you can reference it later.'}
              {sourceUrl && ' The source URL will be saved too.'}
            </p>
          </div>
          <RecipeEditForm
            initial={{ ...parsed, source_url: sourceUrl || undefined }}
            onSave={saveRecipe}
            onCancel={reset}
            saving={saving}
          />
        </div>
      )}
    </div>
  );
}
