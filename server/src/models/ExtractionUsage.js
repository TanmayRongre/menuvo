import mongoose from 'mongoose';

const extractionUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  day: { type: String, required: true },
  count: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true });
extractionUsageSchema.index({ userId: 1, day: 1 }, { unique: true });

export default mongoose.model('ExtractionUsage', extractionUsageSchema);