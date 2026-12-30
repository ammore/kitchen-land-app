import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const res = await query(
      `select
         mp.plan_id,
         to_char(mp.week_start_date, 'YYYY-MM-DD') as week_start_date,
         mp.status,
         mpd.day_of_week,
         mpd.cooked_at
       from public.meal_plan_days mpd
       join public.meal_plans mp on mp.plan_id = mpd.plan_id
       where mpd.recipe_id = $1 and mp.user_id = $2
       order by mp.week_start_date desc`,
      [params.id, user.id]
    );
    return NextResponse.json({ usages: res.rows });
  } catch (err) {
    console.error('GET /api/recipes/[id]/usages error:', err);
    return NextResponse.json({ error: 'Failed to load recipe usages' }, { status: 500 });
  }
}
