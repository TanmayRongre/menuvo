import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  rating: { type: Number, min: 1, max: 5, default: undefined },
  message: { type: String, required: true, trim: true, minlength: 3, maxlength: 1000 },
  contact: { type: String, trim: true, maxlength: 100, default: '' },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});
feedbackSchema.index({ restaurantId: 1, createdAt: -1 });

export default mongoose.model('Feedback', feedbackSchema);
