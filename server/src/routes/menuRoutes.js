import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import Category from '../models/Category.js';
import Item from '../models/Item.js';
import Restaurant from '../models/Restaurant.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';
import { extractMenu } from '../services/aiExtractor.js';
import {
  getExtractionDailyLimit,
  getExtractionQuota,
  refundExtractionPage,
  reserveExtractionPage
} from '../middleware/extractionLimit.js';

const router = Router();
router.use(requireAuth);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 }, fileFilter: (req, file, cb) => (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) ? cb(null, true) : cb(new Error('Unsupported image type'))) });
const menuSchema = z.object({ categories: z.array(z.object({ _id: z.string().regex(/^[a-f\d]{24}$/i).optional(), name: z.string().trim().min(1).max(100), order: z.number().int().min(0), items: z.array(z.object({ _id: z.string().regex(/^[a-f\d]{24}$/i).optional(), name: z.string().trim().min(1).max(120), description: z.string().max(1000).optional().default(''), price: z.number().finite().min(0), isVeg: z.boolean(), isAvailable: z.boolean().optional().default(true), imageUrl: z.string().url().or(z.literal('')).optional().default(''), order: z.number().int().min(0) }).strict()) }).strict()).min(1).max(100) }).strict();
const availabilitySchema = z.object({ isAvailable: z.boolean() }).strict();

function getRestaurant(req) {
  return req.user.restaurantId ? Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id }) : null;
}
router.get('/extract/quota', asyncHandler(async (req, res) => {
  const quota = await getExtractionQuota(req.user._id);
  res.json(quota);
}));

router.post('/extract', upload.single('image'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a JPG, PNG, or WebP menu photo to upload.' });
  const reserved = await reserveExtractionPage(req.user._id);
  if (!reserved) {
    const limit = getExtractionDailyLimit();
    return res.status(429).json({ error: `Daily menu extraction limit reached (${limit} pages per user). Try again tomorrow.` });
  }
  try {
    const draft = await extractMenu(req.file.buffer, req.file.mimetype);
    res.json({ draft });
  } catch (error) {
    await refundExtractionPage(req.user._id);
    throw error;
  }
}));
router.get('/', asyncHandler(async (req, res) => {
  const restaurant = await getRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Create a restaurant profile before managing a menu.' });
  const [categories, items] = await Promise.all([
    Category.find({ restaurantId: restaurant._id }).sort({ order: 1 }).lean(),
    Item.find({ restaurantId: restaurant._id }).sort({ order: 1 }).lean()
  ]);
  res.json({ categories: categories.map(category => ({ ...category, items: items.filter(item => String(item.categoryId) === String(category._id)) })) });
}));

// Reconcile submitted records by ID. Existing IDs are only mutable when owned by this restaurant.
router.put('/', validateBody(menuSchema), asyncHandler(async (req, res) => {
  const restaurant = await getRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Create a restaurant profile before managing a menu.' });
  const rid = restaurant._id;
  const categoryIds = new Set();
  const submittedItemIds = new Set();
  const retainedItemIds = new Set();
  const allCategoryIds = new Set();
  const categoryRows = [];
  const itemRows = [];
  for (const [ci, category] of req.body.categories.entries()) {
    const categoryId = category._id;
    if (categoryId) {
      if (categoryIds.has(categoryId) || !await Category.exists({ _id: categoryId, restaurantId: rid })) return res.status(400).json({ error: 'A category ID is duplicated or does not belong to your restaurant.' });
      categoryIds.add(categoryId);
    }
    const resolvedCategoryId = categoryId || new Category({ restaurantId: rid })._id;
    allCategoryIds.add(String(resolvedCategoryId));
    categoryRows.push({ _id: resolvedCategoryId, restaurantId: rid, name: category.name, order: category.order ?? ci });
    for (const [ii, item] of category.items.entries()) {
      if (item._id && (submittedItemIds.has(item._id) || !await Item.exists({ _id: item._id, restaurantId: rid }))) return res.status(400).json({ error: 'An item ID is duplicated or does not belong to your restaurant.' });
      if (item._id) submittedItemIds.add(item._id);
      const itemId = item._id || new Item()._id;
      retainedItemIds.add(String(itemId));
      itemRows.push({ ...item, _id: itemId, restaurantId: rid, categoryId: resolvedCategoryId, order: item.order ?? ii });
    }
  }
  const session = await Category.startSession();
  try {
    await session.withTransaction(async () => {
      // Re-check IDs inside the transaction so the complete replacement is atomic.
      for (const id of categoryIds) if (!await Category.exists({ _id: id, restaurantId: rid }).session(session)) throw Object.assign(new Error('A category ID is duplicated or does not belong to your restaurant.'), { status: 400 });
      for (const id of submittedItemIds) if (!await Item.exists({ _id: id, restaurantId: rid }).session(session)) throw Object.assign(new Error('An item ID is duplicated or does not belong to your restaurant.'), { status: 400 });
      for (const row of categoryRows) await Category.updateOne({ _id: row._id, restaurantId: rid }, { $set: row }, { upsert: true, runValidators: true, session });
      for (const row of itemRows) await Item.updateOne({ _id: row._id, restaurantId: rid }, { $set: row }, { upsert: true, runValidators: true, session });
      await Item.deleteMany({ restaurantId: rid, _id: { $nin: [...retainedItemIds] } }, { session });
      // Items listed under a removed category are removed as part of the submitted snapshot.
      await Item.deleteMany({ restaurantId: rid, categoryId: { $nin: [...allCategoryIds] } }, { session });
      await Category.deleteMany({ restaurantId: rid, _id: { $nin: [...allCategoryIds] } }, { session });
    });
  } finally { await session.endSession(); }
  const [categories, items] = await Promise.all([Category.find({ restaurantId: rid }).sort({ order: 1 }).lean(), Item.find({ restaurantId: rid }).sort({ order: 1 }).lean()]);
  res.json({ categories: categories.map(category => ({ ...category, items: items.filter(item => String(item.categoryId) === String(category._id)) })) });
}));

router.patch('/items/:itemId/availability', validateBody(availabilitySchema), asyncHandler(async (req, res) => {
  const restaurant = await getRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  const item = await Item.findOneAndUpdate({ _id: req.params.itemId, restaurantId: restaurant._id }, { $set: { isAvailable: req.body.isAvailable } }, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });
  res.json({ item });
}));
export default router;