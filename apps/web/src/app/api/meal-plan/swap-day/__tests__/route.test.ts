const createMock = jest.fn();

jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    messages: { create: createMock },
  })),
}));

jest.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => data,
    }),
  },
}));

import { POST } from '../route';

const sampleSuggestion = {
  day: 'Monday',
  meal_name: 'Pan-seared Salmon',
  recipe_id: null,
  from_library: false,
  key_inventory_items_used: ['salmon'],
  complexity: 'Easy',
  note: 'Uses up the salmon before it expires.',
};

function makeRequest(body: unknown) {
  return { json: async () => body } as Parameters<typeof POST>[0];
}

beforeEach(() => {
  createMock.mockReset();
  createMock.mockResolvedValue({
    content: [{ type: 'text', text: JSON.stringify(sampleSuggestion) }],
  });
});

describe('POST /api/meal-plan/swap-day', () => {
  const baseInput = {
    inventory: [],
    recipeLibrary: [],
    weekStartDate: '2026-05-25',
    currentPlanDays: [
      { day: 'Monday', meal_name: 'Soup', from_library: false, recipe_id: null },
    ],
    targetDay: 'Monday',
  };

  it('returns the parsed suggestion and uses cached system prompt', async () => {
    const res = await POST(makeRequest(baseInput));
    const body = await res.json();

    expect(body).toEqual(sampleSuggestion);
    expect(createMock).toHaveBeenCalledTimes(1);
    const call = createMock.mock.calls[0][0];
    expect(call.system[0]).toMatchObject({
      type: 'text',
      cache_control: { type: 'ephemeral' },
    });
  });

  it('strips markdown fences before parsing', async () => {
    createMock.mockResolvedValueOnce({
      content: [
        { type: 'text', text: '```json\n' + JSON.stringify(sampleSuggestion) + '\n```' },
      ],
    });

    const res = await POST(makeRequest(baseInput));
    const body = await res.json();
    expect(body.meal_name).toBe('Pan-seared Salmon');
  });

  it('returns 500 when the AI returns invalid JSON', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: 'not json at all' }],
    });

    const res = await POST(makeRequest(baseInput));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/couldn't be parsed/);
  });

  it('returns 500 when the response is missing required fields', async () => {
    createMock.mockResolvedValueOnce({
      content: [{ type: 'text', text: JSON.stringify({ day: 'Monday' }) }],
    });

    const res = await POST(makeRequest(baseInput));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/missing required fields/);
  });
});
