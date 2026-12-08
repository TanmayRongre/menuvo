import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, ChefHat, ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import { compressImage } from "../../utils/imageCompression.js";
import { mergeDrafts } from "../../utils/mergeDrafts.js";

const MenuDraftContext = createContext(null);
const STORAGE_KEY = "menuvo-menu-draft";
const LEGACY_STORAGE_KEY = "menu-bhau-menu-draft";
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PAGES = 8;
const MAX_CONCURRENCY = 1;

export function useMenuDraft() {
  const context = useContext(MenuDraftContext);
  if (!context) throw new Error("useMenuDraft must be used inside MenuDraftProvider.");
  return context;
}

export function MenuDraftProvider({ children }) {
  const [draft, setDraft] = useState(() => {
    try {
      let saved = sessionStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const legacy = sessionStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacy) {
          sessionStorage.setItem(STORAGE_KEY, legacy);
          sessionStorage.removeItem(LEGACY_STORAGE_KEY);
          saved = legacy;
        }
      }
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (draft) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch { /* Storage restrictions must not block editing. */ }
  }, [draft]);
  return <MenuDraftContext.Provider value={{ draft, setDraft }}>{children}</MenuDraftContext.Provider>;
}

const statusLabel = {
  waiting: "Waiting",
  compressing: "Compressing…",
  extracting: "Extracting…",
  done: "Done",
  failed: "Failed",
};

export default function MenuUploadPage() {
  const navigate = useNavigate();
  const { setDraft } = useMenuDraft();
  const multiInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const abortRef = useRef(null);
  const pagesRef = useRef([]);

  const [pages, setPages] = useState([]);
  const [quota, setQuota] = useState(null);
  const [quotaError, setQuotaError] = useState("");
  const [pickerError, setPickerError] = useState("");
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState(null);

  pagesRef.current = pages;

  useEffect(() => {
    document.title = "Upload menu | Menuvo";
  }, []);

  useEffect(() => {
    let active = true;
    api("/api/menu/extract/quota")
      .then((data) => {
        if (active) setQuota(data);
      })
      .catch(() => {
        if (active) setQuotaError("Could not check remaining daily quota.");
      });
    return () => {
      active = false;
      abortRef.current?.abort();
      for (const page of pagesRef.current) {
        if (page.previewUrl) URL.revokeObjectURL(page.previewUrl);
      }
    };
  }, []);

  function addFiles(fileList) {
    setPickerError("");
    setSummary(null);
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const remainingSlots = MAX_PAGES - pages.length;
    if (remainingSlots <= 0) {
      setPickerError(`You can upload up to ${MAX_PAGES} pages at a time.`);
      return;
    }

    const accepted = [];
    for (const file of incoming) {
      if (!file.type.startsWith("image/")) {
        setPickerError("Choose image files such as JPG, PNG, or WebP.");
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        setPickerError("One of the selected images is over 20 MB. Choose a smaller image.");
        continue;
      }
      if (accepted.length >= remainingSlots) {
        setPickerError(`Only the first ${MAX_PAGES} pages were kept.`);
        break;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "waiting",
        error: "",
        draft: null,
      });
    }

    if (accepted.length) {
      setPages((current) => [...current, ...accepted]);
    }
  }

  function removePage(id) {
    setSummary(null);
    setPages((current) => {
      const target = current.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((p) => p.id !== id);
    });
  }

  function movePage(index, direction) {
    setSummary(null);
    setPages((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function updatePage(id, patch) {
    setPages((current) => current.map((page) => (page.id === id ? { ...page, ...patch } : page)));
  }

  async function extractSinglePage(page, signal) {
    updatePage(page.id, { status: "compressing", error: "" });
    const compressed = await compressImage(page.file);
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");

    updatePage(page.id, { status: "extracting", error: "" });
    const send = () => {
      const form = new FormData();
      form.append("image", compressed, "menu.jpg");
      return api("/api/menu/extract", { method: "POST", body: form, signal });
    };

    let result;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        result = await send();
        break;
      } catch (error) {
        if ((error.status === 429 || error.status === 503) && attempt < 2 && !signal.aborted) {
          const waitMs = attempt === 0 ? 15000 : 22000;
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          if (signal.aborted) throw new DOMException("Aborted", "AbortError");
          continue;
        }
        throw error;
      }
    }

    if (!result?.draft?.categories?.length) {
      throw new Error("No menu items were found on this page.");
    }
    updatePage(page.id, { status: "done", error: "", draft: result.draft });
    return result.draft;
  }

  async function runExtraction(targetPages) {
    if (!targetPages.length || running) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setSummary(null);

    const queue = [...targetPages];
    async function worker() {
      while (queue.length > 0 && !controller.signal.aborted) {
        const page = queue.shift();
        if (!page) break;
        try {
          await extractSinglePage(page, controller.signal);
        } catch (error) {
          if (error?.name === "AbortError" || controller.signal.aborted) break;
          updatePage(page.id, {
            status: "failed",
            error:
              error.status === 429
                ? "Daily extraction limit reached. Try again tomorrow."
                : error.message || "Could not read this page.",
          });
        }
      }
    }

    const workers = Array.from({ length: Math.min(MAX_CONCURRENCY, queue.length) }, () => worker());
    await Promise.all(workers);

    if (!controller.signal.aborted) {
      api("/api/menu/extract/quota")
        .then((data) => setQuota(data))
        .catch(() => {});
      setRunning(false);
    }
  }

  async function retryPage(page) {
    if (running) return;
    await runExtraction([page]);
  }

  const donePages = useMemo(() => pages.filter((p) => p.status === "done" && p.draft), [pages]);
  const failedPages = useMemo(() => pages.filter((p) => p.status === "failed"), [pages]);
  const waitingPages = useMemo(() => pages.filter((p) => p.status === "waiting"), [pages]);
  const remainingQuota = quota?.remaining ?? null;
  const exceedsQuota = remainingQuota !== null && waitingPages.length > remainingQuota;

  function buildMergedSummary(selectedDonePages) {
    const merged = mergeDrafts(selectedDonePages.map((p) => p.draft));
    setSummary(merged);
  }

  function proceedToEditor() {
    const merged = summary || mergeDrafts(donePages.map((p) => p.draft));
    setDraft(merged.draft);
    navigate("/menu/edit");
  }

  return (
    <section className="mx-auto max-w-3xl pb-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your menu</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold">Upload menu photos</h1>
          <p className="mt-2 text-sm text-stone-600">
            Add up to {MAX_PAGES} menu pages. We’ll read every page and combine them into one draft to review.
          </p>
        </div>
        {quota && (
          <p className="shrink-0 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-bold text-ink-600">
            Daily quota: {quota.remaining} of {quota.limit} pages left
          </p>
        )}
      </div>
      {quotaError && <p className="mt-2 text-xs text-stone-500">{quotaError}</p>}

      <div className="card mt-6 p-4 sm:p-6">
        <input
          ref={multiInputRef}
          className="sr-only"
          type="file"
          multiple
          accept="image/*"
          disabled={running || pages.length >= MAX_PAGES}
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          className="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          disabled={running || pages.length >= MAX_PAGES}
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />

        {pages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 p-6 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <ImagePlus size={23} aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold text-ink">Choose menu photos</p>
              <p className="mt-1 text-sm text-stone-500">Select up to {MAX_PAGES} pages at once, or snap them one by one</p>
            </div>
            <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="button-primary flex-1"
                onClick={() => multiInputRef.current?.click()}
              >
                <ImagePlus size={17} aria-hidden="true" />
                Select pages
              </button>
              <button
                type="button"
                className="button-secondary flex-1"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera size={17} aria-hidden="true" />
                Take photo
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">
                {pages.length} {pages.length === 1 ? "page" : "pages"} selected (max {MAX_PAGES})
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={running || pages.length >= MAX_PAGES}
                  onClick={() => multiInputRef.current?.click()}
                  className="button-secondary min-h-11 px-3 text-xs"
                >
                  <ImagePlus size={16} aria-hidden="true" />
                  Add another page
                </button>
                <button
                  type="button"
                  disabled={running || pages.length >= MAX_PAGES}
                  onClick={() => cameraInputRef.current?.click()}
                  className="button-secondary min-h-11 px-3 text-xs"
                >
                  <Camera size={16} aria-hidden="true" />
                  Take photo
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pages.map((page, index) => (
                <article
                  key={page.id}
                  className="flex gap-3 rounded-xl border border-ink-200 bg-white p-3"
                >
                  <img
                    src={page.previewUrl}
                    alt={`Page ${index + 1}`}
                    className="h-24 w-20 shrink-0 rounded-lg border border-ink-200 bg-stone-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ink">Page {index + 1}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          page.status === "done"
                            ? "bg-emerald-50 text-emerald-800"
                            : page.status === "failed"
                              ? "bg-rose-50 text-rose-800"
                              : page.status === "waiting"
                                ? "bg-stone-100 text-stone-700"
                                : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        {statusLabel[page.status]}
                      </span>
                    </div>
                    {page.error && (
                      <p className="mt-1 text-xs leading-4 text-rose-700" role="alert">
                        {page.error}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={running || index === 0}
                        onClick={() => movePage(index, -1)}
                        aria-label={`Move page ${index + 1} earlier`}
                        className="button-secondary min-h-11 min-w-11 px-2 text-xs"
                      >
                        <ArrowLeft size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={running || index === pages.length - 1}
                        onClick={() => movePage(index, 1)}
                        aria-label={`Move page ${index + 1} later`}
                        className="button-secondary min-h-11 min-w-11 px-2 text-xs"
                      >
                        <ArrowRight size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={running}
                        onClick={() => removePage(page.id)}
                        aria-label={`Remove page ${index + 1}`}
                        className="button-secondary min-h-11 min-w-11 px-2 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 size={15} />
                      </button>
                      {page.status === "failed" && (
                        <button
                          type="button"
                          disabled={running}
                          onClick={() => retryPage(page)}
                          className="button-secondary min-h-11 px-3 text-xs"
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {pickerError && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {pickerError}
          </p>
        )}

        {exceedsQuota && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
            <p className="font-bold">
              You selected {waitingPages.length} pages, but only {remainingQuota} daily {remainingQuota === 1 ? "page" : "pages"} remain.
            </p>
            <p className="mt-1 text-xs">
              Remove extra pages above, or extract only the first {remainingQuota} {remainingQuota === 1 ? "page" : "pages"}.
            </p>
          </div>
        )}

        {pages.length > 0 && (
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {waitingPages.length > 0 && (
              <button
                type="button"
                disabled={running || remainingQuota === 0}
                onClick={() =>
                  runExtraction(exceedsQuota ? waitingPages.slice(0, remainingQuota) : waitingPages)
                }
                className="button-primary flex-1"
              >
                {running
                  ? "Extracting pages…"
                  : exceedsQuota && remainingQuota > 0
                    ? `Extract first ${remainingQuota} ${remainingQuota === 1 ? "page" : "pages"}`
                    : `Extract ${waitingPages.length} ${waitingPages.length === 1 ? "page" : "pages"}`}
              </button>
            )}

            {donePages.length > 0 && !running && !summary && (
              <button
                type="button"
                onClick={() => buildMergedSummary(donePages)}
                className={waitingPages.length === 0 ? "button-primary flex-1" : "button-secondary flex-1"}
              >
                {failedPages.length > 0
                  ? `Continue with ${donePages.length} ${donePages.length === 1 ? "page" : "pages"}`
                  : `Review ${donePages.length} ${donePages.length === 1 ? "page" : "pages"}`}
              </button>
            )}
          </div>
        )}

        {summary && (
          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <p className="text-sm font-bold text-ink">
              Found {summary.stats.categories} {summary.stats.categories === 1 ? "category" : "categories"},{" "}
              {summary.stats.items} {summary.stats.items === 1 ? "item" : "items"} from{" "}
              {summary.stats.pages} {summary.stats.pages === 1 ? "page" : "pages"}
              {summary.stats.flagged > 0
                ? `, ${summary.stats.flagged} possible ${summary.stats.flagged === 1 ? "duplicate" : "duplicates"}`
                : ""}
            </p>
            <button
              type="button"
              onClick={proceedToEditor}
              className="button-primary mt-3 w-full"
            >
              Open menu editor
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}

        <p className="mt-4 text-xs leading-5 text-stone-500">
          JPG, PNG or WebP. Photos are resized to fit a 1600 px edge before upload.
        </p>
      </div>

      <p className="mt-4 flex items-center gap-2 text-sm text-stone-500">
        <ChefHat size={17} aria-hidden="true" /> You’ll be able to correct every dish before saving.
      </p>
    </section>
  );
}
