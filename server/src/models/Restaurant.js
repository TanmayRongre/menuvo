import mongoose from 'mongoose';

const socialLinkSchema = new mongoose.Schema({
  platform: { type: String, enum: ['instagram', 'facebook', 'youtube', 'whatsapp', 'x', 'website'], required: true },
  url: { type: String, default: '', maxlength: 300 }
}, { _id: false });

const pageSchema = new mongoose.Schema({
  landingEnabled: { type: Boolean, default: false },
  googleReviewUrl: { type: String, default: '', maxlength: 300 },
  socialLinks: { type: [socialLinkSchema], default: [] },
  feedbackEnabled: { type: Boolean, default: false }
}, { _id: false });

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  logoUrl: { type: String, default: '' },
  logoPublicId: { type: String, default: '' },
  brandColor: { type: String, default: '#16a34a' },
  language: { type: String, default: 'en' },
  page: { type: pageSchema, default: () => ({}) },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true }
}, { timestamps: true });

export default mongoose.model('Restaurant', restaurantSchema);