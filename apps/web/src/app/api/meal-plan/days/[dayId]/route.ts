import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireApiUser } from '@/lib/server-auth';
import type { MealPlanAIDayOutput } from '@/shared';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { dayId: string } }
) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const body = await req.json();

    // Verify ownership of the meal plan day
    const owned = await query<{ day_id: string }>(
      `select mpd.day_id
       from public.meal_plan_days mpd
       join public.meal_plans mp on mp.plan_id = mpd.plan_id
       where mpd.day_id = $1 and mp.user_id = $2`,
      [params.dayId, user.id]
    );

    if (owned.rows.length === 0) {
      return NextResponse.json({ error: 'Meal plan day not found' }, { status: 404 });
    }

    // Mode 1: Replace day with swap suggestion
    if (body.suggestion) {
      const suggestion = body.suggestion as MealPlanAIDayOutput;
      await query(
        `update public.meal_plan_days
         set
           recipe_id = $1,
           custom_meal_name = $2,
           from_library = $3,
           key_inventory_items_used = $4,
           ai_note = $5,
           cooked_at = null
         where day_id = $6`,
        [
          suggestion.recipe_id || null,
          suggestion.from_library ? null : suggestion.meal_name,
          suggestion.from_library,
          suggestion.key_inventory_items_used ?? [],
          suggestion.note ?? null,
          params.dayId,
        ]
      );
      return NextResponse.json({ ok: true });
    }

    // Mode 2: Toggle cooked status
    if (typeof body.cooked === 'boolean') {
      const cookedAt = body.cooked ? new Date().toISOString() : null;
      await query(
        `update public.meal_plan_days set cooked_at = $1 where day_id = $2`,
        [cookedAt, params.dayId]
      );

      if (body.cooked && body.recipeId) {
        await query(
          `update public.recipes
           set times_used = coalesce(times_used, 0) + 1, last_used_at = $1
           where recipe_id = $2 and user_id = $3`,
          [cookedAt, body.recipeId, user.id]
        );
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Invalid update payload' }, { status: 400 });
  } catch (err) {
    console.error('PATCH /api/meal-plan/days/[dayId] error:', err);
    return NextResponse.json({ error: 'Failed to update meal plan day' }, { status: 500 });
  }
}
