# Menuvo

Mobile-first restaurant menu management: a React/Vite owner dashboard and a lightweight public menu, backed by the Express API in `/server`.

## Local setup

1. Install Node.js 20 or newer.
2. Install backend dependencies and configure its environment:

   ```sh
   cd server
   npm install
   cp .env.example .env
   ```

   Set `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_ORIGIN=http://localhost:5173`, and `PUBLIC_BASE_URL=http://localhost:5173`. Configure `GROQ_API_KEY` (and optional `EXTRACTION_DAILY_LIMIT=30`) to enable photo menu extraction, and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` to enable restaurant logo uploads.
3. In a terminal, start the API from `/server` with `npm run dev`.
4. In a second terminal, install and start the frontend:

   ```sh
   cd client
   npm install
   npm run dev
   ```

5. Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` requests to `http://localhost:5000`; the browser uses relative API URLs and includes credentials, keeping the session cookie first-party.

The frontend targets Node.js 20+. Run `npm run build` in `/client` to verify and create a production build, and `node --test test/mergeDrafts.test.js` in `/client` for multi-page merge unit tests. Run `npm test` in `/server` for backend integration tests. Camera capture and browser APIs are most reliable in modern browsers; local development is available on localhost.

## Manual menu-flow test

1. Start the API and frontend as above, sign up, then create a restaurant.
2. Open **Upload menu** from the dashboard, select up to 8 menu pages (or capture page by page), check the remaining daily quota, reorder/remove pages if needed, and extract. If extraction is unavailable, check `GROQ_API_KEY` in `/server`.
3. Review the merged draft in **Edit menu** (any same-name/different-price items are marked **Possible duplicate**), fill in any highlighted prices or names, try reordering and adding an item, then save. For a second extraction with an existing menu, test both **Replace my menu** and **Add to my current menu**.
4. On the dashboard **Logo** card, upload and square-crop a JPG/PNG/WebP logo (or remove it), and verify it appears in the owner workspace, public hub, and public menu header.
4. From **Edit menu**, toggle a saved item to sold out, then open the public URL shown on the dashboard at `/r/:slug` to verify the public menu and status.
5. In **Landing page** on the dashboard, optionally turn on the QR link hub, add a Google review link or profile links, enable private feedback, and test `/r/:slug` (hub), `/r/:slug/menu`, and `/r/:slug/feedback`, then review submissions in **Feedback**.

## Production deployment

Deploy the frontend to Vercel and set the `BACKEND_URL` environment variable to the backend origin, for example `https://api.example.com`. `/client/vercel.json` rewrites `/api/*` to `${BACKEND_URL}/api/*`, keeping requests and authentication cookies on the frontend origin. The API must set `FRONTEND_ORIGIN` to the exact production frontend origin, use HTTPS and a strong `JWT_SECRET`, and `PUBLIC_BASE_URL` must be the public frontend origin. Configure the backend's trusted proxy for the deployment. The `/r/:slug` route is served by the Vite SPA fallback in development and the Vercel SPA fallback in production.

## Client organization

- `client/src/main.jsx`: single `createBrowserRouter` instance, route guards, auth context, and lazy route boundaries. `/r/:slug` is outside `AuthProvider` and does not call `/api/auth/me`.
- `client/src/api/client.js`: relative `/api/*` requests, `credentials: 'include'`, and consistent API errors.
- `client/src/features`: owner authentication, restaurant onboarding, dashboard, menu upload, menu editor, and the public restaurant menu.
- `client/src/components`: shared owner shell, accessible states, and UI components.

## Backend

See [`server/README.md`](./server/README.md) for backend environment variables, API contracts, deployment settings, and test details.
