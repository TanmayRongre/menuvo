function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function mergeDrafts(pageDrafts = []) {
  const categories = [];
  const categoryIndexByKey = new Map();
  let duplicatesDropped = 0;
  let flagged = 0;

  for (const page of pageDrafts) {
    for (const category of page?.categories || []) {
      const catKey = normalizeText(category?.name);
      if (!catKey) continue;

      let targetIndex = categoryIndexByKey.get(catKey);
      if (targetIndex === undefined) {
        targetIndex = categories.length;
        categoryIndexByKey.set(catKey, targetIndex);
        categories.push({
          name: String(category.name).normalize("NFC").trim().replace(/\s+/g, " "),
          items: [],
        });
      }

      const targetCategory = categories[targetIndex];
      for (const item of category?.items || []) {
        const itemKey = normalizeText(item?.name);
        if (!itemKey) continue;

        const price = item?.price === undefined ? null : item.price;
        const description = typeof item?.description === "string" ? item.description : "";
        const sameNameItems = targetCategory.items.filter((existing) => normalizeText(existing.name) === itemKey);
        const exactMatch = sameNameItems.find((existing) => existing.price === price);

        if (exactMatch) {
          duplicatesDropped += 1;
          if (description.trim().length > (exactMatch.description || "").trim().length) {
            exactMatch.description = description;
          }
          continue;
        }

        const isPossibleDuplicate = sameNameItems.length > 0;
        if (isPossibleDuplicate) flagged += 1;

        targetCategory.items.push({
          name: String(item.name).normalize("NFC").trim().replace(/\s+/g, " "),
          description,
          price,
          isVeg: Boolean(item?.isVeg ?? true),
          ...(isPossibleDuplicate ? { _possibleDuplicate: true } : {}),
        });
      }
    }
  }

  const totalItems = categories.reduce((sum, category) => sum + category.items.length, 0);
  return {
    draft: { categories },
    stats: {
      pages: pageDrafts.length,
      categories: categories.length,
      items: totalItems,
      duplicatesDropped,
      flagged,
    },
  };
}
