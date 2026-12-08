import { Router } from 'express';
import { z } from 'zod';
import Restaurant from '../models/Restaurant.js';
import Category from '../models/Category.js';
import Item from '../models/Item.js';
import { asyncHandler } from '../middleware/validate.js';

const router = Router();
const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);

function sanitizeRestaurantPage(restaurant) {
  const page = restaurant.page || { landingEnabled: false, googleReviewUrl: '', socialLinks: [], feedbackEnabled: false };
  return {
    name: restaurant.name,
    slug: restaurant.slug,
    logoUrl: restaurant.logoUrl || '',
    brandColor: restaurant.brandColor || '#16a34a',
    page: {
      landingEnabled: Boolean(page.landingEnabled),
      googleReviewUrl: page.googleReviewUrl || '',
      socialLinks: (page.socialLinks || []).filter(link => link.url).map(({ platform, url }) => ({ platform, url })),
      feedbackEnabled: Boolean(page.feedbackEnabled)
    }
  };
}

router.get('/restaurants/:slug/page', asyncHandler(async (req, res) => {
  if (!slugSchema.safeParse(req.params.slug).success) return res.status(400).json({ error: 'Invalid restaurant URL.' });
  const restaurant = await Restaurant.findOne({ slug: req.params.slug }).select('name slug logoUrl brandColor language page').lean();
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  const sanitizedRestaurant = sanitizeRestaurantPage(restaurant);
  res.json({ restaurant: sanitizedRestaurant, page: sanitizedRestaurant.page });
}));

router.get('/restaurants/:slug/menu', asyncHandler(async (req, res) => {
  if (!slugSchema.safeParse(req.params.slug).success) return res.status(400).json({ error: 'Invalid restaurant URL.' });
  const restaurant = await Restaurant.findOne({ slug: req.params.slug }).select('name slug logoUrl brandColor language page').lean();
  if (!restaurant) return res.status(404).json({ error: 'Restaurant menu not found.' });
  const [categories, items] = await Promise.all([
    Category.find({ restaurantId: restaurant._id }).select('_id name order').sort({ order: 1 }).lean(),
    Item.find({ restaurantId: restaurant._id }).select('_id categoryId name description price isVeg isAvailable imageUrl order').sort({ order: 1 }).lean()
  ]);
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  const sanitizedRestaurant = sanitizeRestaurantPage(restaurant);
  res.json({ restaurant: sanitizedRestaurant, page: sanitizedRestaurant.page, categories: categories.map(category => ({ ...category, items: items.filter(item => String(item.categoryId) === String(category._id)) })) });
}));
export default router;