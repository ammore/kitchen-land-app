import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { itemId: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const { checked } = await req.json();
    await query(
      `update public.shopping_list_items sli
       set checked = $1
       from public.shopping_lists sl
       where sli.list_id = sl.list_id
         and sli.list_item_id = $2
         and sl.user_id = $3`,
      [Boolean(checked), params.itemId, user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/shopping-list/items/[itemId] error:', err);
    return NextResponse.json({ error: 'Failed to update shopping list item' }, { status: 500 });
  }
}
