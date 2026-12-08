export function notFound(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err?.name === 'ZodError') return res.status(400).json({ error: 'Invalid request body', details: err.flatten() });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Uploaded file exceeds the server size limit.' });
  if (err?.code === 'LIMIT_UNEXPECTED_FILE') return res.status(400).json({ error: 'Unexpected file field.' });
  if (err?.message === 'Unsupported image type') return res.status(400).json({ error: 'Invalid file type. Upload a JPG, PNG, or WebP image.' });
  if (err?.message?.startsWith('Menu extraction is not configured')) return res.status(503).json({ error: 'Menu extraction is not configured. Please try again later.' });
  if (process.env.SUPPRESS_TEST_ERROR_LOGS !== '1') console.error(err);
  if (err?.retryAfter) res.set('Retry-After', String(err.retryAfter));
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
}