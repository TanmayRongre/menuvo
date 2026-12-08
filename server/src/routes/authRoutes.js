import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

const router = Router();
const signupSchema = z.object({ name: z.string().trim().min(1).max(100), email: z.string().trim().email().max(254), password: z.string().min(8).max(128) }).strict();
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) }).strict();
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
function setSession(res, user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: '7d' });
  res.cookie('token', token, cookieOptions());
}

router.post('/signup', validateBody(signupSchema), asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  if (await User.exists({ email })) return res.status(409).json({ error: 'An account with this email already exists.' });
  const passwordHash = await bcrypt.hash(req.body.password, 12);
  let user;
  try { user = await User.create({ name: req.body.name, email, passwordHash }); }
  catch (error) { if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' }); throw error; }
  setSession(res, user);
  res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, restaurantId: user.restaurantId } });
}));

router.post('/login', validateBody(loginSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash name email restaurantId');
  if (!user || !await bcrypt.compare(req.body.password, user.passwordHash)) return res.status(401).json({ error: 'Email or password is incorrect.' });
  setSession(res, user);
  res.json({ user: { id: user.id, name: user.name, email: user.email, restaurantId: user.restaurantId } });
}));

router.post('/logout', (req, res) => { res.clearCookie('token', { ...cookieOptions(), maxAge: undefined }); res.json({ message: 'Signed out' }); });
router.get('/me', requireAuth, (req, res) => res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email, restaurantId: req.user.restaurantId } }));
export default router;