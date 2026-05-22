import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  MealPlan,
  MealPlanDay,
  MealPlanAIResponse,
  MealPlanAIDayOutput,
  MealPlanStatus,
  Recipe,
  DayOfWeek,
} from '@/shared';

const DAY_ORDER: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export interface SavedMealPlan extends MealPlan {
  days: (MealPlanDay & { recipe?: Recipe })[];
}

export async function fetchActiveMealPlan(
  supabase: SupabaseClient
): Promise<SavedMealPlan | null> {
  const { data: plan, error } = await supabase
    .from('meal_plans')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!plan) return null;

  const { data: dayRows, error: daysErr } = await supabase
    .from('meal_plan_days')
    .select('*, recipe:recipes(*)')
    .eq('plan_id', plan.plan_id)
    .order('position', { ascending: true });

  if (daysErr) throw daysErr;

  return { ...plan, days: (dayRows ?? []) as SavedMealPlan['days'] };
}

export async function fetchMostRecentArchivedPlan(
  supabase: SupabaseClient
): Promise<SavedMealPlan | null> {
  const { data: plan, error } = await supabase
    .from('meal_plans')
    .select('*')
    .eq('status', 'archived')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!plan) return null;

  const { data: dayRows, error: daysErr } = await supabase
    .from('meal_plan_days')
    .select('*, recipe:recipes(*)')
    .eq('plan_id', plan.plan_id)
    .order('position', { ascending: true });

  if (daysErr) throw daysErr;

  return { ...plan, days: (dayRows ?? []) as SavedMealPlan['days'] };
}

export async function saveMealPlan(
  supabase: SupabaseClient,
  userId: string,
  weekStartDate: string,
  aiPlan: MealPlanAIResponse
): Promise<SavedMealPlan> {
  // Archive any currently-active plan first
  await supabase
    .from('meal_plans')
    .update({ status: 'archived' })
    .eq('user_id', userId)
    .eq('status', 'active');

  // Create the new plan
  const { data: plan, error: planErr } = await supabase
    .from('meal_plans')
    .insert({
      user_id: userId,
      week_start_date: weekStartDate,
      status: 'active',
    })
    .select()
    .single();

  if (planErr) throw planErr;

  // Map AI output to rows, preserving Monday→Sunday order
  const dayRows = aiPlan.days.map((d, index) => ({
    plan_id: plan.plan_id,
    day_of_week: d.day,
    recipe_id: d.recipe_id,
    custom_meal_name: d.from_library ? null : d.meal_name,
    position: DAY_ORDER.indexOf(d.day) >= 0 ? DAY_ORDER.indexOf(d.day) : index,
    from_library: d.from_library,
    key_inventory_items_used: d.key_inventory_items_used ?? [],
    ai_note: d.note,
  }));

  const { error: daysErr } = await supabase.from('meal_plan_days').insert(dayRows);
  if (daysErr) throw daysErr;

  const loaded = await fetchActiveMealPlan(supabase);
  if (!loaded) throw new Error('Saved plan could not be read back.');
  return loaded;
}

export async function replaceMealPlanDay(
  supabase: SupabaseClient,
  dayId: string,
  suggestion: MealPlanAIDayOutput
): Promise<void> {
  const { error } = await supabase
    .from('meal_plan_days')
    .update({
      recipe_id: suggestion.recipe_id,
      custom_meal_name: suggestion.from_library ? null : suggestion.meal_name,
      from_library: suggestion.from_library,
      key_inventory_items_used: suggestion.key_inventory_items_used ?? [],
      ai_note: suggestion.note,
      cooked_at: null,
    })
    .eq('day_id', dayId);

  if (error) throw error;
}

export async function markDayCooked(
  supabase: SupabaseClient,
  dayId: string,
  recipeId: string | null | undefined,
  cooked: boolean
): Promise<void> {
  const cookedAt = cooked ? new Date().toISOString() : null;

  const { error: dayErr } = await supabase
    .from('meal_plan_days')
    .update({ cooked_at: cookedAt })
    .eq('day_id', dayId);

  if (dayErr) throw dayErr;

  // When marking as cooked, also bump the recipe's usage stats
  if (cooked && recipeId) {
    const { data: recipe, error: fetchErr } = await supabase
      .from('recipes')
      .select('times_used')
      .eq('recipe_id', recipeId)
      .single();

    if (fetchErr) throw fetchErr;

    const { error: updateErr } = await supabase
      .from('recipes')
      .update({
        times_used: (recipe?.times_used ?? 0) + 1,
        last_used_at: cookedAt,
      })
      .eq('recipe_id', recipeId);

    if (updateErr) throw updateErr;
  }
}

export interface RecipeUsage {
  plan_id: string;
  week_start_date: string;
  status: MealPlanStatus;
  day_of_week: DayOfWeek;
  cooked_at: string | null;
}

export async function fetchPlansUsingRecipe(
  supabase: SupabaseClient,
  recipeId: string
): Promise<RecipeUsage[]> {
  const { data, error } = await supabase
    .from('meal_plan_days')
    .select('day_of_week, cooked_at, plan:meal_plans(plan_id, week_start_date, status)')
    .eq('recipe_id', recipeId);

  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<{
    day_of_week: DayOfWeek;
    cooked_at: string | null;
    plan: { plan_id: string; week_start_date: string; status: MealPlanStatus } | null;
  }>;

  return rows
    .filter((r) => r.plan)
    .map((r) => ({
      plan_id: r.plan!.plan_id,
      week_start_date: r.plan!.week_start_date,
      status: r.plan!.status,
      day_of_week: r.day_of_week,
      cooked_at: r.cooked_at,
    }))
    .sort((a, b) => b.week_start_date.localeCompare(a.week_start_date));
}

export async function deleteMealPlan(
  supabase: SupabaseClient,
  planId: string
): Promise<void> {
  const { error } = await supabase.from('meal_plans').delete().eq('plan_id', planId);
  if (error) throw error;
}

export function getNextMonday(today: Date = new Date()): string {
  const d = new Date(today);
  const dayOfWeek = d.getUTCDay(); // 0 = Sunday
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  d.setUTCDate(d.getUTCDate() + daysUntilMonday);
  return d.toISOString().split('T')[0];
}
