import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  order: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true });
categorySchema.index({ restaurantId: 1, order: 1 });

export default mongoose.model('Category', categorySchema);