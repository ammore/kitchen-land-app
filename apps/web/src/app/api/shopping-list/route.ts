import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';
import type { ComputedShoppingList } from '@/lib/shopping-list';

async function loadShoppingList(userId: string, planId: string) {
  const listRes = await query(
    `select * from public.shopping_lists
     where plan_id = $1 and user_id = $2
     order by created_at desc
     limit 1`,
    [planId, userId]
  );

  const list = listRes.rows[0];
  if (!list) return null;

  const itemsRes = await query(
    `select * from public.shopping_list_items
     where list_id = $1
     order by ingredient_name asc`,
    [list.list_id]
  );

  return { ...list, items: itemsRes.rows };
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  const planId = req.nextUrl.searchParams.get('planId');
  if (!planId) {
    return NextResponse.json({ error: 'planId required' }, { status: 400 });
  }

  try {
    const list = await loadShoppingList(user.id, planId);
    return NextResponse.json({ list });
  } catch (err) {
    console.error('GET /api/shopping-list error:', err);
    return NextResponse.json({ error: 'Failed to load shopping list' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  const client = await getPool().connect();
  try {
    const { planId, computed } = (await req.json()) as {
      planId: string;
      computed: ComputedShoppingList;
    };

    // Verify plan ownership
    const planCheck = await client.query(
      `select plan_id from public.meal_plans where plan_id = $1 and user_id = $2`,
      [planId, user.id]
    );
    if (planCheck.rows.length === 0) {
      return NextResponse.json({ error: 'Meal plan not found' }, { status: 404 });
    }

    await client.query('begin');

    const listRes = await client.query<{ list_id: string }>(
      `insert into public.shopping_lists (plan_id, user_id)
       values ($1, $2)
       returning list_id`,
      [planId, user.id]
    );
    const listId = listRes.rows[0].list_id;

    for (const line of computed.needed ?? []) {
      await client.query(
        `insert into public.shopping_list_items (
           list_id, ingredient_name, quantity, unit, meal_plan_day_ids, category, checked
         )
         values ($1, $2, $3, $4, '{}', $5, false)`,
        [listId, line.ingredient, line.quantity || '1', line.unit ?? null, line.category]
      );
    }

    await client.query('commit');

    const loaded = await loadShoppingList(user.id, planId);
    return NextResponse.json({ list: loaded }, { status: 201 });
  } catch (err) {
    await client.query('rollback');
    console.error('POST /api/shopping-list error:', err);
    return NextResponse.json({ error: 'Failed to create shopping list' }, { status: 500 });
  } finally {
    client.release();
  }
}
