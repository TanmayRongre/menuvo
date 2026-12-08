import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 1000 },
  price: { type: Number, required: true, min: 0 },
  isVeg: { type: Boolean, required: true, default: false },
  isAvailable: { type: Boolean, required: true, default: true },
  imageUrl: { type: String, default: '' },
  order: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true });
itemSchema.index({ restaurantId: 1, order: 1 });

export default mongoose.model('Item', itemSchema);