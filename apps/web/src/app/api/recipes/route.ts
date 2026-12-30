import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const res = await query(
      `select * from public.recipes where user_id = $1 order by created_at desc`,
      [user.id]
    );
    return NextResponse.json({ recipes: res.rows });
  } catch (err) {
    console.error('GET /api/recipes error:', err);
    return NextResponse.json({ error: 'Failed to load recipes' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const input = await req.json();
    const res = await query(
      `insert into public.recipes (
         user_id, title, description, ingredients, instructions,
         prep_complexity, prep_time_minutes, tags, source_notes,
         source_file_path, source_file_type, source_file_name, source_url
       )
       values ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       returning *`,
      [
        user.id,
        input.title,
        input.description || null,
        JSON.stringify(input.ingredients ?? []),
        input.instructions ?? '',
        input.prep_complexity,
        input.prep_time_minutes ?? null,
        input.tags ?? [],
        input.source_notes || null,
        input.source_file_path || null,
        input.source_file_type || null,
        input.source_file_name || null,
        input.source_url || null,
      ]
    );
    return NextResponse.json({ recipe: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('POST /api/recipes error:', err);
    return NextResponse.json({ error: 'Failed to save recipe' }, { status: 500 });
  }
}
