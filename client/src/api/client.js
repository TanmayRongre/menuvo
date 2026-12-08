export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function getMessage(data, fallback) {
  const message = data?.error;
  if (typeof message === 'string') return message;
  if (typeof message?.message === 'string') return message.message;
  if (typeof data?.message === 'string') return data.message;
  return fallback;
}

export async function api(path, options = {}) {
  if (!path.startsWith('/api/')) throw new TypeError('API paths must start with /api/.');
  const { headers: suppliedHeaders, body, ...rest } = options;
  const headers = new Headers(suppliedHeaders);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body != null && !isFormData && typeof body !== 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response;
  try {
    response = await fetch(path, {
      ...rest,
      method: rest.method || (body == null ? 'GET' : 'POST'),
      headers,
      body: body == null || isFormData || typeof body === 'string' ? body : JSON.stringify(body),
      credentials: 'include'
    });
  } catch {
    throw new ApiError('Could not reach Menuvo. Check your connection and try again.', 0);
  }
  if (response.status === 401) {
    throw new ApiError('Please sign in to continue.', 401);
  }
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    throw new ApiError(getMessage(data, `Request failed (${response.status}). Please try again.`), response.status, data);
  }
  return data;
}

