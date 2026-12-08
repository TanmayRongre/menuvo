import Groq from 'groq-sdk';
import { z } from 'zod';

const extractionSchema = z.object({
  categories: z.array(z.object({
    name: z.string().trim().min(1),
    items: z.array(z.object({
      name: z.string().trim().min(1),
      description: z.string().optional().default(''),
      price: z.number().nonnegative().nullable(),
      isVeg: z.boolean()
    }))
  })).min(1)
});

let customExtractMenu = null;

export function setExtractMenuForTesting(mock) {
  customExtractMenu = mock;
}

export async function extractMenu(imageBuffer, mimeType) {
  if (customExtractMenu) return customExtractMenu(imageBuffer, mimeType);
  if (!process.env.GROQ_API_KEY) throw new Error('Menu extraction is not configured (missing GROQ_API_KEY).');
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const image = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  let completion;
  try {
    completion = await client.chat.completions.create({
      model: process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [
        { type: 'text', text: 'Extract the menu from this image. Return only JSON shaped as {"categories":[{"name":"...","items":[{"name":"...","description":"","price":0,"isVeg":true}]}]}. Use price null when unreadable/absent. Use numeric prices and boolean isVeg. Do not invent details.' },
        { type: 'image_url', image_url: { url: image } }
      ] }]
    });
  } catch (error) {
    if (error?.status === 429) {
      const retryAfterHeader = Number.parseInt(error.headers?.get?.('retry-after') || '', 10);
      const retryAfter = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : 15;
      throw Object.assign(new Error(`AI extraction is temporarily busy. Retrying in ~${retryAfter}s or click Retry.`), { status: 503, retryAfter });
    }
    throw error;
  }
  const raw = completion.choices?.[0]?.message?.content;
  if (!raw) throw new Error('AI extraction returned an empty response.');
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error('AI extraction returned invalid JSON. Please retry with a clearer photo.'); }
  const result = extractionSchema.safeParse(parsed);
  if (!result.success) throw new Error('AI extraction returned invalid menu data. Please retry with a clearer photo.');
  return result.data;
}