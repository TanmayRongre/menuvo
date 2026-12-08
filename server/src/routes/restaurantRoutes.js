import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import LogoUsage from '../models/LogoUsage.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import { createUniqueSlug } from '../utils/slugs.js';
import { deleteImage, isImageStorageConfigured, uploadLogo } from '../services/imageStorage.js';

const router = Router();
router.use(requireAuth);
const createSchema = z.object({ name: z.string().trim().min(1).max(120), brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() }).strict();
const platformHosts = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'fb.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'youtu.be'],
  whatsapp: ['wa.me', 'api.whatsapp.com'],
  x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com']
};

function normalizePageUrl(value, platform) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 300 || /^[a-z][a-z\d+.-]*:/i.test(trimmed) && !/^https:\/\//i.test(trimmed)) throw new Error('URL must use HTTPS and be 300 characters or fewer.');
  const normalized = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed;
  try { parsed = new URL(normalized); } catch { throw new Error('Enter a valid HTTPS URL.'); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !parsed.hostname) throw new Error('Enter a valid HTTPS URL.');
  const host = parsed.hostname.toLowerCase();
  const privateHost = host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || /^(\[.*\]|\d{1,3}(\.\d{1,3}){3})$/.test(host) || host === '::1';
  if (platform === 'google' && !['search.google.com', 'g.page', 'maps.app.goo.gl', 'www.google.com', 'google.com', 'goo.gl'].includes(host)) throw new Error('Use a Google review link from an approved Google domain.');
  if (platform && platform !== 'google' && platform !== 'website' && !platformHosts[platform]?.includes(host)) throw new Error(`Use an approved ${platform} URL.`);
  if (platform === 'website' && privateHost) throw new Error('Website URL cannot point to a private or IP address.');
  if (platform === 'website') {
    const hostParts = host.split('.');
    const privateRanges = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/;
    if (privateHost || privateRanges.test(host) || hostParts.length < 2 || hostParts.some(part => !part)) throw new Error('Website URL cannot point to a private or IP address.');
  }
  return parsed.href;
}

const pageSchema = z.object({
  landingEnabled: z.boolean().optional(),
  googleReviewUrl: z.string().max(300).optional().transform((value, ctx) => {
    try { return value === undefined ? undefined : normalizePageUrl(value, 'google'); }
    catch (error) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: error.message }); return z.NEVER; }
  }),
  socialLinks: z.array(z.object({ platform: z.enum(['instagram', 'facebook', 'youtube', 'whatsapp', 'x', 'website']), url: z.string().max(300) }).strict()).max(6).optional().transform((links, ctx) => links?.map(({ platform, url }, index) => {
    try {
      if (platform === 'whatsapp' && /^\+?[\d\s().-]+$/.test(url.trim())) {
        const digits = url.replace(/\D/g, '');
        if (digits.length < 7 || digits.length > 15) throw new Error('Enter a valid phone number.');
        return { platform, url: `https://wa.me/${digits}` };
      }
      return { platform, url: normalizePageUrl(url, platform) };
    } catch (error) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'url'], message: error.message });
      return { platform, url: '' };
    }
  })).superRefine((links, ctx) => {
    if (links && new Set(links.map(link => link.platform)).size !== links.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only one link per platform is allowed.' });
  }),
  feedbackEnabled: z.boolean().optional()
}).strict();

const LOGO_DAILY_LIMIT = 10;
const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) ? cb(null, true) : cb(new Error('Unsupported image type')))
});

function hasValidImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp = buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return isJpeg || isPng || isWebp;
}

async function reserveLogoQuota(userId) {
  const day = new Date().toISOString().slice(0, 10);
  let usage = await LogoUsage.findOneAndUpdate(
    { userId, day, count: { $lt: LOGO_DAILY_LIMIT } },
    { $inc: { count: 1 } },
    { new: true }
  );
  if (!usage) {
    try {
      usage = await LogoUsage.create({ userId, day, count: 1 });
    } catch (error) {
      if (error.code !== 11000) throw error;
      usage = await LogoUsage.findOneAndUpdate(
        { userId, day, count: { $lt: LOGO_DAILY_LIMIT } },
        { $inc: { count: 1 } },
        { new: true }
      );
    }
  }
  return Boolean(usage);
}

const updateSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), page: pageSchema.optional() }).strict().refine(v => Object.keys(v).length > 0);

router.post('/', validateBody(createSchema), asyncHandler(async (req, res) => {
  if (req.user.restaurantId) return res.status(409).json({ error: 'A restaurant profile already exists for this account.' });
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = await createUniqueSlug(req.body.name);
    try {
      const restaurant = await Restaurant.create({ name: req.body.name, slug, brandColor: req.body.brandColor, ownerId: req.user._id });
      await User.updateOne({ _id: req.user._id, restaurantId: null }, { $set: { restaurantId: restaurant._id } });
      return res.status(201).json({ restaurant });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.slug) continue;
      if (error.code === 11000 && error.keyPattern?.ownerId) return res.status(409).json({ error: 'A restaurant profile already exists for this account.' });
      throw error;
    }
  }
  return res.status(503).json({ error: 'Could not reserve a unique restaurant URL. Please try again.' });
}));

router.get('/me', asyncHandler(async (req, res) => {
  const restaurant = req.user.restaurantId ? await Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id }) : null;
  res.json({ restaurant });
}));
router.patch('/me', validateBody(updateSchema), asyncHandler(async (req, res) => {
  const update = { ...req.body };
  if (update.page) {
    const current = await Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id });
    if (!current) return res.status(404).json({ error: 'Restaurant profile not found.' });
    const mergedPage = { ...current.page.toObject(), ...update.page };
    if (Array.isArray(mergedPage.socialLinks)) {
      mergedPage.socialLinks = mergedPage.socialLinks.filter(link => link.url);
    }
    update.page = mergedPage;
  }
  const restaurant = await Restaurant.findOneAndUpdate({ _id: req.user.restaurantId, ownerId: req.user._id }, { $set: update }, { new: true, runValidators: true });
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  res.json({ restaurant });
}));

router.post('/me/logo', logoUpload.single('logo'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a JPG, PNG, or WebP logo image to upload.' });
  if (!hasValidImageMagicBytes(req.file.buffer)) {
    return res.status(400).json({ error: 'Invalid file type. Upload a real JPG, PNG, or WebP image.' });
  }
  if (!isImageStorageConfigured()) {
    return res.status(503).json({ error: 'Logo upload is not configured' });
  }
  const restaurant = req.user.restaurantId
    ? await Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id })
    : null;
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  if (!await reserveLogoQuota(req.user._id)) {
    return res.status(429).json({ error: 'Daily logo upload limit reached (10 per user). Try again tomorrow.' });
  }
  const previousPublicId = restaurant.logoPublicId;
  const uploaded = await uploadLogo(req.file.buffer, restaurant._id);
  const updated = await Restaurant.findOneAndUpdate(
    { _id: restaurant._id, ownerId: req.user._id },
    { $set: { logoUrl: uploaded.url, logoPublicId: uploaded.publicId } },
    { new: true, runValidators: true }
  );
  if (previousPublicId && previousPublicId !== uploaded.publicId) {
    try { await deleteImage(previousPublicId); }
    catch (deleteError) { console.error('Failed to delete previous logo image:', deleteError); }
  }
  res.json({ restaurant: updated });
}));

router.delete('/me/logo', asyncHandler(async (req, res) => {
  if (!isImageStorageConfigured()) {
    return res.status(503).json({ error: 'Logo upload is not configured' });
  }
  const restaurant = req.user.restaurantId
    ? await Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id })
    : null;
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  const previousPublicId = restaurant.logoPublicId;
  if (previousPublicId) {
    try { await deleteImage(previousPublicId); }
    catch (deleteError) { console.error('Failed to delete logo image:', deleteError); }
  }
  const updated = await Restaurant.findOneAndUpdate(
    { _id: restaurant._id, ownerId: req.user._id },
    { $set: { logoUrl: '', logoPublicId: '' } },
    { new: true, runValidators: true }
  );
  res.json({ restaurant: updated });
}));

export default router;