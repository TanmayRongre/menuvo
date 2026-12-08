import { Router } from 'express';
import QRCode from 'qrcode';
import Restaurant from '../models/Restaurant.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';

const router = Router();
router.get('/me/qr', requireAuth, asyncHandler(async (req, res) => {
  const restaurant = await Restaurant.findOne({ _id: req.user.restaurantId, ownerId: req.user._id }).select('slug');
  if (!restaurant) return res.status(404).json({ error: 'Restaurant profile not found.' });
  if (!process.env.PUBLIC_BASE_URL) return res.status(500).json({ error: 'PUBLIC_BASE_URL is not configured.' });
  const url = `${process.env.PUBLIC_BASE_URL.replace(/\/$/, '')}/r/${encodeURIComponent(restaurant.slug)}`;
  const png = await QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'H', margin: 2, width: 512 });
  res.set({ 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="${restaurant.slug}-menuvo-qr.png"`, 'Cache-Control': 'private, no-store' });
  res.send(png);
}));
export default router;