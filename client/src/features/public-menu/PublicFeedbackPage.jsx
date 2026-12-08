import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Star } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client.js";
import { PageState } from "../../components/PageState.jsx";
import { getContrastText } from "../../lib/hubHelpers.jsx";
import menuvoIcon from "../../assets/menuvo-icon.svg";

export default function PublicFeedbackPage() {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [state, setState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setState("loading");
    setLoadError("");
    api(`/api/public/restaurants/${encodeURIComponent(slug)}/page`)
      .then((result) => {
        if (!active) return;
        if (!result.restaurant?.page?.feedbackEnabled) {
          setState("not-found");
          return;
        }
        setRestaurant(result.restaurant);
        setState("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 404) {
          setState("not-found");
          return;
        }
        setLoadError(requestError.message || "Feedback form could not be loaded.");
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (state !== "ready" || !restaurant?.name) return undefined;
    document.title = `Feedback | ${restaurant.name}`;
    return () => {
      document.title = "Menuvo";
    };
  }, [state, restaurant?.name]);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanMessage = message.trim();
    if (cleanMessage.length < 3) {
      setSubmitError("Please write at least 3 characters of feedback.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const payload = {
        message: cleanMessage,
        ...(rating >= 1 && rating <= 5 ? { rating } : {}),
        ...(contact.trim() ? { contact: contact.trim() } : {}),
        ...(website ? { website } : {}),
      };
      await api(`/api/public/restaurants/${encodeURIComponent(slug)}/feedback`, {
        method: "POST",
        body: payload,
      });
      setSubmitted(true);
    } catch (requestError) {
      if (requestError.status === 429) {
        setSubmitError("You’ve sent several messages recently. Please try again later.");
      } else {
        setSubmitError(requestError.message || "Could not send your feedback. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "loading") {
    return <PageState loading title="Loading feedback form" description="Just a moment." />;
  }
  if (state === "not-found") {
    return <PageState title="Page not found" description="Feedback is not available for this restaurant." />;
  }
  if (state === "error") {
    return <PageState error title="Form unavailable" description={loadError} onRetry={load} />;
  }

  const accent = /^#[0-9a-f]{6}$/i.test(restaurant?.brandColor || "") ? restaurant.brandColor : "#C2410C";
  const accentText = getContrastText(accent);

  if (submitted) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-12 font-sans text-ink-900">
        <section className="card w-full max-w-md p-7 text-center sm:p-9">
          <span
            className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
            style={{ backgroundColor: accent, color: accentText }}
          >
            <CheckCircle2 size={26} aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-bold text-ink">Thank you for your feedback</h1>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Your message has been sent privately to {restaurant.name}.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to={`/r/${encodeURIComponent(slug)}`}
              className="flex min-h-12 items-center justify-center rounded-xl px-5 py-3 font-display text-sm font-bold"
              style={{ backgroundColor: accent, color: accentText }}
            >
              Back to {restaurant.name}
            </Link>
            <Link to={`/r/${encodeURIComponent(slug)}/menu`} className="button-secondary w-full">
              View menu
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-paper font-sans text-ink-900">
      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Link
          to={`/r/${encodeURIComponent(slug)}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-stone-600 hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to {restaurant.name}
        </Link>

        <section className="card mt-4 p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.15em]" style={{ color: accent }}>
            Private feedback
          </p>
          <h1 className="mt-1 break-words font-display text-2xl font-bold leading-[1.4] text-ink">
            Share feedback with {restaurant.name}
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-stone-600">
            Your note goes directly to the restaurant team.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate aria-busy={submitting}>
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="feedback-website">Website</label>
              <input
                id="feedback-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-bold text-ink">Rating (optional)</legend>
              <div className="flex items-center gap-1.5" role="group" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((value) => {
                  const selected = value <= rating;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating((current) => (current === value ? 0 : value))}
                      aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                      aria-pressed={rating === value}
                      className="grid h-11 w-11 place-items-center rounded-xl border border-ink-200 bg-white transition hover:bg-stone-50"
                    >
                      <Star
                        size={20}
                        className={selected ? "fill-amber-400 text-amber-500" : "text-stone-400"}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="feedback-message" className="text-sm font-bold text-ink">
                  Message
                </label>
                <span className="text-xs tabular-nums text-stone-500">
                  {message.length} / 1000
                </span>
              </div>
              <textarea
                id="feedback-message"
                className="field min-h-32 resize-y"
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setSubmitError("");
                }}
                maxLength={1000}
                placeholder="Tell us about your visit, a dish you loved, or what we can improve."
                required
              />
            </div>

            <div>
              <label htmlFor="feedback-contact" className="mb-1.5 block text-sm font-bold text-ink">
                Contact (optional)
              </label>
              <input
                id="feedback-contact"
                className="field"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                maxLength={100}
                placeholder="Phone or email if you’d like a reply"
              />
            </div>

            {submitError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || message.trim().length < 3}
              className="flex min-h-12 w-full items-center justify-center rounded-xl px-5 py-3 font-display text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-55"
              style={{ backgroundColor: accent, color: accentText }}
            >
              {submitting ? "Sending feedback…" : "Send feedback"}
            </button>
          </form>
        </section>
      </div>

      {import.meta.env.VITE_LANDING_URL && (
        <footer className="mx-auto w-full max-w-lg border-t border-stone-200 px-4 py-5 text-center text-xs text-stone-500">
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
