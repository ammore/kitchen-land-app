import {
  fetchActiveMealPlan,
  fetchMostRecentArchivedPlan,
  fetchPlansUsingRecipe,
  saveMealPlan,
  deleteMealPlan,
  getNextMonday,
  replaceMealPlanDay,
  markDayCooked,
} from '../meal-plan';

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

beforeEach(() => {
  mockFetch.mockReset();
});

describe('getNextMonday', () => {
  it('returns next Monday from a Sunday', () => {
    const sunday = new Date('2026-04-12');
    expect(getNextMonday(sunday)).toBe('2026-04-13');
  });

  it('returns next Monday from a Monday', () => {
    const monday = new Date('2026-04-13');
    expect(getNextMonday(monday)).toBe('2026-04-20');
  });

  it('returns next Monday from a Wednesday', () => {
    const wednesday = new Date('2026-04-15');
    expect(getNextMonday(wednesday)).toBe('2026-04-20');
  });
});

describe('fetchActiveMealPlan', () => {
  it('returns null when no active plan exists', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ plan: null }));
    expect(await fetchActiveMealPlan()).toBeNull();
    expect(mockFetch).toHaveBeenCalledWith('/api/meal-plan?status=active', { cache: 'no-store' });
  });

  it('returns plan with joined day rows when found', async () => {
    const plan = { plan_id: 'p1', status: 'active', week_start_date: '2026-04-20', days: [{ day_id: 'd1' }] };
    mockFetch.mockResolvedValueOnce(jsonResponse({ plan }));
    const result = await fetchActiveMealPlan();
    expect(result?.plan_id).toBe('p1');
    expect(result?.days).toHaveLength(1);
  });
});

describe('fetchMostRecentArchivedPlan', () => {
  it('queries status=archived', async () => {
    const plan = { plan_id: 'p-old', status: 'archived', week_start_date: '2026-04-13', days: [] };
    mockFetch.mockResolvedValueOnce(jsonResponse({ plan }));
    const result = await fetchMostRecentArchivedPlan();
    expect(mockFetch).toHaveBeenCalledWith('/api/meal-plan?status=archived', { cache: 'no-store' });
    expect(result?.plan_id).toBe('p-old');
  });
});

describe('fetchPlansUsingRecipe', () => {
  it('fetches usages for a recipe', async () => {
    const usages = [{ plan_id: 'p1', week_start_date: '2026-04-20', status: 'active', day_of_week: 'Monday', cooked_at: null }];
    mockFetch.mockResolvedValueOnce(jsonResponse({ usages }));
    const result = await fetchPlansUsingRecipe('recipe-1');
    expect(mockFetch).toHaveBeenCalledWith('/api/recipes/recipe-1/usages', { cache: 'no-store' });
    expect(result).toEqual(usages);
  });
});

describe('saveMealPlan', () => {
  it('POSTs weekStartDate and aiPlan to /api/meal-plan', async () => {
    const saved = { plan_id: 'new-plan', status: 'active', days: [] };
    mockFetch.mockResolvedValueOnce(jsonResponse({ plan: saved }, true, 201));

    const aiPlan: any = {
      week_start_date: '2026-04-20',
      inventory_coverage_warning: null,
      days: [],
      shopping_list_gaps: [],
    };

    const result = await saveMealPlan('2026-04-20', aiPlan);
    expect(result).toEqual(saved);
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/meal-plan',
      expect.objectContaining({ method: 'POST' })
    );
  });
});

describe('markDayCooked', () => {
  it('PATCHes day with cooked flag and recipeId', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await markDayCooked('d1', 'r1', true);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/meal-plan/days/d1');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ cooked: true, recipeId: 'r1' });
  });
});

describe('replaceMealPlanDay', () => {
  it('PATCHes day with swap suggestion', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));
    const suggestion: any = {
      day: 'Monday',
      meal_name: 'Kale Caesar',
      recipe_id: 'r1',
      from_library: true,
      key_inventory_items_used: ['kale'],
      complexity: 'Easy',
      note: 'Uses the kale.',
    };
    await replaceMealPlanDay('day-1', suggestion);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/meal-plan/days/day-1');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ suggestion });
  });
});

describe('deleteMealPlan', () => {
  it('DELETEs by plan_id', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await deleteMealPlan('p1');
    expect(mockFetch).toHaveBeenCalledWith('/api/meal-plan/p1', { method: 'DELETE' });
  });
});
