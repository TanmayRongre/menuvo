import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChefHat,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuth } from "../../auth/AuthProvider.jsx";
import menuvoLogo from "../../assets/menuvo-logo-primary.svg";

function AuthFrame({ mode, children }) {
  const signup = mode === "signup";
  return (
    <main className="relative min-h-screen overflow-hidden bg-paper lg:grid lg:grid-cols-[1fr_0.95fr]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-brand-100/70 blur-3xl lg:hidden"
      />
      <section className="relative flex min-h-screen flex-col px-5 py-5 sm:px-8 sm:py-7 lg:px-12 xl:px-20">
        <Link to="/login" className="mx-auto w-fit rounded-xl lg:mx-0">
          <img src={menuvoLogo} alt="Menuvo" className="h-10 w-auto" />
        </Link>
        <div className="mx-auto flex w-full max-w-[410px] flex-1 flex-col justify-center py-10">
          <div className="mb-7 inline-flex w-fit items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
            <Sparkles aria-hidden="true" size={14} /> Your menu, made simple
          </div>
          <h1 className="font-display text-[2.4rem] font-extrabold leading-[1.08] tracking-[-0.055em] text-ink sm:text-5xl">
            {signup
              ? "Your tableside menu starts here."
              : "Welcome back to your kitchen."}
          </h1>
          <p className="mt-3 text-[15px] leading-6 text-stone-600">
            {signup
              ? "Create your free owner account and bring your menu online."
              : "Sign in to update your menu and keep your guests in the know."}
          </p>
          <div className="mt-8">{children}</div>
          <p className="mt-7 text-center text-sm text-stone-600">
            {signup ? "Already have an account?" : "New to Menuvo?"}{" "}
            <Link
              to={signup ? "/login" : "/signup"}
              className="rounded font-bold text-brand-700 underline decoration-brand-200 decoration-2 underline-offset-4 hover:text-brand-800"
            >
              {signup ? "Log in" : "Create an account"}
            </Link>
          </p>
          <Link
            to="/"
            className="mx-auto mt-8 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-stone-500 hover:text-ink"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back to home
          </Link>
        </div>
        <p className="pb-2 text-center text-xs text-stone-400">
          Made with care for the people who feed us.
        </p>
      </section>
      <aside className="relative hidden overflow-hidden bg-brand-800 px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div
          aria-hidden="true"
          className="absolute -right-36 -top-36 h-[34rem] w-[34rem] rounded-full border border-white/[0.09]"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-48 -left-40 h-[38rem] w-[38rem] rounded-full border border-white/[0.08]"
        />
        <div className="relative z-10 flex items-center gap-2 text-sm font-semibold text-white/75">
          <span className="h-2 w-2 rounded-full bg-brand-400" /> A little less
          admin. A lot more hospitality.
        </div>
        <div className="relative z-10 mx-auto w-full max-w-md py-12">
          <span className="grid h-16 w-16 place-items-center rounded-[22px] border border-white/15 bg-white/10">
            <ChefHat aria-hidden="true" size={31} />
          </span>
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.18em] text-brand-100">
            A better kind of menu
          </p>
          <h2 className="mt-3 font-display text-5xl font-extrabold leading-[1.08] tracking-[-0.055em]">
            More time for the things that matter.
          </h2>
          <p className="mt-5 max-w-sm text-base leading-7 text-white/70">
            One tidy place to keep your dishes up to date and easy for every
            guest to discover.
          </p>
          <div className="mt-9 flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-brand-400" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
          </div>
        </div>
        <p className="relative z-10 text-xs text-white/45">
          A warm welcome, every time.
        </p>
      </aside>
    </main>
  );
}

export default function AuthPage({
  mode = "login",
  navigate,
  nextPath,
  notice = "",
}) {
  const signup = mode === "signup";
  const { acceptSession } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(notice);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setServerError("");
  }

  function validate() {
    const next = {};
    if (signup && !form.name.trim()) next.name = "Enter your name.";
    if (!form.email.trim()) next.email = "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    if (!form.password) next.password = "Enter your password.";
    else if (signup && form.password.length < 8)
      next.password = "Use at least 8 characters.";
    else if (form.password.length > 128)
      next.password = "Password must be 128 characters or fewer.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setServerError("");
    try {
      const payload = signup
        ? {
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
          }
        : { email: form.email.trim().toLowerCase(), password: form.password };
      const { user } = await api(`/api/auth/${signup ? "signup" : "login"}`, {
        method: "POST",
        body: payload,
      });
      const restaurant = await acceptSession(user);
      if (restaurant) {
        const safeNext =
          nextPath?.startsWith("/") &&
          !nextPath.startsWith("//") &&
          !["/login", "/signup"].includes(nextPath)
            ? nextPath
            : "/dashboard";
        navigate(safeNext, { replace: true });
      } else {
        navigate("/onboarding/restaurant", { replace: true });
      }
    } catch (error) {
      setServerError(
        error.message || "We couldn’t sign you in. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame mode={mode}>
      <form
        className="space-y-4"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={submitting}
      >
        {serverError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-800"
          >
            {serverError}
          </p>
        )}
        {signup && (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Your name
            </label>
            <div className="relative">
              <UserRound
                aria-hidden="true"
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                id="auth-name"
                className="field pl-11"
                autoComplete="name"
                name="name"
                value={form.name}
                onChange={updateField}
                maxLength={100}
                placeholder="e.g. Aanya Sharma"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "auth-name-error" : undefined}
              />
              {errors.name && (
                <p id="auth-name-error" className="mt-1 text-sm text-rose-700">
                  {errors.name}
                </p>
              )}
            </div>
          </div>
        )}
        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-semibold text-ink"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              aria-hidden="true"
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="auth-email"
              className="field pl-11"
              type="email"
              autoComplete="email"
              name="email"
              value={form.email}
              onChange={updateField}
              maxLength={254}
              placeholder="you@restaurant.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
            />
            {errors.email && (
              <p id="auth-email-error" className="mt-1 text-sm text-rose-700">
                {errors.email}
              </p>
            )}
          </div>
        </div>
        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-sm font-semibold text-ink"
          >
            Password
            {signup && (
              <span className="font-normal text-stone-500">
                {" "}
                · at least 8 characters
              </span>
            )}
          </label>
          <div className="relative">
            <LockKeyhole
              aria-hidden="true"
              size={17}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              id="auth-password"
              className="field pl-11 pr-12"
              type={showPassword ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              name="password"
              value={form.password}
              onChange={updateField}
              maxLength={128}
              placeholder={signup ? "Create a password" : "Enter your password"}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "auth-password-error" : undefined
              }
            />
            <button
              type="button"
              className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-ink"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && (
            <p id="auth-password-error" className="mt-1 text-sm text-rose-700">
              {errors.password}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="button-primary mt-2 w-full"
        >
          {submitting
            ? "Please wait…"
            : signup
              ? "Create my account"
              : "Log in"}
          {!submitting && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>
      <p className="mt-4 text-center text-xs leading-5 text-stone-500">
        By continuing, you agree to use Menuvo to manage your restaurant menu
        responsibly.
      </p>
    </AuthFrame>
  );
}
