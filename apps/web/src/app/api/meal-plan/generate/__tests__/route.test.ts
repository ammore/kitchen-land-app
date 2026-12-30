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
  process.env.GEMINI_API_KEY = 'test-key';
  generateContentMock.mockReset();
  generateContentMock.mockResolvedValue({
    text: JSON.stringify(sampleAIResponse),
  });
});

describe('POST /api/meal-plan/generate', () => {
  it('sends the system instruction and requests JSON output from Gemini', async () => {
    const req = makeRequest({
      inventory: [],
      recipeLibrary: [],
      weekStartDate: '2026-05-25',
    });

    await POST(req);

    expect(generateContentMock).toHaveBeenCalledTimes(1);
    const call = generateContentMock.mock.calls[0][0];
    expect(call.config.responseMimeType).toBe('application/json');
    expect(typeof call.config.systemInstruction).toBe('string');
    expect(call.config.systemInstruction.length).toBeGreaterThan(0);
  });

  it('uses the shared MEAL_PLAN_MODEL constant by default', async () => {
    delete process.env.GEMINI_MODEL;
    const { MEAL_PLAN_MODEL } = await import('@/shared');

    await POST(
      makeRequest({ inventory: [], recipeLibrary: [], weekStartDate: '2026-05-25' })
    );

    expect(generateContentMock.mock.calls[0][0].model).toBe(MEAL_PLAN_MODEL);
  });
});
