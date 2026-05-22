const createMock = jest.fn();

jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: { create: createMock },
    })),
  };
});

jest.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => data,
    }),
  },
}));

import { POST } from '../route';

const sampleAIResponse = {
  days: Array.from({ length: 7 }, (_, i) => ({
    day: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i],
    meal_name: `Meal ${i + 1}`,
    complexity: 'Easy',
    note: 'test',
    key_inventory_items_used: [],
    from_library: false,
    recipe_id: null,
  })),
  inventory_coverage_warning: null,
  shopping_list_gaps: [],
};

function makeRequest(body: unknown) {
  return { json: async () => body } as Parameters<typeof POST>[0];
}

beforeEach(() => {
  createMock.mockReset();
  createMock.mockResolvedValue({
    content: [{ type: 'text', text: JSON.stringify(sampleAIResponse) }],
  });
});

describe('POST /api/meal-plan/generate', () => {
  it('sends the system prompt with cache_control: ephemeral', async () => {
    const req = makeRequest({
      inventory: [],
      recipeLibrary: [],
      weekStartDate: '2026-05-25',
    });

    await POST(req);

    expect(createMock).toHaveBeenCalledTimes(1);
    const call = createMock.mock.calls[0][0];
    expect(Array.isArray(call.system)).toBe(true);
    expect(call.system[0]).toMatchObject({
      type: 'text',
      cache_control: { type: 'ephemeral' },
    });
    expect(typeof call.system[0].text).toBe('string');
    expect(call.system[0].text.length).toBeGreaterThan(0);
  });

  it('uses the shared MEAL_PLAN_MODEL constant', async () => {
    const { MEAL_PLAN_MODEL } = await import('@/shared');

    await POST(
      makeRequest({ inventory: [], recipeLibrary: [], weekStartDate: '2026-05-25' })
    );

    expect(createMock.mock.calls[0][0].model).toBe(MEAL_PLAN_MODEL);
  });
});
