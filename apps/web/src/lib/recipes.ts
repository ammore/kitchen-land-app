import type { SupabaseClient } from '@supabase/supabase-js';
import type { Recipe, RecipeIngredient, PrepComplexity } from '@/shared';

const BUCKET = 'recipe-files';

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

function slugifyFilename(name: string): string {
  const lastDot = name.lastIndexOf('.');
  const ext = lastDot >= 0 ? name.slice(lastDot) : '';
  const base = (lastDot >= 0 ? name.slice(0, lastDot) : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || 'file'}${ext}`;
}

export async function uploadRecipeFile(
  supabase: SupabaseClient,
  userId: string,
  file: File
): Promise<{ path: string; type: string; name: string }> {
  const uniqueName = `${Date.now()}-${slugifyFilename(file.name)}`;
  const path = `${userId}/${uniqueName}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) throw error;

  return { path, type: file.type, name: file.name };
}

export async function getRecipeFileUrl(
  supabase: SupabaseClient,
  path: string,
  expiresInSeconds = 60 * 60
): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}

export async function createRecipe(
  supabase: SupabaseClient,
  userId: string,
  input: NewRecipeInput
): Promise<Recipe> {
  const { data, error } = await supabase
    .from('recipes')
    .insert({
      user_id: userId,
      title: input.title,
      description: input.description || null,
      ingredients: input.ingredients,
      instructions: input.instructions,
      prep_complexity: input.prep_complexity,
      prep_time_minutes: input.prep_time_minutes ?? null,
      tags: input.tags ?? [],
      source_notes: input.source_notes || null,
      source_file_path: input.source_file_path || null,
      source_file_type: input.source_file_type || null,
      source_file_name: input.source_file_name || null,
      source_url: input.source_url || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Recipe;
}

export async function fetchRecipes(supabase: SupabaseClient): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Recipe[];
}

export async function fetchRecipeById(
  supabase: SupabaseClient,
  recipeId: string
): Promise<Recipe | null> {
  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .eq('recipe_id', recipeId)
    .maybeSingle();

  if (error) throw error;
  return (data as Recipe | null) ?? null;
}

export async function updateRecipe(
  supabase: SupabaseClient,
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

  const { data, error } = await supabase
    .from('recipes')
    .update(row)
    .eq('recipe_id', recipeId)
    .select()
    .single();

  if (error) throw error;
  return data as Recipe;
}

export async function deleteRecipe(
  supabase: SupabaseClient,
  recipeId: string,
  sourceFilePath?: string | null
): Promise<void> {
  if (sourceFilePath) {
    await supabase.storage.from(BUCKET).remove([sourceFilePath]);
  }

  const { error } = await supabase.from('recipes').delete().eq('recipe_id', recipeId);
  if (error) throw error;
}
