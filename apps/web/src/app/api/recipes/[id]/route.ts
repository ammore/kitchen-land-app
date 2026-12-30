import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';
import { deleteS3Object } from '@/lib/s3';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const res = await query(
      `select * from public.recipes where recipe_id = $1 and user_id = $2`,
      [params.id, user.id]
    );
    return NextResponse.json({ recipe: res.rows[0] ?? null });
  } catch (err) {
    console.error('GET /api/recipes/[id] error:', err);
    return NextResponse.json({ error: 'Failed to load recipe' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const patch = await req.json();
    const sets: string[] = [];
    const values: unknown[] = [];

    const add = (col: string, val: unknown, cast = '') => {
      values.push(val);
      sets.push(`${col} = $${values.length}${cast}`);
    };

    if (patch.title !== undefined) add('title', patch.title);
    if (patch.description !== undefined) add('description', patch.description || null);
    if (patch.ingredients !== undefined) add('ingredients', JSON.stringify(patch.ingredients), '::jsonb');
    if (patch.instructions !== undefined) add('instructions', patch.instructions);
    if (patch.prep_complexity !== undefined) add('prep_complexity', patch.prep_complexity);
    if (patch.prep_time_minutes !== undefined) add('prep_time_minutes', patch.prep_time_minutes ?? null);
    if (patch.tags !== undefined) add('tags', patch.tags);
    if (patch.source_url !== undefined) add('source_url', patch.source_url || null);
    if (patch.source_notes !== undefined) add('source_notes', patch.source_notes || null);

    if (sets.length === 0) {
      const existing = await query(
        `select * from public.recipes where recipe_id = $1 and user_id = $2`,
        [params.id, user.id]
      );
      return NextResponse.json({ recipe: existing.rows[0] ?? null });
    }

    values.push(params.id, user.id);
    const res = await query(
      `update public.recipes
       set ${sets.join(', ')}
       where recipe_id = $${values.length - 1} and user_id = $${values.length}
       returning *`,
      values
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
    }
    return NextResponse.json({ recipe: res.rows[0] });
  } catch (err) {
    console.error('PATCH /api/recipes/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update recipe' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const existing = await query<{ source_file_path: string | null }>(
      `select source_file_path from public.recipes where recipe_id = $1 and user_id = $2`,
      [params.id, user.id]
    );

    const filePath = existing.rows[0]?.source_file_path;
    if (filePath) {
      try {
        await deleteS3Object(filePath);
      } catch (s3Err) {
        console.error('Failed to delete S3 object during recipe delete:', s3Err);
      }
    }

    await query(
      `delete from public.recipes where recipe_id = $1 and user_id = $2`,
      [params.id, user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/recipes/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete recipe' }, { status: 500 });
  }
}
