import test from "node:test";
import assert from "node:assert/strict";
import { mergeDrafts } from "../src/utils/mergeDrafts.js";

test("merges same category across pages and preserves first-seen name and order", () => {
  const result = mergeDrafts([
    {
      categories: [
        { name: "  Starters ", items: [{ name: "Tomato Soup", description: "", price: 120, isVeg: true }] },
        { name: "Mains", items: [{ name: "Dal Tadka", description: "", price: 180, isVeg: true }] },
      ],
    },
    {
      categories: [
        { name: "starters", items: [{ name: "Paneer Tikka", description: "", price: 240, isVeg: true }] },
      ],
    },
  ]);

  assert.equal(result.draft.categories.length, 2);
  assert.equal(result.draft.categories[0].name, "Starters");
  assert.equal(result.draft.categories[1].name, "Mains");
  assert.deepEqual(
    result.draft.categories[0].items.map((item) => item.name),
    ["Tomato Soup", "Paneer Tikka"],
  );
  assert.deepEqual(result.stats, {
    pages: 2,
    categories: 2,
    items: 3,
    duplicatesDropped: 0,
    flagged: 0,
  });
});

test("drops exact duplicates and keeps longer description", () => {
  const result = mergeDrafts([
    {
      categories: [
        { name: "Beverages", items: [{ name: "Masala Chai", description: "Hot tea", price: 40, isVeg: true }] },
      ],
    },
    {
      categories: [
        { name: "Beverages", items: [{ name: "masala   chai", description: "Freshly brewed spiced tea", price: 40, isVeg: true }] },
      ],
    },
  ]);

  assert.equal(result.draft.categories[0].items.length, 1);
  assert.equal(result.draft.categories[0].items[0].description, "Freshly brewed spiced tea");
  assert.equal(result.stats.duplicatesDropped, 1);
  assert.equal(result.stats.flagged, 0);
});

test("flags same-name items with different prices as possible duplicates", () => {
  const result = mergeDrafts([
    {
      categories: [
        { name: "Biryani", items: [{ name: "Veg Biryani", description: "Half", price: 160, isVeg: true }] },
      ],
    },
    {
      categories: [
        { name: "Biryani", items: [{ name: "Veg Biryani", description: "Full", price: 260, isVeg: true }] },
      ],
    },
  ]);

  assert.equal(result.draft.categories[0].items.length, 2);
  assert.equal(result.draft.categories[0].items[0]._possibleDuplicate, undefined);
  assert.equal(result.draft.categories[0].items[1]._possibleDuplicate, true);
  assert.equal(result.stats.flagged, 1);
  assert.equal(result.stats.duplicatesDropped, 0);
});

test("normalizes Devanagari category and item names via NFC", () => {
  const nfc = "पनीर टिक्का".normalize("NFC");
  const nfd = "पनीर टिक्का".normalize("NFD");
  const result = mergeDrafts([
    { categories: [{ name: "स्टार्टर्स", items: [{ name: nfc, description: "", price: 220, isVeg: true }] }] },
    { categories: [{ name: "स्टार्टर्स", items: [{ name: nfd, description: "तंदूरी", price: 220, isVeg: true }] }] },
  ]);

  assert.equal(result.draft.categories.length, 1);
  assert.equal(result.draft.categories[0].items.length, 1);
  assert.equal(result.draft.categories[0].items[0].description, "तंदूरी");
  assert.equal(result.stats.duplicatesDropped, 1);
});

test("handles empty pages and preserves null prices", () => {
  const result = mergeDrafts([
    null,
    { categories: [] },
    { categories: [{ name: "Specials", items: [{ name: "Seasonal Thali", description: "", price: null, isVeg: true }] }] },
    { categories: [{ name: "Specials", items: [{ name: "Seasonal Thali", description: "", price: null, isVeg: true }] }] },
  ]);

  assert.equal(result.draft.categories.length, 1);
  assert.equal(result.draft.categories[0].items.length, 1);
  assert.equal(result.draft.categories[0].items[0].price, null);
  assert.equal(result.stats.pages, 4);
  assert.equal(result.stats.duplicatesDropped, 1);
});
