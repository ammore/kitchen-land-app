import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

const INVENTORY_SELECT = `
  select
    item_id,
    user_id,
    name,
    quantity,
    unit,
    category,
    perishability_tier,
    to_char(expiration_date, 'YYYY-MM-DD') as expiration_date,
    source,
    added_at,
    used,
    notes
  from public.inventory_items
`;

export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const result = await query(
      `${INVENTORY_SELECT} where user_id = $1 order by added_at desc`,
      [user.id]
    );
    return NextResponse.json({ items: result.rows });
  } catch (err) {
    console.error('GET /api/inventory error:', err);
    return NextResponse.json({ error: 'Failed to load inventory' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const body = await req.json();

    // Bulk insert: { items: [...] }
    if (Array.isArray(body.items)) {
      const inserted = [];
      for (const item of body.items) {
        const res = await query(
          `insert into public.inventory_items
             (user_id, name, quantity, unit, category, perishability_tier, expiration_date, source, notes)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           returning
             item_id, user_id, name, quantity, unit, category, perishability_tier,
             to_char(expiration_date, 'YYYY-MM-DD') as expiration_date,
             source, added_at, used, notes`,
          [
            user.id,
            item.name,
            item.quantity,
            item.unit || null,
            item.category,
            item.perishability_tier,
            item.expiration_date || null,
            item.source ?? 'text',
            item.notes || null,
          ]
        );
        inserted.push(res.rows[0]);
      }
      return NextResponse.json({ items: inserted }, { status: 201 });
    }

    // Single insert
    const res = await query(
      `insert into public.inventory_items
         (user_id, name, quantity, unit, category, perishability_tier, expiration_date, source, notes)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       returning
         item_id, user_id, name, quantity, unit, category, perishability_tier,
         to_char(expiration_date, 'YYYY-MM-DD') as expiration_date,
         source, added_at, used, notes`,
      [
        user.id,
        body.name,
        body.quantity,
        body.unit || null,
        body.category,
        body.perishability_tier,
        body.expiration_date || null,
        body.source ?? 'manual',
        body.notes || null,
      ]
    );
    return NextResponse.json({ item: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('POST /api/inventory error:', err);
    return NextResponse.json({ error: 'Failed to save inventory item' }, { status: 500 });
  }
}
