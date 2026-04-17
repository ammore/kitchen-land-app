import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

const RECIPE_PARSE_SYSTEM_PROMPT = `You extract structured recipe data from whatever the user gives you — photos of cookbook pages, screenshots, PDFs, typed text, HTML from recipe websites. Return a JSON object with this exact shape:

{
  "title": string,
  "description": string | null,   // short summary (1-2 sentences) or null
  "ingredients": [
    { "name": string, "quantity": string, "unit": string | null }
  ],
  "instructions": string,          // full prep steps as readable text, numbered if appropriate
  "prep_complexity": "Easy" | "Medium" | "Involved",
  "prep_time_minutes": number | null,
  "tags": string[]                 // e.g. ["dinner", "vegetarian", "italian"] — infer sensibly, can be empty
}

Rules:
- If something is illegible or missing, guess reasonably and note it in description.
- Quantities stay as they appear ("1/2", "2", "a pinch") — do not convert units.
- "Easy" = < 30 min and few steps. "Medium" = 30-60 min or moderate technique. "Involved" = 60+ min or multi-stage.
- If given an HTML page, ignore ads, comments, nav, related-recipes, and "you might also like" sections. Focus on the recipe itself.
- INSTRUCTIONS FORMATTING: Number each distinct step ("1.", "2.", ...) and separate steps with a blank line (two newlines: "\\n\\n"). Keep each step concise but complete. Do not merge multiple steps into one paragraph.
- Return ONLY the JSON object. No preamble, no markdown fences, no explanation.`;

const MAX_HTML_CHARS = 50000;

function stripHtmlNoise(html: string): string {
  // Remove <script>, <style>, and <noscript> wholesale
  let cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');

  // Collapse whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // Cap length so we stay within token limits
  if (cleaned.length > MAX_HTML_CHARS) {
    cleaned = cleaned.slice(0, MAX_HTML_CHARS);
  }

  return cleaned;
}

async function fetchRecipePage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch URL (${res.status}). Is the link correct?`);
  }

  const html = await res.text();
  return stripHtmlNoise(html);
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    let userContent: Anthropic.Messages.MessageParam['content'];
    let sourceUrl: string | undefined;

    if (contentType.includes('application/json')) {
      const body = await req.json();

      if (body.url) {
        if (typeof body.url !== 'string' || !/^https?:\/\//i.test(body.url)) {
          return NextResponse.json({ error: 'Valid URL required (http/https).' }, { status: 400 });
        }
        sourceUrl = body.url;
        const pageText = await fetchRecipePage(body.url);
        userContent = [
          { type: 'text', text: `Source URL: ${body.url}\n\nHTML content:\n${pageText}` },
        ];
      } else if (body.text) {
        if (typeof body.text !== 'string') {
          return NextResponse.json({ error: 'Text input required' }, { status: 400 });
        }
        userContent = [{ type: 'text', text: body.text }];
      } else {
        return NextResponse.json({ error: 'Provide either "url" or "text".' }, { status: 400 });
      }
    } else {
      // File upload (image or PDF)
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'File required' }, { status: 400 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      const mimeType = file.type || 'application/octet-stream';

      if (mimeType.startsWith('image/')) {
        userContent = [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
              data: base64,
            },
          },
          { type: 'text', text: 'Extract the recipe from this image as JSON per the system prompt.' },
        ];
      } else if (mimeType === 'application/pdf') {
        userContent = [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: base64,
            },
          },
          { type: 'text', text: 'Extract the recipe from this document as JSON per the system prompt.' },
        ];
      } else if (
        mimeType === 'text/html' ||
        mimeType === 'application/xhtml+xml' ||
        file.name.toLowerCase().endsWith('.html') ||
        file.name.toLowerCase().endsWith('.htm')
      ) {
        const html = Buffer.from(arrayBuffer).toString('utf-8');
        const pageText = stripHtmlNoise(html);
        userContent = [
          { type: 'text', text: `HTML content from ${file.name}:\n\n${pageText}` },
        ];
      } else {
        return NextResponse.json(
          { error: `Unsupported file type: ${mimeType}. Use images, PDFs, HTML, or plain text.` },
          { status: 400 }
        );
      }
    }

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: RECIPE_PARSE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
    });

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '{}';
    const cleanText = rawText.replace(/```json|```/g, '').trim();
    const recipe = JSON.parse(cleanText);

    return NextResponse.json({ recipe, source_url: sourceUrl });
  } catch (error) {
    console.error('Recipe parse error:', error);
    const message = error instanceof Error ? error.message : 'Failed to parse recipe.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
