import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  CircleAlert,
  Link2,
  LockKeyhole,
  Palette,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuth } from "../../auth/AuthProvider.jsx";
import menuvoLogo from "../../assets/menuvo-logo-primary.svg";

const colorPresets = [
  { name: "Terracotta", value: "#C2410C" },
  { name: "Indigo", value: "#5554a6" },
  { name: "Chilli", value: "#c23d46" },
  { name: "Saffron", value: "#b77712" },
  { name: "Cocoa", value: "#775448" },
  { name: "Slate", value: "#4B5563" },
];

function BrandMark({ color }) {
  return (
    <span
      className="grid h-12 w-12 place-items-center rounded-2xl text-white shadow-sm"
      style={{ backgroundColor: color }}
    >
      <ChefHat aria-hidden="true" size={23} />
    </span>
  );
}

export default function CreateRestaurantPage() {
  const navigate = useNavigate();
  const { acceptRestaurant, user } = useAuth();
  const [name, setName] = useState("");
  const [brandColor, setBrandColor] = useState("#C2410C");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdRestaurant, setCreatedRestaurant] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return setError("Add your restaurant name to continue.");
    if (cleanName.length > 120)
      return setError("Restaurant name must be 120 characters or fewer.");
    setError("");
    setSubmitting(true);
    try {
      const { restaurant } = await api("/api/restaurants", {
        method: "POST",
        body: { name: cleanName, brandColor },
      });
      acceptRestaurant(restaurant);
      setCreatedRestaurant(restaurant);
    } catch (requestError) {
      setError(
        requestError.message ||
          "We couldn’t create your restaurant. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (createdRestaurant) {
    const publicLink = `${window.location.origin}/r/${createdRestaurant.slug}`;
    return (
      <main className="flex min-h-[calc(100vh-7rem)] items-center justify-center py-5 sm:py-10">
        <section className="card w-full max-w-xl overflow-hidden">
          <div
            className="h-2 w-full bg-brand-600"
            style={{ backgroundColor: createdRestaurant.brandColor }}
          />
          <div className="p-6 sm:p-9">
            <div className="flex items-center gap-3">
              <BrandMark color={createdRestaurant.brandColor} />
              <div>
                <p className="eyebrow">You’re all set</p>
                <p className="mt-0.5 font-bold text-ink">
                  {createdRestaurant.name}
                </p>
              </div>
            </div>
            <h1 className="mt-7 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Your restaurant has a home.
            </h1>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Share this link with guests to give them a quick look at your
              menu.
            </p>
            <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-700">
                <Link2 size={15} aria-hidden="true" /> Your permanent restaurant
                link
              </div>
              <p className="mt-2 break-all text-base font-bold text-ink">
                {publicLink}
              </p>
              <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-amber-800">
                <LockKeyhole
                  className="mt-0.5 shrink-0"
                  size={14}
                  aria-hidden="true"
                />{" "}
                Your restaurant URL is permanent and cannot be changed later.
              </p>
            </div>
            <button
              type="button"
              className="button-primary mt-6 w-full"
              onClick={() => navigate("/dashboard", { replace: true })}
            >
              Go to my dashboard <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-6xl items-center justify-center py-5 sm:py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-stone-200/80 bg-white shadow-card lg:grid-cols-[1fr_0.85fr]">
        <section className="p-6 sm:p-9 lg:p-12">
          <div className="mb-5 flex justify-center sm:justify-start">
            <Link to="/dashboard" aria-label="Menuvo dashboard">
              <img src={menuvoLogo} alt="Menuvo" className="h-10 w-auto" />
            </Link>
          </div>
          <Link
            to="/signup"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-stone-500 hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back
          </Link>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
            <Sparkles size={14} aria-hidden="true" /> Step 1 of 1
          </div>
          <h1 className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-[-0.045em] text-ink sm:text-4xl">
            Tell us about your place.
          </h1>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Make it yours. Your colors and name will welcome guests to your
            online menu.
          </p>
          {error && (
            <p
              role="alert"
              className="mt-6 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-800"
            >
              <CircleAlert
                className="mt-0.5 shrink-0"
                size={17}
                aria-hidden="true"
              />
              {error}
            </p>
          )}
          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-6"
            noValidate
            aria-busy={submitting}
          >
            <div>
              <label
                htmlFor="restaurant-name"
                className="mb-1.5 block text-sm font-bold text-ink"
              >
                Restaurant name
              </label>
              <input
                id="restaurant-name"
                className="field"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError("");
                }}
                autoComplete="organization"
                maxLength={120}
                placeholder="e.g. The Green Kitchen"
                required
                aria-describedby="restaurant-name-help"
              />
              <p
                id="restaurant-name-help"
                className="mt-1.5 text-xs text-stone-500"
              >
                Use the name your guests know you by.
              </p>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-bold text-ink">
                Brand color
              </legend>
              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Choose a brand color"
              >
                {colorPresets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    role="radio"
                    aria-checked={brandColor === preset.value}
                    aria-label={`${preset.name}${brandColor === preset.value ? ", selected" : ""}`}
                    onClick={() => setBrandColor(preset.value)}
                    className="grid h-12 w-12 place-items-center rounded-2xl border-2 transition hover:scale-105"
                    style={{
                      backgroundColor: preset.value,
                      borderColor:
                        brandColor === preset.value ? "#18231f" : "transparent",
                    }}
                  >
                    {brandColor === preset.value && (
                      <Check size={19} className="text-white" strokeWidth={3} />
                    )}
                  </button>
                ))}
                <label
                  htmlFor="custom-brand-color"
                  className="grid h-12 w-12 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-stone-300 bg-white text-stone-500 transition hover:border-stone-500"
                  title="Choose custom brand color"
                >
                  <Palette size={19} aria-hidden="true" />
                </label>
                <input
                  id="custom-brand-color"
                  className="sr-only"
                  type="color"
                  value={brandColor}
                  onChange={(event) => setBrandColor(event.target.value)}
                  aria-label="Choose a custom brand color"
                />
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-stone-50 p-3">
                <BrandMark color={brandColor} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">
                    Your menu, your look
                  </p>
                  <p className="text-xs text-stone-500">Color preview</p>
                </div>
                <span
                  className="ml-auto rounded-lg px-3 py-2 text-xs font-bold text-white"
                  style={{ backgroundColor: brandColor }}
                >
                  Preview
                </span>
              </div>
            </fieldset>
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950">
              <LockKeyhole
                className="mt-0.5 shrink-0"
                size={17}
                aria-hidden="true"
              />
              <p className="text-xs leading-5">
                <strong>Your restaurant link is permanent.</strong> It’s created
                from your restaurant name and cannot be changed later.
              </p>
            </div>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="button-primary w-full"
            >
              {submitting
                ? "Setting up your restaurant…"
                : "Create my restaurant"}
              {!submitting && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
        </section>
        <aside className="relative hidden overflow-hidden bg-brand-800 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
          <div
            aria-hidden="true"
            className="absolute -right-36 -top-32 h-96 w-96 rounded-full border border-white/[0.08]"
          />
          <div className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white/80">
            <Check size={14} className="text-brand-100" aria-hidden="true" /> A
            few details to get started
          </div>
          <div className="relative z-10 py-10">
            <span className="grid h-16 w-16 place-items-center rounded-[22px] border border-white/15 bg-white/10">
              <ChefHat size={30} aria-hidden="true" />
            </span>
            <h2 className="mt-7 font-display text-4xl font-extrabold leading-tight tracking-[-0.05em]">
              A menu that feels like yours.
            </h2>
            <p className="mt-4 leading-7 text-white/70">
              Choose a name and a color. We’ll take care of the link, so guests
              can find your menu in a snap.
            </p>
          </div>
          <p className="relative z-10 text-xs text-white/45">
            Signed in as {user?.name || "restaurant owner"}
          </p>
        </aside>
      </div>
    </main>
  );
}
