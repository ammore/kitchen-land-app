import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const INVENTORY_PARSE_SYSTEM_PROMPT = `You are a kitchen inventory parser. The user will give you raw text (from a voice transcription, a CSA email, or a typed list) describing food items they have in their kitchen. 

Extract each item and return a JSON array. Each item should have:
- name: string (e.g. "Salmon fillet")
- quantity: string (e.g. "2", "1 bunch", "half a bag")
- unit: string or null (e.g. "lbs", "oz", "cups", or null if not applicable)
- category: one of "Produce" | "Protein" | "Dairy" | "Pantry" | "Frozen" | "Other"
- perishability_tier: one of "use_this_week" | "use_within_two_weeks" | "pantry_staple"
- expiration_date: string in YYYY-MM-DD format if mentioned, otherwise null

Rules:
- Fresh produce and fish = use_this_week
- Meat, dairy = use_within_two_weeks (unless specified otherwise)
- Canned, dried, frozen = pantry_staple
- Use common sense for anything ambiguous
- Return ONLY a valid JSON array. No preamble, no markdown, no explanation.`;

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();

    if (!text || typeof text !== 'string') {
      return NextResponse.json({ error: 'Text input required' }, { status: 400 });
    }

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: INVENTORY_PARSE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: text }],
    });

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '[]';
    const cleanText = rawText.replace(/```json|```/g, '').trim();
    const items = JSON.parse(cleanText);

    return NextResponse.json({ items });
  } catch (error) {
    console.error('Inventory parse error:', error);
    return NextResponse.json(
      { error: 'Failed to parse inventory. Please try again.' },
      { status: 500 }
    );
  }
}
