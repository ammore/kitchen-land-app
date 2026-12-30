import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

const ALLOWED_FIELDS = [
  'used',
  'name',
  'quantity',
  'unit',
  'category',
  'perishability_tier',
  'expiration_date',
  'notes',
] as const;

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

    for (const field of ALLOWED_FIELDS) {
      if (field in patch) {
        values.push(patch[field] === '' ? null : patch[field]);
        sets.push(`${field} = $${values.length}`);
      }
    }

    if (sets.length === 0) {
      return NextResponse.json({ ok: true });
    }

    values.push(params.id, user.id);
    await query(
      `update public.inventory_items
       set ${sets.join(', ')}
       where item_id = $${values.length - 1} and user_id = $${values.length}`,
      values
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/inventory/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update inventory item' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    await query(
      `delete from public.inventory_items where item_id = $1 and user_id = $2`,
      [params.id, user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/inventory/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete inventory item' }, { status: 500 });
  }
}
