import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Info, MessageSquare, Star, UtensilsCrossed } from "lucide-react";
import { api } from "../../api/client.js";
import { getContrastText, PlatformIcon, SOCIAL_PLATFORMS, validateHubUrl } from "../../lib/hubHelpers.jsx";

function buildSocialMap(links = []) {
  const map = {};
  for (const platform of SOCIAL_PLATFORMS) map[platform.key] = "";
  for (const link of links) {
    if (link?.platform && map[link.platform] !== undefined) map[link.platform] = link.url || "";
  }
  return map;
}

export function LandingPageSection({ restaurant, onUpdated }) {
  const [landingEnabled, setLandingEnabled] = useState(Boolean(restaurant?.page?.landingEnabled));
  const [googleReviewUrl, setGoogleReviewUrl] = useState(restaurant?.page?.googleReviewUrl || "");
  const [feedbackEnabled, setFeedbackEnabled] = useState(Boolean(restaurant?.page?.feedbackEnabled));
  const [socialMap, setSocialMap] = useState(() => buildSocialMap(restaurant?.page?.socialLinks));
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    setLandingEnabled(Boolean(restaurant?.page?.landingEnabled));
    setGoogleReviewUrl(restaurant?.page?.googleReviewUrl || "");
    setFeedbackEnabled(Boolean(restaurant?.page?.feedbackEnabled));
    setSocialMap(buildSocialMap(restaurant?.page?.socialLinks));
  }, [restaurant]);

  const googleValidation = useMemo(() => validateHubUrl(googleReviewUrl, "google"), [googleReviewUrl]);
  const socialValidations = useMemo(() => {
    const result = {};
    for (const { key } of SOCIAL_PLATFORMS) result[key] = validateHubUrl(socialMap[key], key);
    return result;
  }, [socialMap]);

  const hasValidationErrors = !googleValidation.valid || Object.values(socialValidations).some((v) => !v.valid);

  const previewLinks = useMemo(
    () =>
      SOCIAL_PLATFORMS.map(({ key, label }) => ({
        key,
        label,
        url: socialValidations[key]?.valid ? socialValidations[key].normalized : "",
      })).filter((entry) => Boolean(entry.url)),
    [socialValidations],
  );

  const accent = /^#[0-9a-f]{6}$/i.test(restaurant?.brandColor || "") ? restaurant.brandColor : "#C2410C";
  const accentText = getContrastText(accent);

  async function handleSave(event) {
    event.preventDefault();
    if (hasValidationErrors) return;
    setSaving(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const socialLinks = SOCIAL_PLATFORMS.map(({ key }) => ({
        platform: key,
        url: socialValidations[key].normalized,
      })).filter((item) => item.url);

      const { restaurant: updated } = await api("/api/restaurants/me", {
        method: "PATCH",
        body: {
          page: {
            landingEnabled,
            googleReviewUrl: googleValidation.normalized,
            socialLinks,
            feedbackEnabled,
          },
        },
      });
      onUpdated(updated);
      setSaveMessage("Landing page settings saved.");
    } catch (error) {
      setSaveError(error.message || "Could not save landing page settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card p-5 sm:p-7" aria-labelledby="landing-page-heading">
      <div className="flex flex-col gap-1">
        <p className="eyebrow">QR link hub</p>
        <h2 id="landing-page-heading" className="font-display text-xl font-extrabold text-ink">
          Landing page
        </h2>
        <p className="text-sm text-stone-600">
          Choose what customers see first when they scan your QR code.
        </p>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={handleSave} className="space-y-5" noValidate>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 bg-ink-50 p-4">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 rounded border-stone-300 text-brand-700 focus:ring-brand-500"
              checked={landingEnabled}
              onChange={(event) => {
                setLandingEnabled(event.target.checked);
                setSaveMessage("");
                setSaveError("");
              }}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink">
                Show a landing page when customers scan
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-stone-600">
                When off, scanning your QR code opens your menu directly.
              </span>
            </span>
          </label>

          <div>
            <label htmlFor="hub-google-review" className="mb-1.5 block text-sm font-bold text-ink">
              Google review link
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="hub-google-review"
                className="field min-w-0 flex-1"
                value={googleReviewUrl}
                onChange={(event) => {
                  setGoogleReviewUrl(event.target.value);
                  setSaveMessage("");
                  setSaveError("");
                }}
                maxLength={300}
                placeholder="https://g.page/r/your-place/review"
                aria-invalid={!googleValidation.valid}
              />
              <a
                href={googleValidation.valid && googleValidation.normalized ? googleValidation.normalized : undefined}
                target="_blank"
                rel="noopener noreferrer nofollow"
                aria-disabled={!googleValidation.valid || !googleValidation.normalized}
                className={`button-secondary shrink-0 ${!googleValidation.valid || !googleValidation.normalized ? "pointer-events-none opacity-50" : ""}`}
              >
                <ExternalLink size={16} aria-hidden="true" />
                Test link
              </a>
            </div>
            {!googleValidation.valid && (
              <p className="mt-1 text-xs font-medium text-rose-700" role="alert">
                {googleValidation.error}
              </p>
            )}
            <p className="mt-1.5 text-xs leading-5 text-stone-500">
              How to find it: open your Google Business Profile, tap &ldquo;Get more reviews&rdquo;, and copy the link.
            </p>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-ink">Profile links</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {SOCIAL_PLATFORMS.map(({ key, label, placeholder }) => {
                const validation = socialValidations[key];
                return (
                  <div key={key}>
                    <label htmlFor={`hub-social-${key}`} className="mb-1 block text-xs font-bold text-ink-600">
                      {label}
                    </label>
                    <input
                      id={`hub-social-${key}`}
                      className="field"
                      value={socialMap[key]}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setSocialMap((current) => ({ ...current, [key]: nextValue }));
                        setSaveMessage("");
                        setSaveError("");
                      }}
                      maxLength={300}
                      placeholder={placeholder}
                      aria-invalid={!validation.valid}
                    />
                    {!validation.valid && (
                      <p className="mt-1 text-xs font-medium text-rose-700" role="alert">
                        {validation.error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 bg-ink-50 p-4">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 rounded border-stone-300 text-brand-700 focus:ring-brand-500"
              checked={feedbackEnabled}
              onChange={(event) => {
                setFeedbackEnabled(event.target.checked);
                setSaveMessage("");
                setSaveError("");
              }}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink">
                Collect private feedback
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-stone-600">
                Adds a &ldquo;Send feedback&rdquo; button on your landing page that opens a private form.
              </span>
            </span>
          </label>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-950">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              <strong>Google review policy:</strong> &ldquo;Rate us on Google&rdquo; and &ldquo;Send feedback&rdquo; are always shown as two independent buttons. Never filter customers by rating before showing the Google link or offer rewards/discounts for reviews.
            </p>
          </div>

          {saveError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {saveError}
            </p>
          )}
          {saveMessage && (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              <Check size={16} aria-hidden="true" />
              {saveMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || hasValidationErrors}
            className="button-primary"
          >
            {saving ? "Saving settings…" : "Save landing page"}
          </button>
        </form>

        <aside aria-label="Live landing page preview" className="flex flex-col items-center">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-stone-500">
            Live preview
          </p>
          <div className="w-full max-w-[290px] rounded-[28px] border-4 border-ink-900 bg-ink-50 p-4 shadow-card">
            <div className="flex flex-col items-center py-4 text-center">
              {restaurant?.logoUrl ? (
                <img
                  src={restaurant.logoUrl}
                  alt=""
                  className="h-14 w-14 rounded-full border border-ink-200 object-cover"
                />
              ) : (
                <span
                  className="grid h-14 w-14 place-items-center rounded-full font-display text-xl font-bold"
                  style={{ backgroundColor: accent, color: accentText }}
                >
                  {(restaurant?.name || "M").trim().charAt(0).toUpperCase()}
                </span>
              )}
              <p className="mt-3 break-words font-display text-lg font-bold text-ink">
                {restaurant?.name || "Your restaurant"}
              </p>
            </div>

            <div className="mt-2 space-y-2.5">
              <div
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm font-bold"
                style={{ backgroundColor: accent, color: accentText }}
              >
                <UtensilsCrossed size={17} aria-hidden="true" />
                View menu
              </div>
              {googleValidation.valid && googleValidation.normalized && (
                <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm font-bold text-ink">
                  <Star size={17} aria-hidden="true" />
                  Rate us on Google
                </div>
              )}
              {feedbackEnabled && (
                <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm font-bold text-ink">
                  <MessageSquare size={17} aria-hidden="true" />
                  Send feedback
                </div>
              )}
            </div>

            {previewLinks.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {previewLinks.map(({ key, label }) => (
                  <span
                    key={key}
                    title={label}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-ink-200 bg-white text-ink"
                  >
                    <PlatformIcon platform={key} size={18} />
                  </span>
                ))}
              </div>
            )}

            <p className="mt-5 text-center text-[11px] text-stone-400">
              {landingEnabled ? "Shown when customers scan QR" : "Hub is off (menu opens directly)"}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
