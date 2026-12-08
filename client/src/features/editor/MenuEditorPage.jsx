import { useCallback, useEffect, useMemo, useState } from "react";
import { useBlocker, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { api } from "../../api/client.js";
import { PageState } from "../../components/PageState.jsx";
import { useMenuDraft } from "../upload/MenuUploadPage.jsx";

const blankCategory = () => ({ name: "", items: [] });
const normalize = (categories = []) => categories.map((category, ci) => ({
  ...(category._id ? { _id: category._id } : {}), name: category.name ?? "", order: ci,
  items: (category.items || []).map((item, ii) => ({ ...(item._id ? { _id: item._id } : {}), ...(item._possibleDuplicate ? { _possibleDuplicate: true } : {}), name: item.name ?? "", description: item.description ?? "", price: item.price ?? "", isVeg: item.isVeg ?? true, isAvailable: item.isAvailable ?? true, imageUrl: item.imageUrl || "", order: ii })),
}));
const snapshot = (categories) => JSON.stringify(normalize(categories));

export default function MenuEditorPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useMenuDraft();
  const [categories, setCategories] = useState([]);
  const [initial, setInitial] = useState("");
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [choice, setChoice] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [availabilityErrors, setAvailabilityErrors] = useState({});
  const changed = useMemo(() => dirty && snapshot(categories) !== initial, [categories, initial, dirty]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => changed && currentLocation.pathname !== nextLocation.pathname);

  const load = useCallback(async () => {
    setState("loading"); setError("");
    try {
      const saved = normalize((await api("/api/menu")).categories);
      if (draft?.categories?.length) {
        const extracted = normalize(draft.categories);
        setCategories(extracted); setInitial(snapshot(extracted)); setChoice(saved.some((category) => category.items.length));
      } else { setCategories(saved); setInitial(snapshot(saved)); setChoice(false); }
      setDirty(false); setState("ready");
    } catch (requestError) { setError(requestError.message || "Your menu could not be loaded."); setState("error"); }
  }, [draft]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!changed) return undefined;
    const guard = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [changed]);

  function updateCategory(ci, update) { setDirty(true); setCategories((list) => list.map((category, index) => index === ci ? update(category) : category)); }
  function updateItem(ci, ii, update) { updateCategory(ci, (category) => ({ ...category, items: category.items.map((item, index) => index === ii ? update(item) : item) })); }
  function reordered(list, index, direction) { const result = [...list]; const target = index + direction; if (target >= 0 && target < result.length) [result[index], result[target]] = [result[target], result[index]]; return result; }
  function moveCategory(ci, direction) { setDirty(true); setCategories((list) => reordered(list, ci, direction)); }
  function moveItem(ci, ii, direction) { updateCategory(ci, (category) => ({ ...category, items: reordered(category.items, ii, direction) })); }

  function replaceDraft() { setCategories(normalize(draft.categories)); setDirty(true); setChoice(false); }
  function mergeDraft() {
    const merged = [...categories];
    for (const incoming of normalize(draft.categories)) {
      let target = merged.find((category) => category.name.trim().toLowerCase() === incoming.name.trim().toLowerCase());
      if (!target) { target = { ...incoming, items: [] }; merged.push(target); }
      target.items = [...target.items, ...incoming.items];
    }
    setCategories(normalize(merged)); setDirty(true); setChoice(false);
  }

  async function save(event) {
    event?.preventDefault();
    const stripTransient = (record) => Object.fromEntries(Object.entries(record).filter(([key]) => !key.startsWith("_") || key === "_id"));
    const payload = normalize(categories).map((category, ci) => stripTransient({
      ...(category._id ? { _id: category._id } : {}), name: category.name.trim(), order: ci,
      items: category.items.map((item, ii) => stripTransient({ ...(item._id ? { _id: item._id } : {}),
        name: item.name.trim(), description: item.description.trim(), price: item.price === "" || item.price == null ? null : Number(item.price),
        isVeg: Boolean(item.isVeg), isAvailable: Boolean(item.isAvailable), imageUrl: item.imageUrl || "", order: ii })),
    }));
    if (!payload.length || !payload.some((category) => category.items.length)) return setError("Add at least one menu item before saving.");
    if (payload.some((category) => !category.name)) return setError("Every category needs a name.");
    if (payload.some((category) => category.items.some((item) => !item.name || item.price == null || !Number.isFinite(item.price) || item.price < 0))) return setError("Every item needs a name and a valid price of zero or more.");
    setSaving(true); setError("");
    try {
      const saved = normalize((await api("/api/menu", { method: "PUT", body: { categories: payload } })).categories);
      setCategories(saved); setInitial(snapshot(saved)); setDirty(false); setDraft(null);
      navigate("/dashboard", { replace: true });
    } catch (requestError) { setError(requestError.message || "Your menu could not be saved."); }
    finally { setSaving(false); }
  }

  async function toggleAvailability(ci, ii) {
    const item = categories[ci].items[ii]; if (!item._id) return;
    const next = !item.isAvailable;
    updateItem(ci, ii, (current) => ({ ...current, isAvailable: next }));
    setAvailabilityErrors((errors) => ({ ...errors, [item._id]: "" }));
    try { await api(`/api/menu/items/${item._id}/availability`, { method: "PATCH", body: { isAvailable: next } }); }
    catch (requestError) {
      updateItem(ci, ii, (current) => ({ ...current, isAvailable: !next }));
      setAvailabilityErrors((errors) => ({ ...errors, [item._id]: requestError.message || "Could not update availability." }));
    }
  }

  if (state === "loading") return <PageState loading title="Loading your menu" description="Getting your menu ready to edit." />;
  if (state === "error") return <PageState error title="Menu unavailable" description={error} onRetry={load} />;
  const invalid = categories.some((category) => !category.name.trim() || category.items.some((item) => !item.name.trim() || item.price === "" || item.price == null || !Number.isFinite(Number(item.price)) || Number(item.price) < 0));
  return (
    <section className="mx-auto max-w-4xl pb-8">
      <p className="eyebrow">Your menu</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold">Review and edit your menu</h1>
      <p className="mt-2 text-sm text-stone-600">Check names and prices before you save. Changes go live on your public menu.</p>
      {choice && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4" role="dialog" aria-labelledby="draft-choice"><h2 id="draft-choice" className="font-bold text-amber-950">You already have a saved menu</h2><p className="mt-1 text-sm leading-5 text-amber-900">Replace your menu resets existing items and sold-out states. Adding merges the new categories and dishes with your current menu.</p><div className="mt-4 flex flex-col gap-2 sm:flex-row"><button type="button" className="button-primary" onClick={replaceDraft}>Replace my menu</button><button type="button" className="button-secondary" onClick={mergeDraft}>Add to my current menu</button></div></div>}
      {error && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">{error}</p>}
      {blocker.state === "blocked" && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert"><p className="text-sm font-semibold text-amber-950">You have unsaved changes. Leave this page?</p><div className="mt-3 flex gap-2"><button className="button-secondary" type="button" onClick={() => blocker.reset()}>Keep editing</button><button className="button-primary" type="button" onClick={() => blocker.proceed()}>Leave page</button></div></div>}
      <form className="mt-6 space-y-5" onSubmit={save}>
        {categories.map((category, ci) => <article className="card p-4 sm:p-6" key={category._id || `category-${ci}`}>
          <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><label className="mb-1.5 block text-sm font-bold" htmlFor={`category-${ci}`}>Category name</label><input id={`category-${ci}`} className="field" value={category.name} maxLength={100} onChange={(event) => updateCategory(ci, (current) => ({ ...current, name: event.target.value }))} /></div>
            <button className="button-secondary min-h-12 px-3" type="button" disabled={ci === 0} onClick={() => moveCategory(ci, -1)} aria-label="Move category up"><ArrowUp size={18} /></button><button className="button-secondary min-h-12 px-3" type="button" disabled={ci === categories.length - 1} onClick={() => moveCategory(ci, 1)} aria-label="Move category down"><ArrowDown size={18} /></button><button className="button-secondary min-h-12 px-3" type="button" onClick={() => { setDirty(true); setCategories((list) => list.filter((_, index) => index !== ci)); }} aria-label="Delete category"><Trash2 size={18} /></button>
          </div>
          <div className="mt-4 space-y-3">
            {category.items.map((item, ii) => <div key={item._id || `item-${ci}-${ii}`} className={`rounded-2xl border p-4 ${item.price === "" || item.price == null ? "border-amber-300 bg-amber-50/60" : "border-stone-200 bg-white"}`}>
              {item._possibleDuplicate && (
                <span className="mb-2 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  Possible duplicate
                </span>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block text-xs font-bold" htmlFor={`item-name-${ci}-${ii}`}>Item name</label><input id={`item-name-${ci}-${ii}`} className="field" value={item.name} maxLength={120} onChange={(event) => updateItem(ci, ii, (current) => ({ ...current, name: event.target.value }))} /></div>
                <div><label className="mb-1 block text-xs font-bold" htmlFor={`item-price-${ci}-${ii}`}>Price (₹)</label><input id={`item-price-${ci}-${ii}`} className="field price" type="number" min="0" step="0.01" value={item.price} onChange={(event) => updateItem(ci, ii, (current) => ({ ...current, price: event.target.value }))} aria-invalid={item.price === "" || item.price == null} /></div>
                <div className="sm:col-span-2"><label className="mb-1 block text-xs font-bold" htmlFor={`item-description-${ci}-${ii}`}>Description</label><textarea id={`item-description-${ci}-${ii}`} className="field min-h-20 resize-y" maxLength={1000} value={item.description} onChange={(event) => updateItem(ci, ii, (current) => ({ ...current, description: event.target.value }))} /></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={`min-h-11 rounded-xl border px-4 text-sm font-bold ${item.isVeg ? "border-stone-300 bg-stone-50 text-stone-700" : "border-brand-200 bg-brand-50 text-brand-800"}`} aria-pressed={item.isVeg} onClick={() => updateItem(ci, ii, (current) => ({ ...current, isVeg: !current.isVeg }))}>{item.isVeg ? "Vegetarian" : "Non-vegetarian"}</button>
                <button type="button" className="button-secondary min-h-11 px-3" disabled={ii === 0} onClick={() => moveItem(ci, ii, -1)} aria-label="Move item up"><ArrowUp size={17} /></button><button type="button" className="button-secondary min-h-11 px-3" disabled={ii === category.items.length - 1} onClick={() => moveItem(ci, ii, 1)} aria-label="Move item down"><ArrowDown size={17} /></button>
                <button type="button" className="button-secondary min-h-11 px-3" onClick={() => updateCategory(ci, (current) => ({ ...current, items: current.items.filter((_, index) => index !== ii) }))} aria-label="Delete item"><Trash2 size={17} /></button>
                <button type="button" className="button-secondary min-h-11" disabled={!item._id} onClick={() => toggleAvailability(ci, ii)} title={!item._id ? "Save first" : undefined}>{item._id ? item.isAvailable ? "Mark sold out" : "Mark available" : "Save first"}</button>
              </div>
              {availabilityErrors[item._id] && <p className="mt-2 text-sm text-rose-700" role="alert">{availabilityErrors[item._id]}</p>}
            </div>)}
            <button type="button" className="button-secondary w-full" onClick={() => updateCategory(ci, (current) => ({ ...current, items: [...current.items, { name: "", description: "", price: "", isVeg: true, isAvailable: true }] }))}><Plus size={17} /> Add item</button>
          </div>
        </article>)}
        <button type="button" className="button-secondary w-full" onClick={() => { setDirty(true); setCategories((list) => [...list, blankCategory()]); }}><Plus size={17} /> Add category</button>
        <button type="submit" className="button-primary w-full" disabled={saving || invalid || choice || !categories.some((category) => category.items.length)}>{saving ? "Saving menu…" : "Save menu"}</button>
      </form>
    </section>
  );
}
