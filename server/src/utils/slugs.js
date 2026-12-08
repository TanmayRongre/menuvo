import Restaurant from '../models/Restaurant.js';

const RESERVED = new Set(['admin', 'api', 'login', 'signup', 'r']);
export function normalizeSlug(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-+$/g, '');
}

export async function createUniqueSlug(name) {
  const base = normalizeSlug(name);
  if (!base || RESERVED.has(base)) throw Object.assign(new Error('Restaurant name produces a reserved or invalid URL slug.'), { status: 400 });
  for (let attempt = 0; attempt < 8; attempt++) {
    const suffix = attempt === 0 ? '' : `-${attempt}`;
    const candidate = `${base.slice(0, 64 - suffix.length)}${suffix}`;
    if (RESERVED.has(candidate)) continue;
    try {
      if (!await Restaurant.exists({ slug: candidate })) return candidate;
    } catch (error) { throw error; }
  }
  throw Object.assign(new Error('Could not generate an available restaurant URL. Please try again.'), { status: 503 });
}

export { RESERVED };