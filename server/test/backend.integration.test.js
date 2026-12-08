import "dotenv/config";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import User from "../src/models/User.js";
import Restaurant from "../src/models/Restaurant.js";
import Category from "../src/models/Category.js";
import Item from "../src/models/Item.js";
import ExtractionUsage from "../src/models/ExtractionUsage.js";
import LogoUsage from "../src/models/LogoUsage.js";
import Feedback from "../src/models/Feedback.js";
import { setImageStorageForTesting } from "../src/services/imageStorage.js";
import { setExtractMenuForTesting } from "../src/services/aiExtractor.js";
import { logoVariant } from "../src/utils/logoVariant.js";
import app from "../src/app.js";

const runId = `test-${process.pid}-${Date.now()}`;
const databaseName = `menu_bhau_${runId}`;
let memoryReplicaSet;
let mongoUri;
let server;
let origin;

function assertTestDatabase(uri) {
  const parsed = new URL(uri);
  const database = decodeURIComponent(
    parsed.pathname.replace(/^\//, "").split("/")[0] || "",
  );
  if (!database || !/(^|[-_])test($|[-_])/i.test(database)) {
    throw new Error(
      "TEST_MONGODB_URI must explicitly name a test-only database (for example menu_bhau_test).",
    );
  }
  return database;
}

before(async () => {
  process.env.JWT_SECRET ||= "integration-test-secret-at-least-32-characters";
  process.env.SUPPRESS_TEST_ERROR_LOGS = "1";
  delete process.env.GROQ_API_KEY;
  const suppliedUri = process.env.TEST_MONGODB_URI;
  if (suppliedUri) {
    assertTestDatabase(suppliedUri);
    mongoUri = suppliedUri;
  } else {
    memoryReplicaSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    mongoUri = memoryReplicaSet.getUri(databaseName);
  }
  await mongoose.connect(mongoUri);
  await Promise.all([
    User.init(),
    Restaurant.init(),
    Category.init(),
    Item.init(),
    ExtractionUsage.init(),
    LogoUsage.init(),
    Feedback.init(),
  ]);
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Feedback.deleteMany({
        restaurantId: {
          $in: await Restaurant.find({
            slug: { $regex: `-${runId}` },
          }).distinct("_id"),
        },
      }),
      User.deleteMany({ email: { $regex: `^${runId}` } }),
      Restaurant.deleteMany({ slug: { $regex: `-${runId}` } }),
      Category.deleteMany({ name: { $regex: `^${runId}` } }),
      Item.deleteMany({ name: { $regex: `^${runId}` } }),
      ExtractionUsage.deleteMany({
        userId: {
          $in: await User.find({ email: { $regex: `^${runId}` } }).distinct(
            "_id",
          ),
        },
      }),
    ]);
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (memoryReplicaSet) await memoryReplicaSet.stop();
});

async function request(
  path,
  { method = "GET", body, cookie, image = false } = {},
) {
  const headers = {
    ...(body && !image ? { "content-type": "application/json" } : {}),
    ...(cookie ? { cookie } : {}),
  };
  const response = await fetch(`${origin}${path}`, {
    method,
    headers,
    body: image ? body : body && JSON.stringify(body),
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return {
    status: response.status,
    body: payload,
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}

async function createAccount(suffix) {
  const email = `${runId}-${suffix}@example.test`;
  const signup = await request("/api/auth/signup", {
    method: "POST",
    body: { name: suffix, email, password: "a-secure-test-password" },
  });
  assert.equal(signup.status, 201);
  const restaurant = await request("/api/restaurants", {
    method: "POST",
    cookie: signup.cookie,
    body: { name: `${runId} ${suffix}` },
  });
  assert.equal(restaurant.status, 201);
  return { cookie: signup.cookie, restaurant: restaurant.body.restaurant };
}

function menuBody(name, price = 4) {
  return { categories: [{ name: `${runId} ${name}`, order: 0, items: [{ name: `${runId} soup`, price, isVeg: true, order: 0 }] }] };
}

test('logo upload validates magic bytes, enforces config & ownership, and keeps public responses clean', async () => {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const ownerA = await createAccount('logo-a');
  const ownerB = await createAccount('logo-b');

  async function uploadLogoReq(cookie, bytes, type = 'image/png', field = 'logo', filename = 'logo.png') {
    const form = new FormData();
    form.append(field, new Blob([bytes], { type }), filename);
    return request('/api/restaurants/me/logo', { method: 'POST', cookie, body: form, image: true });
  }

  // 503 when not configured
  setImageStorageForTesting({ isConfigured: () => false });
  assert.equal((await uploadLogoReq(ownerA.cookie, validPng)).status, 503);
  assert.equal((await request('/api/restaurants/me/logo', { method: 'DELETE', cookie: ownerA.cookie })).status, 503);

  const deletedIds = [];
  let seq = 0;
  setImageStorageForTesting({
    isConfigured: () => true,
    uploadLogo: async (_buffer, restaurantId) => {
      seq += 1;
      return {
        url: `https://res.cloudinary.com/demo/image/upload/menuvo/logos/${restaurantId}-${seq}.png`,
        publicId: `menuvo/logos/${restaurantId}-${seq}`
      };
    },
    deleteImage: async (publicId) => {
      deletedIds.push(publicId);
    }
  });

  try {
    // Rejects wrong magic bytes, SVG, oversize, wrong field name, and PATCH logoUrl
    assert.equal((await uploadLogoReq(ownerA.cookie, new TextEncoder().encode('<svg></svg>'), 'image/png')).status, 400);
    assert.equal((await uploadLogoReq(ownerA.cookie, new TextEncoder().encode('<svg></svg>'), 'image/svg+xml', 'logo', 'logo.svg')).status, 400);
    assert.equal((await uploadLogoReq(ownerA.cookie, new Uint8Array(2 * 1024 * 1024 + 16), 'image/png')).status, 413);
    assert.equal((await uploadLogoReq(ownerA.cookie, validPng, 'image/png', 'image')).status, 400);
    assert.equal((await request('/api/restaurants/me', { method: 'PATCH', cookie: ownerA.cookie, body: { logoUrl: 'https://evil.example/x.png' } })).status, 400);

    // Upload first logo
    const first = await uploadLogoReq(ownerA.cookie, validPng);
    assert.equal(first.status, 200);
    assert.match(first.body.restaurant.logoUrl, /res\.cloudinary\.com\/demo\/image\/upload\//);
    const firstPublicId = first.body.restaurant.logoPublicId;
    assert.ok(firstPublicId);

    // Replacing logo deletes old one
    const second = await uploadLogoReq(ownerA.cookie, validPng);
    assert.equal(second.status, 200);
    assert.deepEqual(deletedIds, [firstPublicId]);

    // Owner B cannot affect Owner A's logo
    const bDelete = await request('/api/restaurants/me/logo', { method: 'DELETE', cookie: ownerB.cookie });
    assert.equal(bDelete.status, 200);
    const aAfterB = await request('/api/restaurants/me', { cookie: ownerA.cookie });
    assert.equal(aAfterB.body.restaurant.logoUrl, second.body.restaurant.logoUrl);

    // Public response has logoUrl but never logoPublicId, ownerId, or email
    const publicRes = await request(`/api/public/restaurants/${ownerA.restaurant.slug}/page`);
    assert.equal(publicRes.status, 200);
    assert.equal(publicRes.body.restaurant.logoUrl, second.body.restaurant.logoUrl);
    const serialized = JSON.stringify(publicRes.body);
    assert.equal(serialized.includes('logoPublicId'), false);
    assert.equal(serialized.includes('ownerId'), false);
    assert.equal(serialized.includes('email'), false);

    // logoVariant transforms Cloudinary URLs and leaves others unchanged
    assert.equal(
      logoVariant(second.body.restaurant.logoUrl, 160),
      `https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_160,h_160,c_fill/menuvo/logos/${ownerA.restaurant._id}-2.png`
    );
    assert.equal(logoVariant('https://example.com/logo.png', 160), 'https://example.com/logo.png');

    // Delete clears both fields
    const deleted = await request('/api/restaurants/me/logo', { method: 'DELETE', cookie: ownerA.cookie });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.restaurant.logoUrl, '');
    assert.equal(deleted.body.restaurant.logoPublicId, '');
  } finally {
    setImageStorageForTesting(null);
  }
});

test('landing page settings validate safe URLs and public responses stay sanitized', async () => {
  const account = await createAccount('landing');
  const patch = body => request('/api/restaurants/me', { method: 'PATCH', cookie: account.cookie, body: { page: body } });
  assert.equal((await patch({ googleReviewUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await patch({ googleReviewUrl: 'http://google.com/reviews' })).status, 400);
  assert.equal((await patch({ googleReviewUrl: 'https://evil.example/review' })).status, 400);
  assert.equal((await patch({ socialLinks: [{ platform: 'instagram', url: 'https://instagram.com.evil.example/user' }] })).status, 400);
  const saved = await patch({ landingEnabled: true, googleReviewUrl: 'g.page/my-business/review', socialLinks: [{ platform: 'instagram', url: 'instagram.com/menuvo' }, { platform: 'whatsapp', url: '+1 (415) 555-2671' }] });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.restaurant.page.googleReviewUrl, 'https://g.page/my-business/review');
  assert.equal(saved.body.restaurant.page.socialLinks[1].url, 'https://wa.me/14155552671');
  const publicMenu = await request(`/api/public/restaurants/${account.restaurant.slug}/menu`);
  assert.equal(publicMenu.body.restaurant.page.landingEnabled, true);
  assert.equal(JSON.stringify(publicMenu.body).includes('ownerId'), false);
  assert.equal(JSON.stringify(publicMenu.body).includes('email'), false);
  const defaults = await Restaurant.findById(account.restaurant._id);
  assert.equal(defaults.page.feedbackEnabled, false);
});

test('feedback enabled state, rate limit, and owner tenant isolation', async () => {
  const first = await createAccount('feedback-first');
  const second = await createAccount('feedback-second');
  const submitPath = `/api/public/restaurants/${first.restaurant.slug}/feedback`;
  assert.equal((await request(submitPath, { method: 'POST', body: { message: 'Not enabled yet' } })).status, 404);
  await request('/api/restaurants/me', { method: 'PATCH', cookie: first.cookie, body: { page: { feedbackEnabled: true } } });
  const firstFive = [];
  for (let index = 0; index < 5; index++) {
    const response = await request(submitPath, { method: 'POST', body: { rating: index + 1, message: `Feedback ${index + 1}`, contact: 'guest@example.test' } });
    assert.equal(response.status, 201);
    firstFive.push(response);
  }
  assert.equal((await request(submitPath, { method: 'POST', body: { message: 'Sixth feedback' } })).status, 429);
  const inbox = await request('/api/feedback', { cookie: first.cookie });
  assert.equal(inbox.status, 200);
  assert.equal(inbox.body.total, 5);
  assert.equal(inbox.body.unreadCount, 5);
  const feedbackId = inbox.body.feedback[0]._id;
  assert.equal((await request('/api/feedback', { cookie: second.cookie })).body.total, 0);
  assert.equal((await request(`/api/feedback/${feedbackId}/read`, { method: 'PATCH', cookie: second.cookie })).status, 404);
  assert.equal((await request(`/api/feedback/${feedbackId}`, { method: 'DELETE', cookie: second.cookie })).status, 404);
  assert.equal((await request(`/api/feedback/${feedbackId}/read`, { method: 'PATCH', cookie: first.cookie })).status, 200);
  assert.equal((await request(`/api/feedback/${feedbackId}`, { method: 'DELETE', cookie: first.cookie })).status, 200);
});

test('restaurants created without landing settings return complete defaults', async () => {
  const account = await createAccount('legacy-defaults');
  await Restaurant.updateOne({ _id: account.restaurant._id }, { $unset: { page: 1 } });
  const publicMenu = await request(`/api/public/restaurants/${account.restaurant.slug}/menu`);
  assert.deepEqual(publicMenu.body.restaurant.page, { landingEnabled: false, googleReviewUrl: '', socialLinks: [], feedbackEnabled: false });
});

test("tenant isolation, stable IDs, and public response privacy", async () => {
  const first = await createAccount("first");
  const second = await createAccount("second");
  const saved = await request("/api/menu", {
    method: "PUT",
    cookie: first.cookie,
    body: menuBody("Food"),
  });
  assert.equal(saved.status, 200);
  const category = saved.body.categories[0];
  const item = category.items[0];
  const updated = await request("/api/menu", {
    method: "PUT",
    cookie: first.cookie,
    body: {
      categories: [
        {
          _id: category._id,
          name: `${runId} Meals`,
          order: 0,
          items: [
            {
              _id: item._id,
              name: `${runId} soup`,
              price: 5,
              isVeg: true,
              order: 0,
            },
          ],
        },
      ],
    },
  });
  assert.equal(updated.body.categories[0]._id, category._id);
  assert.equal(updated.body.categories[0].items[0]._id, item._id);
  assert.equal(
    (
      await request("/api/menu", {
        method: "PUT",
        cookie: second.cookie,
        body: {
          categories: [
            { _id: category._id, name: "Stolen", order: 0, items: [] },
          ],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/menu", {
        method: "PUT",
        cookie: second.cookie,
        body: {
          categories: [
            {
              name: "Other",
              order: 0,
              items: [
                {
                  _id: item._id,
                  name: "Stolen",
                  price: 0,
                  isVeg: true,
                  order: 0,
                },
              ],
            },
          ],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(`/api/menu/items/${item._id}/availability`, {
        method: "PATCH",
        cookie: second.cookie,
        body: { isAvailable: false },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/api/menu", {
        method: "PUT",
        cookie: first.cookie,
        body: { categories: [] },
      })
    ).status,
    400,
  );
  const publicMenu = await request(
    `/api/public/restaurants/${first.restaurant.slug}/menu`,
  );
  const serialized = JSON.stringify(publicMenu.body);
  assert.equal(serialized.includes("ownerId"), false);
  assert.equal(serialized.includes("email"), false);
});

test("invalid item during menu save rolls back and preserves the prior menu", async () => {
  const account = await createAccount("rollback");
  const initial = await request("/api/menu", {
    method: "PUT",
    cookie: account.cookie,
    body: menuBody("Original"),
  });
  assert.equal(initial.status, 200);
  const priorCategory = initial.body.categories[0];
  const priorItem = priorCategory.items[0];
  const invalidAttempt = await request("/api/menu", {
    method: "PUT",
    cookie: account.cookie,
    body: {
      categories: [
        {
          name: `${runId} Changed`,
          order: 0,
          items: [
            { name: `${runId} invalid`, price: -1, isVeg: true, order: 0 },
          ],
        },
      ],
    },
  });
  assert.equal(invalidAttempt.status, 400);
  const afterFailure = await request("/api/menu", { cookie: account.cookie });
  assert.deepEqual(
    afterFailure.body.categories.map((category) => category._id),
    [priorCategory._id],
  );
  assert.deepEqual(
    afterFailure.body.categories[0].items.map((item) => ({
      _id: item._id,
      name: item.name,
      price: item.price,
    })),
    [{ _id: priorItem._id, name: priorItem.name, price: priorItem.price }],
  );
});

test("daily extraction quota counts pages, refunds failures, ignores invalid files, and persists after restart", async () => {
  const prevLimit = process.env.EXTRACTION_DAILY_LIMIT;
  process.env.EXTRACTION_DAILY_LIMIT = "3";
  const account = await createAccount("quota");

  async function extract(type = "image/png", withFile = true) {
    const form = new FormData();
    if (withFile) {
      form.append("image", new Blob(["fake-image"], { type }), "menu.png");
    }
    return request("/api/menu/extract", {
      method: "POST",
      cookie: account.cookie,
      body: form,
      image: true,
    });
  }

  try {
    // Initial quota
    let quota = await request("/api/menu/extract/quota", { cookie: account.cookie });
    assert.equal(quota.status, 200);
    assert.deepEqual(quota.body, { used: 0, limit: 3, remaining: 3 });

    // Invalid files do not consume quota
    assert.equal((await extract("image/svg+xml")).status, 400);
    assert.equal((await extract("image/png", false)).status, 400);
    quota = await request("/api/menu/extract/quota", { cookie: account.cookie });
    assert.deepEqual(quota.body, { used: 0, limit: 3, remaining: 3 });

    // Provider failure refunds reserved unit
    setExtractMenuForTesting(async () => {
      throw new Error("Mock provider failure");
    });
    assert.equal((await extract()).status, 500);
    quota = await request("/api/menu/extract/quota", { cookie: account.cookie });
    assert.deepEqual(quota.body, { used: 0, limit: 3, remaining: 3 });

    // Successful extractions consume 1 page each
    setExtractMenuForTesting(async () => ({
      categories: [{ name: "Starters", items: [{ name: "Soup", description: "", price: 120, isVeg: true }] }]
    }));
    for (let call = 1; call <= 3; call++) {
      const ok = await extract();
      assert.equal(ok.status, 200, `extraction call ${call} should succeed`);
    }
    quota = await request("/api/menu/extract/quota", { cookie: account.cookie });
    assert.deepEqual(quota.body, { used: 3, limit: 3, remaining: 0 });

    // 4th call blocked with 429 and clear message
    const blocked = await extract();
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.error, /Daily menu extraction limit reached \(3 pages per user\)/);

    // Still blocked after HTTP app restart
    await new Promise((resolve) => server.close(resolve));
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
    assert.equal((await extract()).status, 429);
  } finally {
    setExtractMenuForTesting(null);
    if (prevLimit === undefined) delete process.env.EXTRACTION_DAILY_LIMIT;
    else process.env.EXTRACTION_DAILY_LIMIT = prevLimit;
  }
});
