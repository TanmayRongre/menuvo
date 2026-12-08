import mongoose from 'mongoose';

const logoUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  day: { type: String, required: true },
  count: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true });
logoUsageSchema.index({ userId: 1, day: 1 }, { unique: true });

export default mongoose.model('LogoUsage', logoUsageSchema);
