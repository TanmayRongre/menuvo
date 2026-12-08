import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { MessageSquare, Star, UtensilsCrossed } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client.js";
import { PageState } from "../../components/PageState.jsx";
import { getContrastText, PlatformIcon, SOCIAL_PLATFORMS } from "../../lib/hubHelpers.jsx";
import { logoVariant } from "../../lib/logoVariant.js";
import menuvoIcon from "../../assets/menuvo-icon.svg";

const PublicMenuPage = lazy(() => import("./PublicMenuPage.jsx"));

export default function PublicHubPage() {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    let active = true;
    setState("loading");
    setError("");
    api(`/api/public/restaurants/${encodeURIComponent(slug)}/page`)
      .then((result) => {
        if (!active) return;
        setRestaurant(result.restaurant);
        setState("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 404) {
          setState("not-found");
          return;
        }
        setError(requestError.message || "This page could not be loaded.");
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (state !== "ready" || !restaurant?.page?.landingEnabled || !restaurant?.name) return undefined;
    const ogImage = restaurant.logoUrl ? logoVariant(restaurant.logoUrl, 512) : "/menuvo-avatar-512.png";
    document.title = restaurant.name;
    document.querySelector('meta[name="description"]')?.setAttribute("content", `${restaurant.name} links and menu`);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", restaurant.name);
    document.querySelector('meta[property="og:image"]')?.setAttribute("content", ogImage);
    return () => {
      document.title = "Menuvo";
      document.querySelector('meta[name="description"]')?.setAttribute("content", "Turn your paper menu into a digital QR menu in minutes.");
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", "Menuvo");
      document.querySelector('meta[property="og:image"]')?.setAttribute("content", "/menuvo-avatar-512.png");
    };
  }, [state, restaurant]);

  if (state === "loading") {
    return <PageState loading title="Opening restaurant page" description="Getting things ready." />;
  }
  if (state === "not-found") {
    return <PageState title="Restaurant not found" description="This restaurant link may be incorrect or no longer available." />;
  }
  if (state === "error") {
    return <PageState error title="Page unavailable" description={error} onRetry={load} />;
  }

  const page = restaurant?.page || {};
  if (!page.landingEnabled) {
    return (
      <Suspense fallback={<PageState loading title="Loading the menu" description="Getting the restaurant menu ready." />}>
        <PublicMenuPage />
      </Suspense>
    );
  }

  const accent = /^#[0-9a-f]{6}$/i.test(restaurant?.brandColor || "") ? restaurant.brandColor : "#C2410C";
  const accentText = getContrastText(accent);
  const initial = (restaurant?.name || "M").trim().charAt(0).toUpperCase();
  const socialLinks = (page.socialLinks || []).filter((item) => item?.url);
  const labelMap = Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p.key, p.label]));

  return (
    <main className="flex min-h-screen flex-col bg-paper font-sans text-ink-900">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <header className="flex flex-col items-center text-center">
          {restaurant.logoUrl ? (
            <img
              src={logoVariant(restaurant.logoUrl, 160)}
              width="80"
              height="80"
              alt={restaurant.name}
              loading="eager"
              className="h-20 w-20 rounded-full border border-stone-200 object-cover shadow-sm"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-20 w-20 place-items-center rounded-full font-display text-3xl font-bold shadow-sm"
              style={{ backgroundColor: accent, color: accentText }}
            >
              {initial}
            </span>
          )}
          <h1 className="mt-4 break-words font-display text-2xl font-bold leading-[1.4] tracking-tight text-ink sm:text-3xl">
            {restaurant.name}
          </h1>
        </header>

        <nav className="mt-8 space-y-3" aria-label="Restaurant links">
          <Link
            to={`/r/${encodeURIComponent(slug)}/menu`}
            className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 font-display text-base font-bold shadow-card transition hover:opacity-95"
            style={{ backgroundColor: accent, color: accentText }}
          >
            <UtensilsCrossed size={20} aria-hidden="true" />
            View menu
          </Link>

          {page.googleReviewUrl && (
            <a
              href={page.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-bold text-ink transition hover:bg-stone-50"
            >
              <Star size={18} aria-hidden="true" />
              Rate us on Google
            </a>
          )}

          {page.feedbackEnabled && (
            <Link
              to={`/r/${encodeURIComponent(slug)}/feedback`}
              className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-bold text-ink transition hover:bg-stone-50"
            >
              <MessageSquare size={18} aria-hidden="true" />
              Send feedback
            </Link>
          )}
        </nav>

        {socialLinks.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3" aria-label="Social and website links">
            {socialLinks.map(({ platform, url }) => {
              const label = labelMap[platform] || platform;
              return (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={label}
                  title={label}
                  className="grid h-12 w-12 place-items-center rounded-xl border border-ink-200 bg-white text-ink transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                >
                  <PlatformIcon platform={platform} size={20} />
                </a>
              );
            })}
          </div>
        )}
      </div>

      {import.meta.env.VITE_LANDING_URL && (
        <footer className="mx-auto w-full max-w-md border-t border-stone-200 px-4 py-5 text-center text-xs text-stone-500">
          <a
            href={import.meta.env.VITE_LANDING_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded underline decoration-ink-200 underline-offset-2 hover:text-ink-900"
          >
            <img src={menuvoIcon} alt="" className="h-4 w-4" />
            Powered by Menuvo
          </a>
        </footer>
      )}
    </main>
  );
}
