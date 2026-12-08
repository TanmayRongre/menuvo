# Menuvo API

Backend-only MVP scaffold: Express, MongoDB/Mongoose, cookie JWT authentication, Groq Vision extraction, and QR PNG generation.

## Setup

1. Install Node.js 20 or newer and MongoDB Atlas (free M0).
2. From this directory run `npm install`.
3. Copy `.env.example` to `.env`; fill in `MONGODB_URI`, a long random `JWT_SECRET`, `GROQ_API_KEY`, `CLOUDINARY_CLOUD_NAME`/`CLOUDINARY_API_KEY`/`CLOUDINARY_API_SECRET` (for logo upload), and the frontend origin/base URL. `GROQ_VISION_MODEL` selects the Groq vision model (defaults to `meta-llama/llama-4-scout-17b-16e-instruct`), and `EXTRACTION_DAILY_LIMIT` sets the daily extracted page limit per user (defaults to `30`). `PUBLIC_BASE_URL` must be the public frontend origin (for local development, `http://localhost:5173`).
4. Run `npm run dev`. The API listens on port 5000 by default; `GET /api/health` is a liveness check.

`FRONTEND_ORIGIN` is a single exact origin, not a comma-separated list. Production cookies use `SameSite=None; Secure`; localhost development uses `SameSite=Lax`. Deploy the API behind HTTPS and configure its proxy trust setting appropriately.

## Deployment

Deploy the frontend and API behind the same public origin, and configure the frontend host's `/api` rewrite/proxy to forward requests to the API service. This keeps browser requests and authentication cookies first-party; preserve cookies and set the API's `FRONTEND_ORIGIN` to the frontend origin. Use HTTPS in production.

## Main endpoints

- `POST /api/auth/signup` `{ name, email, password }`; `POST /api/auth/login` `{ email, password }`; `POST /api/auth/logout`; `GET /api/auth/me`
- `POST /api/restaurants` `{ name, brandColor? }`; `GET /api/restaurants/me`; `PATCH /api/restaurants/me` (name, brandColor, and `page` hub settings; slug is immutable and `logoUrl`/`logoPublicId` are server-managed)
- `POST /api/restaurants/me/logo` multipart field `logo` (JPEG, PNG, WebP verified by magic bytes; max 2 MiB; 10/user/day); `DELETE /api/restaurants/me/logo`
- `GET /api/menu/extract/quota` returns `{ used, limit, remaining }` for the current UTC day
- `POST /api/menu/extract` multipart field `image` (JPEG, PNG, WebP; maximum 4 MiB; authenticated; `EXTRACTION_DAILY_LIMIT` pages per account per day, refunded on provider failure). Returns `{ draft: { categories: [{ name, items: [{ name, description, price, isVeg }] }] } }`; extracted price may be null.
- `GET /api/menu`; `PUT /api/menu` with `{ categories: [{ _id?, name, order, items: [{ _id?, name, description?, price, isVeg, isAvailable?, imageUrl?, order }] }] }`. Price is required and nonnegative. IDs supplied must already belong to this restaurant; omitted existing records are removed and new records receive IDs.
- `PATCH /api/menu/items/:itemId/availability` `{ isAvailable }`
- `GET /api/public/restaurants/:slug/page` and `GET /api/public/restaurants/:slug/menu` (includes sanitized `page` landing settings)
- `POST /api/public/restaurants/:slug/feedback` (when `feedbackEnabled` is true; 5 submissions/IP/hour/restaurant)
- `GET /api/feedback`, `PATCH /api/feedback/:id/read`, `DELETE /api/feedback/:id` (authenticated owner inbox)
- `GET /api/restaurants/me/qr` downloads a QR PNG targeting `${PUBLIC_BASE_URL}/r/:slug`.

All mutation bodies are validated with Zod, and tenant queries are scoped to the authenticated user’s restaurant. The API does not include an endpoint accepting client-provided `restaurantId`.

## Manual smoke test

Use Postman/Insomnia or curl with a cookie jar. Signup, create a restaurant, then call `GET /api/restaurants/me` and `GET /api/restaurants/me/qr`. Create menu categories/items with `PUT /api/menu`, check that item `_id`s remain unchanged on a subsequent update, and verify removed records disappear. Toggle sold-out via the availability endpoint. Fetch the public menu and verify its response has no `ownerId`/email and includes a `Cache-Control` header. Try invalid JSON/body fields and unsupported/oversized images to check error responses. For image extraction, set a valid Groq key and submit a small menu image.

Automated tests: `npm test` (Node test runner; test files can be added under `test/`).