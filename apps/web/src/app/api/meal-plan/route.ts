import { NextRequest, NextResponse } from 'next/server';
import { getPool, query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';
import type { DayOfWeek, MealPlanAIResponse } from '@/shared';

const DAY_ORDER: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

async function loadPlanWithDays(userId: string, status: 'active' | 'archived') {
  const planRes = await query(
    `select
       plan_id,
       user_id,
       to_char(week_start_date, 'YYYY-MM-DD') as week_start_date,
       created_at,
       status
     from public.meal_plans
     where user_id = $1 and status = $2
     order by created_at desc
     limit 1`,
    [userId, status]
  );

  const plan = planRes.rows[0];
  if (!plan) return null;

  const daysRes = await query(
    `select
       d.*,
       case when r.recipe_id is not null then to_jsonb(r.*) else null end as recipe
     from public.meal_plan_days d
     left join public.recipes r on r.recipe_id = d.recipe_id
     where d.plan_id = $1
     order by d.position asc`,
    [plan.plan_id]
  );

  return { ...plan, days: daysRes.rows };
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  const statusParam = req.nextUrl.searchParams.get('status') === 'archived' ? 'archived' : 'active';

  try {
    const plan = await loadPlanWithDays(user.id, statusParam);
    return NextResponse.json({ plan });
  } catch (err) {
    console.error('GET /api/meal-plan error:', err);
    return NextResponse.json({ error: 'Failed to load meal plan' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  const client = await getPool().connect();
  try {
    const { weekStartDate, aiPlan } = (await req.json()) as {
      weekStartDate: string;
      aiPlan: MealPlanAIResponse;
    };

    await client.query('begin');

    await client.query(
      `update public.meal_plans set status = 'archived' where user_id = $1 and status = 'active'`,
      [user.id]
    );

    const planRes = await client.query<{ plan_id: string }>(
      `insert into public.meal_plans (user_id, week_start_date, status)
       values ($1, $2, 'active')
       returning plan_id`,
      [user.id, weekStartDate]
    );
    const planId = planRes.rows[0].plan_id;

    for (let index = 0; index < aiPlan.days.length; index++) {
      const d = aiPlan.days[index];
      const pos = DAY_ORDER.indexOf(d.day) >= 0 ? DAY_ORDER.indexOf(d.day) : index;
      await client.query(
        `insert into public.meal_plan_days (
           plan_id, day_of_week, recipe_id, custom_meal_name,
           position, from_library, key_inventory_items_used, ai_note
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          planId,
          d.day,
          d.recipe_id || null,
          d.from_library ? null : d.meal_name,
          pos,
          d.from_library,
          d.key_inventory_items_used ?? [],
          d.note ?? null,
        ]
      );
    }

    await client.query('commit');

    const loaded = await loadPlanWithDays(user.id, 'active');
    return NextResponse.json({ plan: loaded }, { status: 201 });
  } catch (err) {
    await client.query('rollback');
    console.error('POST /api/meal-plan error:', err);
    return NextResponse.json({ error: 'Failed to save meal plan' }, { status: 500 });
  } finally {
    client.release();
  }
}
