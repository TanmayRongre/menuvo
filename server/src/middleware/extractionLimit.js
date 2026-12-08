import ExtractionUsage from '../models/ExtractionUsage.js';

export function getExtractionDailyLimit() {
  const parsed = Number.parseInt(process.env.EXTRACTION_DAILY_LIMIT || '30', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

export function getUtcDayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function reserveExtractionPage(userId) {
  const limit = getExtractionDailyLimit();
  const day = getUtcDayKey();
  let usage = await ExtractionUsage.findOneAndUpdate(
    { userId, day, count: { $lt: limit } },
    { $inc: { count: 1 } },
    { new: true }
  );
  if (!usage) {
    try {
      usage = await ExtractionUsage.create({ userId, day, count: 1 });
    } catch (error) {
      if (error.code !== 11000) throw error;
      usage = await ExtractionUsage.findOneAndUpdate(
        { userId, day, count: { $lt: limit } },
        { $inc: { count: 1 } },
        { new: true }
      );
    }
  }
  return Boolean(usage);
}

export async function refundExtractionPage(userId) {
  const day = getUtcDayKey();
  await ExtractionUsage.findOneAndUpdate(
    { userId, day, count: { $gt: 0 } },
    { $inc: { count: -1 } }
  );
}

export async function getExtractionQuota(userId) {
  const limit = getExtractionDailyLimit();
  const day = getUtcDayKey();
  const usage = await ExtractionUsage.findOne({ userId, day }).select('count').lean();
  const used = usage?.count || 0;
  return { used, limit, remaining: Math.max(0, limit - used) };
}
