import { Router } from 'express';
import { z } from 'zod';
import Feedback from '../models/Feedback.js';
import Restaurant from '../models/Restaurant.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

const router = Router();
const feedbackBody = z.object({ rating: z.number().int().min(1).max(5).optional(), message: z.string().trim().min(3).max(1000), contact: z.string().trim().max(100).optional().default(''), website: z.string().max(300).optional().default('') }).strict();
const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) });
const feedbackLimiters = new Map();

function checkFeedbackRateLimit(slug, ip) {
  const key = `${slug}:${ip}`;
  const now = Date.now();
  const previous = feedbackLimiters.get(key);
  if (!previous || now - previous.startedAt >= 60 * 60 * 1000) {
    feedbackLimiters.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (previous.count >= 5) return false;
  previous.count += 1;
  return true;
}

router.post('/restaurants/:slug/feedback', validateBody(feedbackBody), asyncHandler(async (req, res) => {
  const restaurant = await Restaurant.findOne({ slug: req.params.slug }).select('_id page.feedbackEnabled');
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  if (!restaurant.page?.feedbackEnabled) return res.status(404).json({ error: 'Feedback is not available.' });
  if (!checkFeedbackRateLimit(req.params.slug, req.ip)) return res.status(429).json({ error: 'Too many feedback submissions. Please try again later.' });
  if (req.body.website) return res.status(202).json({ accepted: true });
  const { rating, message, contact } = req.body;
  await Feedback.create({ restaurantId: restaurant._id, rating, message, contact });
  res.status(201).json({ accepted: true });
}));

router.use(requireAuth);
async function ownerRestaurant(req) {
  return req.user.restaurantId ? Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id }).select('_id') : null;
}
router.get('/', asyncHandler(async (req, res) => {
  const query = pageQuery.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: 'Invalid pagination.' });
  const restaurant = await ownerRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  const { page, limit } = query.data;
  const [feedback, total, unreadCount] = await Promise.all([
    Feedback.find({ restaurantId: restaurant._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Feedback.countDocuments({ restaurantId: restaurant._id }),
    Feedback.countDocuments({ restaurantId: restaurant._id, isRead: false })
  ]);
  res.json({ feedback, unreadCount, page, pages: Math.ceil(total / limit), total });
}));
router.patch('/:id/read', asyncHandler(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'Feedback not found.' });
  const restaurant = await ownerRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  const item = await Feedback.findOneAndUpdate({ _id: req.params.id, restaurantId: restaurant._id }, { $set: { isRead: true } }, { new: true });
  if (!item) return res.status(404).json({ error: 'Feedback not found.' });
  res.json({ feedback: item });
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'Feedback not found.' });
  const restaurant = await ownerRestaurant(req);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  const item = await Feedback.findOneAndDelete({ _id: req.params.id, restaurantId: restaurant._id });
  if (!item) return res.status(404).json({ error: 'Feedback not found.' });
  res.json({ deleted: true });
}));
export default router;
