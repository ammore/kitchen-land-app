import type {
  MealPlan,
  MealPlanDay,
  MealPlanAIResponse,
  MealPlanAIDayOutput,
  MealPlanStatus,
  Recipe,
  DayOfWeek,
} from '@/shared';

export interface SavedMealPlan extends MealPlan {
  days: (MealPlanDay & { recipe?: Recipe })[];
}

export interface RecipeUsage {
  plan_id: string;
  week_start_date: string;
  status: MealPlanStatus;
  day_of_week: DayOfWeek;
  cooked_at: string | null;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: fallbackMsg }));
    throw new Error(body.error || fallbackMsg);
  }
  return res.json();
}

export async function fetchActiveMealPlan(): Promise<SavedMealPlan | null> {
  const res = await fetch('/api/meal-plan?status=active', { cache: 'no-store' });
  const data = await parseJson<{ plan: SavedMealPlan | null }>(res, 'Failed to load meal plan');
  return data.plan ?? null;
}

export async function fetchMostRecentArchivedPlan(): Promise<SavedMealPlan | null> {
  const res = await fetch('/api/meal-plan?status=archived', { cache: 'no-store' });
  const data = await parseJson<{ plan: SavedMealPlan | null }>(res, 'Failed to load archived plan');
  return data.plan ?? null;
}

export async function saveMealPlan(
  weekStartDate: string,
  aiPlan: MealPlanAIResponse
): Promise<SavedMealPlan> {
  const res = await fetch('/api/meal-plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ weekStartDate, aiPlan }),
  });
  const data = await parseJson<{ plan: SavedMealPlan }>(res, 'Failed to save meal plan');
  return data.plan;
}

export async function replaceMealPlanDay(
  dayId: string,
  suggestion: MealPlanAIDayOutput
): Promise<void> {
  const res = await fetch(`/api/meal-plan/days/${encodeURIComponent(dayId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ suggestion }),
  });
  await parseJson(res, 'Failed to update meal plan day');
}

export async function markDayCooked(
  dayId: string,
  recipeId: string | null | undefined,
  cooked: boolean
): Promise<void> {
  const res = await fetch(`/api/meal-plan/days/${encodeURIComponent(dayId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cooked, recipeId: recipeId ?? null }),
  });
  await parseJson(res, 'Failed to update cooked status');
}

export async function fetchPlansUsingRecipe(recipeId: string): Promise<RecipeUsage[]> {
  const res = await fetch(`/api/recipes/${encodeURIComponent(recipeId)}/usages`, {
    cache: 'no-store',
  });
  const data = await parseJson<{ usages: RecipeUsage[] }>(res, 'Failed to load recipe usages');
  return data.usages ?? [];
}

export async function deleteMealPlan(planId: string): Promise<void> {
  const res = await fetch(`/api/meal-plan/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
  });
  await parseJson(res, 'Failed to delete meal plan');
}

export function getNextMonday(today: Date = new Date()): string {
  const d = new Date(today);
  const dayOfWeek = d.getUTCDay(); // 0 = Sunday
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  d.setUTCDate(d.getUTCDate() + daysUntilMonday);
  return d.toISOString().split('T')[0];
}
