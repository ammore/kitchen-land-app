import type { Recipe, RecipeIngredient, PrepComplexity } from '@/shared';

export interface ParsedRecipe {
  title: string;
  description?: string | null;
  ingredients: RecipeIngredient[];
  instructions: string;
  prep_complexity: PrepComplexity;
  prep_time_minutes?: number | null;
  tags?: string[];
}

export interface NewRecipeInput extends ParsedRecipe {
  source_file_path?: string;
  source_file_type?: string;
  source_file_name?: string;
  source_url?: string;
  source_notes?: string;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: fallbackMsg }));
    throw new Error(body.error || fallbackMsg);
  }
  return res.json();
}

export async function uploadRecipeFile(
  file: File
): Promise<{ path: string; type: string; name: string }> {
  const signRes = await fetch('/api/recipes/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
    }),
  });
  const { path, uploadUrl } = await parseJson<{ path: string; uploadUrl: string }>(
    signRes,
    'Failed to prepare upload'
  );

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error('Failed to upload file to storage');
  }

  return { path, type: file.type, name: file.name };
}

export async function getRecipeFileUrl(
  path: string,
  expiresInSeconds = 60 * 60
): Promise<string> {
  const params = new URLSearchParams({
    path,
    expiresIn: String(expiresInSeconds),
  });
  const res = await fetch(`/api/recipes/files?${params.toString()}`, { cache: 'no-store' });
  const data = await parseJson<{ url: string }>(res, 'Failed to get file URL');
  return data.url;
}

export async function createRecipe(input: NewRecipeInput): Promise<Recipe> {
  const res = await fetch('/api/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
      description: input.description || null,
      prep_time_minutes: input.prep_time_minutes ?? null,
      tags: input.tags ?? [],
      source_notes: input.source_notes || null,
      source_file_path: input.source_file_path || null,
      source_file_type: input.source_file_type || null,
      source_file_name: input.source_file_name || null,
      source_url: input.source_url || null,
    }),
  });
  const data = await parseJson<{ recipe: Recipe }>(res, 'Failed to save recipe');
  return data.recipe;
}

export async function fetchRecipes(): Promise<Recipe[]> {
  const res = await fetch('/api/recipes', { cache: 'no-store' });
  const data = await parseJson<{ recipes: Recipe[] }>(res, 'Failed to load recipes');
  return data.recipes ?? [];
}

export async function fetchRecipeById(recipeId: string): Promise<Recipe | null> {
  const res = await fetch(`/api/recipes/${encodeURIComponent(recipeId)}`, { cache: 'no-store' });
  const data = await parseJson<{ recipe: Recipe | null }>(res, 'Failed to load recipe');
  return data.recipe ?? null;
}

export async function updateRecipe(
  recipeId: string,
  patch: Partial<NewRecipeInput>
): Promise<Recipe> {
  const row: Record<string, unknown> = {};
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.description !== undefined) row.description = patch.description || null;
  if (patch.ingredients !== undefined) row.ingredients = patch.ingredients;
  if (patch.instructions !== undefined) row.instructions = patch.instructions;
  if (patch.prep_complexity !== undefined) row.prep_complexity = patch.prep_complexity;
  if (patch.prep_time_minutes !== undefined) row.prep_time_minutes = patch.prep_time_minutes ?? null;
  if (patch.tags !== undefined) row.tags = patch.tags;
  if (patch.source_url !== undefined) row.source_url = patch.source_url || null;
  if (patch.source_notes !== undefined) row.source_notes = patch.source_notes || null;

  const res = await fetch(`/api/recipes/${encodeURIComponent(recipeId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(row),
  });
  const data = await parseJson<{ recipe: Recipe }>(res, 'Failed to update recipe');
  return data.recipe;
}

export async function deleteRecipe(recipeId: string): Promise<void> {
  const res = await fetch(`/api/recipes/${encodeURIComponent(recipeId)}`, {
    method: 'DELETE',
  });
  await parseJson(res, 'Failed to delete recipe');
}
