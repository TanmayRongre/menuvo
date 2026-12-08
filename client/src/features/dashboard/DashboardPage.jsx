import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  Clipboard,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  Pencil,
  QrCode,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuth } from "../../auth/AuthProvider.jsx";
import { PageState } from "../../components/PageState.jsx";
import menuvoLogo from "../../assets/menuvo-logo-primary.svg";
import menuvoIcon from "../../assets/menuvo-icon.svg";
import { LandingPageSection } from "./LandingPageSection.jsx";
import { LogoCard } from "./LogoCard.jsx";

function QuickAction({ to, icon: Icon, title, description, tone = "brand" }) {
  const color =
    tone === "orange"
      ? "bg-brand-50 text-brand-700"
      : "bg-brand-50 text-brand-700";
  return (
    <Link
      to={to}
      className="group flex min-h-24 items-center gap-4 rounded-2xl border border-stone-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card sm:p-5"
    >
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${color}`}
      >
        <Icon size={21} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold text-ink">{title}</span>
        <span className="mt-1 block text-sm leading-5 text-stone-500">
          {description}
        </span>
      </span>
      <ArrowRight
        className="shrink-0 text-ink-600 transition group-hover:translate-x-1 group-hover:text-brand-700"
        size={18}
        aria-hidden="true"
      />
    </Link>
  );
}

function QrCard({ restaurant }) {
  const qrUrl = "/api/restaurants/me/qr";
  const [state, setState] = useState("loading");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl;
    async function load() {
      try {
        const response = await fetch(qrUrl, { credentials: "include" });
        if (response.status === 401)
          throw new Error("Your session expired. Please sign in again.");
        if (!response.ok) {
          const detail = await response.json().catch(() => null);
          throw new Error(
            detail?.error || "QR code unavailable. Please try again.",
          );
        }
        const image = await response.blob();
        if (!image.type.includes("image/png"))
          throw new Error("The QR code image could not be displayed.");
        objectUrl = URL.createObjectURL(image);
        if (active) {
          setImageUrl(objectUrl);
          setState("ready");
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message);
          setState("error");
        }
      }
    }
    load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [qrUrl]);

  async function download() {
    if (!imageUrl || downloading) return;
    setDownloading(true);
    try {
      const anchor = document.createElement("a");
      anchor.href = imageUrl;
      anchor.download = `${restaurant.slug}-menuvo-qr.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      setError("Couldn’t download the QR code. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="qr-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Easy to share</p>
          <h2 id="qr-title" className="mt-1 font-display text-lg font-extrabold text-ink">
            Your menu QR code
          </h2>
          <p className="mt-1 text-sm leading-5 text-stone-500">
            Guests can scan to open your menu.
          </p>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <QrCode size={19} aria-hidden="true" />
        </span>
      </div>
      <div className="mt-5 grid min-h-[164px] place-items-center rounded-2xl bg-stone-50 p-4">
        {state === "loading" && (
          <img src={menuvoIcon} alt="Loading QR code" className="h-8 w-8 animate-pulse" role="status" />
        )}
        {state === "error" && (
          <div role="alert" className="text-center">
            <p className="text-sm text-rose-700">{error}</p>
            <button
              className="button-secondary mt-3"
              type="button"
              onClick={() => window.location.reload()}
            >
              Reload dashboard
            </button>
          </div>
        )}
        {state === "ready" && (
          <div className="flex flex-col items-center gap-3">
            <img src={menuvoLogo} alt="Menuvo" className="h-7 w-auto" />
            <img
              src={imageUrl}
              width="144"
              height="144"
              alt={`QR code for ${restaurant.name} menu`}
              className="h-36 w-36 rounded-lg bg-white"
            />
          </div>
        )}
      </div>
      <button
        type="button"
        className="button-secondary mt-4 w-full"
        onClick={download}
        disabled={state !== "ready" || downloading}
      >
        <ArrowDownToLine size={17} aria-hidden="true" />
        {downloading ? "Preparing download…" : "Download PNG"}
      </button>
      <p className="mt-2 text-center text-xs text-stone-500">
        Print it for your tables.
      </p>
    </section>
  );
}

export default function DashboardPage() {
  const { restaurant, acceptRestaurant } = useAuth();
  const [menuState, setMenuState] = useState("loading");
  const [menuError, setMenuError] = useState("");
  const [hasMenu, setHasMenu] = useState(false);
  const [menuCounts, setMenuCounts] = useState({ categories: 0, items: 0 });
  const [loadingRestaurant, setLoadingRestaurant] = useState(!restaurant);
  const [copyState, setCopyState] = useState("idle");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(restaurant?.name || "");
  const [nameError, setNameError] = useState("");
  const [savingName, setSavingName] = useState(false);

  const publicLink = useMemo(
    () =>
      restaurant?.slug
        ? `${window.location.origin}/r/${encodeURIComponent(restaurant.slug)}`
        : "",
    [restaurant?.slug],
  );

  useEffect(() => {
    let active = true;
    api("/api/restaurants/me")
      .then(({ restaurant: current }) => {
        if (active && current) {
          acceptRestaurant(current);
          setNameDraft(current.name);
        }
      })
      .catch((error) => {
        if (active)
          setNameError(
            error.message || "Restaurant details could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoadingRestaurant(false);
      });
    return () => {
      active = false;
    };
  }, [acceptRestaurant]);

  useEffect(() => {
    let active = true;
    api("/api/menu")
      .then(({ categories = [] }) => {
        if (!active) return;
        const items = categories.flatMap((category) => category.items || []);
        setMenuCounts({ categories: categories.length, items: items.length });
        setHasMenu(items.length > 0);
        setMenuState("ready");
      })
      .catch((error) => {
        if (active) {
          setMenuError(error.message || "Your menu could not be loaded.");
          setMenuState("error");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function copyLink() {
    if (!publicLink) return;
    try {
      await navigator.clipboard.writeText(publicLink);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2200);
    } catch {
      setCopyState("error");
      window.setTimeout(() => setCopyState("idle"), 3200);
    }
  }

  async function saveName(event) {
    event.preventDefault();
    const cleanName = nameDraft.trim();
    if (!cleanName) return setNameError("Enter your restaurant name.");
    if (cleanName.length > 120)
      return setNameError("Restaurant name must be 120 characters or fewer.");
    setSavingName(true);
    setNameError("");
    try {
      const { restaurant: updated } = await api("/api/restaurants/me", {
        method: "PATCH",
        body: { name: cleanName },
      });
      acceptRestaurant(updated);
      setNameDraft(updated.name);
      setEditingName(false);
    } catch (error) {
      setNameError(error.message || "Restaurant name could not be updated.");
    } finally {
      setSavingName(false);
    }
  }

  if (loadingRestaurant)
    return (
      <PageState
        loading
        title="Loading your restaurant"
        description="Getting your workspace ready."
      />
    );
  if (!restaurant)
    return (
      <PageState
        error
        title="Restaurant not found"
        description={nameError || "We could not load your restaurant profile."}
        action={
          <Link className="button-secondary" to="/onboarding/restaurant">
            Set up restaurant
          </Link>
        }
      />
    );

  const menuReady = menuState === "ready";
  const displayName = editingName ? nameDraft : restaurant.name;
  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <LayoutDashboard size={14} aria-hidden="true" /> Owner workspace
          </p>
          <h1 className="mt-2 break-words font-display text-3xl font-extrabold leading-tight tracking-[-0.045em] text-ink sm:text-4xl">
            Welcome to your dashboard.
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            A quick look at{" "}
            <span className="font-display font-bold text-ink">{restaurant.name}</span> and
            your menu.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1.5 text-xs font-bold text-brand-700">
          <span className="h-2 w-2 rounded-full bg-brand-500" /> Restaurant is
          live
        </span>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <section className="space-y-5">
          <article className="card overflow-hidden">
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: restaurant.brandColor || "#C2410C" }}
            />
            <div className="p-5 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <UtensilsCrossed size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="eyebrow">Your restaurant</p>
                  {editingName ? (
                    <form
                      onSubmit={saveName}
                      className="mt-1 flex flex-col gap-2 sm:flex-row"
                    >
                      <label className="sr-only" htmlFor="edit-restaurant-name">
                        Restaurant name
                      </label>
                      <input
                        id="edit-restaurant-name"
                        className="field min-w-0 flex-1"
                        value={nameDraft}
                        onChange={(event) => {
                          setNameDraft(event.target.value);
                          setNameError("");
                        }}
                        maxLength={120}
                        autoFocus
                        aria-invalid={Boolean(nameError)}
                        aria-describedby={
                          nameError ? "edit-name-error" : undefined
                        }
                      />
                      <button
                        className="button-primary"
                        type="submit"
                        disabled={savingName || !nameDraft.trim()}
                      >
                        {savingName ? "Saving…" : "Save name"}
                      </button>
                      <button
                        className="button-secondary"
                        type="button"
                        onClick={() => {
                          setNameDraft(restaurant.name);
                          setNameError("");
                          setEditingName(false);
                        }}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h2 className="break-words font-display text-xl font-extrabold tracking-tight text-ink">
                        {displayName}
                      </h2>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-bold text-stone-600 hover:bg-stone-100 hover:text-ink"
                        onClick={() => setEditingName(true)}
                        aria-label="Edit restaurant name"
                      >
                        <Pencil size={14} aria-hidden="true" /> Edit name
                      </button>
                    </div>
                  )}
                  {nameError && (
                    <p
                      id="edit-name-error"
                      role="alert"
                      className="mt-1 text-sm text-rose-700"
                    >
                      {nameError}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-stone-500">
                    Changing the display name won’t change your permanent link.
                  </p>
                </div>
              </div>
              <div className="mt-6 border-t border-stone-100 pt-5">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-stone-500">
                  Your public link
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <a
                    className="min-w-0 flex-1 break-all rounded-lg text-sm font-bold text-brand-700 underline decoration-brand-200 decoration-2 underline-offset-4 hover:text-brand-600"
                    href={publicLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {publicLink}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={copyLink}
                      className="button-secondary flex-1 sm:flex-none"
                      aria-label="Copy public restaurant link"
                    >
                      <span aria-live="polite">
                        {copyState === "copied" ? (
                          <ClipboardCheck size={17} aria-hidden="true" />
                        ) : (
                          <Clipboard size={17} aria-hidden="true" />
                        )}
                      </span>
                      {copyState === "copied" ? "Copied" : "Copy link"}
                    </button>
                    <a
                      className="button-secondary flex-1 sm:flex-none"
                      href={publicLink}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open public menu in a new tab"
                    >
                      <ExternalLink size={16} aria-hidden="true" />
                      <span className="sm:hidden">Open menu</span>
                      <span className="hidden sm:inline">Preview</span>
                    </a>
                  </div>
                </div>
                {copyState === "error" && (
                  <p role="alert" className="mt-2 text-xs text-rose-700">
                    Couldn’t copy automatically. Tap and hold the link to copy
                    it.
                  </p>
                )}
              </div>
            </div>
          </article>
          <LogoCard restaurant={restaurant} onUpdated={acceptRestaurant} />

          {menuReady && !hasMenu ? (
            <section
              className="relative overflow-hidden rounded-xl bg-ink-900 p-5 text-white sm:p-7"
              aria-labelledby="empty-menu-heading"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full border border-white/10"
              />
              <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-start">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-brand-100">
                  <Sparkles size={21} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-brand-100">
                    First things first
                  </p>
                  <h2
                    id="empty-menu-heading"
                    className="mt-1 font-display text-xl font-extrabold tracking-tight sm:text-2xl"
                  >
                    Let’s get your menu online.
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-white/75">
                    You’re one small step away from sharing your dishes with
                    guests.
                  </p>
                  <ol className="mt-4 grid gap-2 text-sm text-white/90 sm:grid-cols-2">
                    <li className="flex items-center gap-2">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold">
                        1
                      </span>
                      Take a photo of your menu
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold">
                        2
                      </span>
                      Review and save your dishes
                    </li>
                  </ol>
                  <Link
                    to="/menu/upload"
                    className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 font-display text-sm font-bold text-ink-900 transition hover:bg-ink-50"
                  >
                    Upload my menu <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          ) : menuReady ? (
            <section
              className="card p-5 sm:p-6"
              aria-labelledby="menu-status-heading"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <Check size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="eyebrow">You’re ready to serve</p>
                  <h2
                    id="menu-status-heading"
                    className="mt-1 font-display text-lg font-extrabold text-ink"
                  >
                    Your menu is looking good.
                  </h2>
                  <p className="mt-1 text-sm text-stone-500">
                    {menuCounts.categories}{" "}
                    {menuCounts.categories === 1 ? "category" : "categories"} ·{" "}
                    {menuCounts.items}{" "}
                    {menuCounts.items === 1 ? "dish" : "dishes"}
                  </p>
                </div>
                <Link
                  to="/menu/edit"
                  className="button-secondary w-full sm:w-auto"
                >
                  Edit menu <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </section>
          ) : menuState === "error" ? (
            <section
              className="rounded-2xl border border-rose-200 bg-rose-50 p-5"
              role="alert"
            >
              <h2 className="font-display font-bold text-rose-900">
                Menu status unavailable
              </h2>
              <p className="mt-1 text-sm leading-5 text-rose-800">
                {menuError}
              </p>
              <Link
                to="/menu/upload"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-rose-900 hover:bg-rose-100"
              >
                Continue to your menu{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          ) : (
            <section
              className="card flex min-h-24 items-center gap-3 p-5"
              role="status"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
              <p className="text-sm text-stone-600">Checking your menu…</p>
            </section>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickAction
              to="/menu/upload"
              icon={ArrowDownToLine}
              title="Upload menu"
              description="Add dishes from a menu photo."
            />
            <QuickAction
              to="/menu/edit"
              icon={Pencil}
              title="Edit menu"
              description="Update dishes and availability."
              
            />
          </div>
        </section>
        <div className="space-y-5">
          <QrCard restaurant={restaurant} />
          <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4">
            <p className="text-sm font-bold text-brand-900">A helpful tip</p>
            <p className="mt-1 text-sm leading-5 text-brand-800">
              Keep your public link handy. Guests can scan your QR code to view
              the latest menu.
            </p>
          </div>
        </div>
      </div>
      <LandingPageSection restaurant={restaurant} onUpdated={acceptRestaurant} />
    </div>
  );
}
