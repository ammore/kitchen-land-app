const generateContentMock = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: generateContentMock },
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
  process.env.GEMINI_API_KEY = 'test-key';
  generateContentMock.mockReset();
  generateContentMock.mockResolvedValue({
    text: JSON.stringify(sampleSuggestion),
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

  it('returns the parsed suggestion and passes system instruction to Gemini', async () => {
    const res = await POST(makeRequest(baseInput));
    const body = await res.json();

    expect(body).toEqual(sampleSuggestion);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
    const call = generateContentMock.mock.calls[0][0];
    expect(call.config.responseMimeType).toBe('application/json');
    expect(typeof call.config.systemInstruction).toBe('string');
  });

  it('strips markdown fences before parsing', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: '```json\n' + JSON.stringify(sampleSuggestion) + '\n```',
    });

    const res = await POST(makeRequest(baseInput));
    const body = await res.json();
    expect(body.meal_name).toBe('Pan-seared Salmon');
  });

  it('returns 500 when the AI returns invalid JSON', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: 'not json at all',
    });

    const res = await POST(makeRequest(baseInput));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/couldn't be parsed/);
  });

  it('returns 500 when the response is missing required fields', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({ day: 'Monday' }),
    });

    const res = await POST(makeRequest(baseInput));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/missing required fields/);
  });
});
