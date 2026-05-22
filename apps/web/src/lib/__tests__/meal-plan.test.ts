import {
  fetchActiveMealPlan,
  fetchMostRecentArchivedPlan,
  fetchPlansUsingRecipe,
  saveMealPlan,
  deleteMealPlan,
  getNextMonday,
  replaceMealPlanDay,
} from '../meal-plan';

function makeMock(responses: Record<string, any>) {
  const chain: any = {
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
    single: jest.fn().mockResolvedValue({ data: {}, error: null }),
    ...responses,
  };
  const from = jest.fn().mockReturnValue(chain);
  return { from, chain };
}

describe('getNextMonday', () => {
  it('returns next Monday from a Sunday', () => {
    const sunday = new Date('2026-04-12'); // Sunday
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
    const { from } = makeMock({
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
    });

    const result = await fetchActiveMealPlan({ from } as any);
    expect(result).toBeNull();
  });

  it('returns plan with joined day rows when found', async () => {
    const plan = { plan_id: 'p1', status: 'active', week_start_date: '2026-04-20' };
    const days = [
      { day_id: 'd1', plan_id: 'p1', day_of_week: 'Monday', position: 0, from_library: true },
    ];

    // First from() call returns plan; second returns days
    const planChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: plan, error: null }),
    };
    const daysChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({ data: days, error: null }),
    };
    const from = jest
      .fn()
      .mockImplementationOnce(() => planChain)
      .mockImplementationOnce(() => daysChain);

    const result = await fetchActiveMealPlan({ from } as any);

    expect(result?.plan_id).toBe('p1');
    expect(result?.days).toHaveLength(1);
    expect(daysChain.eq).toHaveBeenCalledWith('plan_id', 'p1');
  });
});

describe('fetchMostRecentArchivedPlan', () => {
  it('returns null when no archived plan exists', async () => {
    const { from } = makeMock({
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
    });

    const result = await fetchMostRecentArchivedPlan({ from } as any);
    expect(result).toBeNull();
  });

  it('queries meal_plans filtered by status=archived and most-recent first', async () => {
    const plan = { plan_id: 'p-old', status: 'archived', week_start_date: '2026-04-13' };
    const planChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: plan, error: null }),
    };
    const daysChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({ data: [], error: null }),
    };
    const from = jest
      .fn()
      .mockImplementationOnce(() => planChain)
      .mockImplementationOnce(() => daysChain);

    const result = await fetchMostRecentArchivedPlan({ from } as any);

    expect(planChain.eq).toHaveBeenCalledWith('status', 'archived');
    expect(planChain.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(planChain.limit).toHaveBeenCalledWith(1);
    expect(result?.plan_id).toBe('p-old');
  });
});

describe('fetchPlansUsingRecipe', () => {
  it('returns plan usages sorted by most recent week first', async () => {
    const rows = [
      {
        day_of_week: 'Wednesday',
        cooked_at: null,
        plan: { plan_id: 'p-old', week_start_date: '2026-04-13', status: 'archived' },
      },
      {
        day_of_week: 'Monday',
        cooked_at: '2026-04-21T19:00:00Z',
        plan: { plan_id: 'p-new', week_start_date: '2026-04-20', status: 'active' },
      },
    ];

    const chain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: rows, error: null }),
    };
    const from = jest.fn().mockReturnValue(chain);

    const result = await fetchPlansUsingRecipe({ from } as any, 'recipe-1');

    expect(from).toHaveBeenCalledWith('meal_plan_days');
    expect(chain.eq).toHaveBeenCalledWith('recipe_id', 'recipe-1');
    expect(result).toHaveLength(2);
    expect(result[0].plan_id).toBe('p-new');
    expect(result[0].status).toBe('active');
    expect(result[0].cooked_at).toBe('2026-04-21T19:00:00Z');
    expect(result[1].plan_id).toBe('p-old');
  });

  it('filters out day rows with no joined plan', async () => {
    const rows = [
      { day_of_week: 'Monday', cooked_at: null, plan: null },
      {
        day_of_week: 'Tuesday',
        cooked_at: null,
        plan: { plan_id: 'p1', week_start_date: '2026-04-20', status: 'active' },
      },
    ];

    const chain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: rows, error: null }),
    };
    const from = jest.fn().mockReturnValue(chain);

    const result = await fetchPlansUsingRecipe({ from } as any, 'recipe-1');

    expect(result).toHaveLength(1);
    expect(result[0].plan_id).toBe('p1');
  });

  it('returns empty array when no usages found', async () => {
    const chain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: [], error: null }),
    };
    const from = jest.fn().mockReturnValue(chain);

    const result = await fetchPlansUsingRecipe({ from } as any, 'recipe-1');
    expect(result).toEqual([]);
  });
});

describe('saveMealPlan', () => {
  it('archives existing active plan, inserts new plan and days', async () => {
    const newPlan = { plan_id: 'new-plan', user_id: 'u1', status: 'active' };

    // Mock sequence: archive update, insert plan, insert days, fetch plan, fetch days
    const archiveChain: any = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockImplementation(function chain(this: any) {
        return this;
      }),
    };
    // After both .eq calls on archive, resolve
    archiveChain.eq.mockReturnValueOnce(archiveChain).mockResolvedValueOnce({ error: null });

    const insertPlanChain: any = {
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: newPlan, error: null }),
    };
    const insertDaysChain: any = {
      insert: jest.fn().mockResolvedValue({ error: null }),
    };
    const fetchPlanChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: newPlan, error: null }),
    };
    const fetchDaysChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockResolvedValue({ data: [], error: null }),
    };

    const from = jest
      .fn()
      .mockImplementationOnce(() => archiveChain)
      .mockImplementationOnce(() => insertPlanChain)
      .mockImplementationOnce(() => insertDaysChain)
      .mockImplementationOnce(() => fetchPlanChain)
      .mockImplementationOnce(() => fetchDaysChain);

    const aiPlan: any = {
      week_start_date: '2026-04-20',
      inventory_coverage_warning: null,
      days: [
        {
          day: 'Monday',
          meal_name: 'Kale Caesar',
          recipe_id: 'r1',
          from_library: true,
          key_inventory_items_used: ['kale'],
          complexity: 'Easy',
          note: 'Use the kale first.',
        },
      ],
      shopping_list_gaps: [],
    };

    const result = await saveMealPlan({ from } as any, 'u1', '2026-04-20', aiPlan);

    expect(result).toBeTruthy();
    expect(archiveChain.update).toHaveBeenCalledWith({ status: 'archived' });
    expect(insertPlanChain.insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'u1', week_start_date: '2026-04-20', status: 'active' })
    );
    const dayRows = insertDaysChain.insert.mock.calls[0][0];
    expect(dayRows[0].day_of_week).toBe('Monday');
    expect(dayRows[0].recipe_id).toBe('r1');
    expect(dayRows[0].ai_note).toBe('Use the kale first.');
  });
});

describe('markDayCooked', () => {
  it('updates cooked_at on the day and bumps recipe usage when marking cooked', async () => {
    const { markDayCooked } = await import('../meal-plan');

    const dayChain: any = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ error: null }),
    };
    const fetchRecipeChain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: { times_used: 2 }, error: null }),
    };
    const updateRecipeChain: any = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ error: null }),
    };

    const from = jest
      .fn()
      .mockImplementationOnce(() => dayChain)
      .mockImplementationOnce(() => fetchRecipeChain)
      .mockImplementationOnce(() => updateRecipeChain);

    await markDayCooked({ from } as any, 'd1', 'r1', true);

    expect(dayChain.update).toHaveBeenCalledWith(
      expect.objectContaining({ cooked_at: expect.any(String) })
    );
    expect(updateRecipeChain.update).toHaveBeenCalledWith(
      expect.objectContaining({ times_used: 3 })
    );
  });

  it('only clears cooked_at when marking uncooked (no recipe bump)', async () => {
    const { markDayCooked } = await import('../meal-plan');

    const dayChain: any = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ error: null }),
    };

    const from = jest.fn().mockReturnValueOnce(dayChain);

    await markDayCooked({ from } as any, 'd1', 'r1', false);

    expect(dayChain.update).toHaveBeenCalledWith({ cooked_at: null });
    expect(from).toHaveBeenCalledTimes(1); // no recipe update
  });
});

describe('replaceMealPlanDay', () => {
  it('writes recipe_id and clears custom_meal_name when suggestion is from library', async () => {
    const { from, chain } = makeMock({
      eq: jest.fn().mockResolvedValue({ error: null }),
    });

    await replaceMealPlanDay({ from } as any, 'day-1', {
      day: 'Monday',
      meal_name: 'Kale Caesar',
      recipe_id: 'r1',
      from_library: true,
      key_inventory_items_used: ['kale'],
      complexity: 'Easy',
      note: 'Uses the kale.',
    });

    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        recipe_id: 'r1',
        custom_meal_name: null,
        from_library: true,
        key_inventory_items_used: ['kale'],
        ai_note: 'Uses the kale.',
        cooked_at: null,
      })
    );
    expect(chain.eq).toHaveBeenCalledWith('day_id', 'day-1');
  });

  it('writes custom_meal_name when suggestion is not from library', async () => {
    const { from, chain } = makeMock({
      eq: jest.fn().mockResolvedValue({ error: null }),
    });

    await replaceMealPlanDay({ from } as any, 'day-2', {
      day: 'Tuesday',
      meal_name: 'Leftovers remix',
      recipe_id: null,
      from_library: false,
      key_inventory_items_used: [],
      complexity: 'Easy',
      note: 'Clearing the fridge.',
    });

    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        recipe_id: null,
        custom_meal_name: 'Leftovers remix',
        from_library: false,
      })
    );
  });

  it('clears cooked_at so a previously-cooked day can be re-cooked after swap', async () => {
    const { from, chain } = makeMock({
      eq: jest.fn().mockResolvedValue({ error: null }),
    });

    await replaceMealPlanDay({ from } as any, 'day-3', {
      day: 'Wednesday',
      meal_name: 'Stew',
      recipe_id: null,
      from_library: false,
      key_inventory_items_used: [],
      complexity: 'Medium',
      note: '',
    });

    expect(chain.update.mock.calls[0][0].cooked_at).toBeNull();
  });
});

describe('deleteMealPlan', () => {
  it('deletes by plan_id', async () => {
    const { from, chain } = makeMock({
      eq: jest.fn().mockResolvedValue({ error: null }),
    });

    await deleteMealPlan({ from } as any, 'p1');

    expect(chain.delete).toHaveBeenCalled();
    expect(chain.eq).toHaveBeenCalledWith('plan_id', 'p1');
  });
});
