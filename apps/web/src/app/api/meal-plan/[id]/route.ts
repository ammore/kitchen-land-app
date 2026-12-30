import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    await query(
      `delete from public.meal_plans where plan_id = $1 and user_id = $2`,
      [params.id, user.id]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/meal-plan/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete meal plan' }, { status: 500 });
  }
}
