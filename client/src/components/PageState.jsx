import menuvoIcon from "../assets/menuvo-icon.svg";
import { RefreshCw } from "lucide-react";

export function PageState({
  loading = false,
  error = false,
  title,
  description,
  onRetry,
  action,
  children,
}) {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-paper px-5 py-12">
      <section
        className="w-full max-w-md text-center"
        aria-live={loading ? "polite" : undefined}
      >
        <span
          className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${error ? "bg-rose-50 text-rose-700" : "bg-brand-50 text-brand-700"}`}
        >
          <img src={menuvoIcon} alt="" className={`h-7 w-7 ${loading ? "animate-pulse" : ""}`} />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">
          {title}
        </h1>
        {description && (
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-600">
            {description}
          </p>
        )}
        {children}
        {onRetry && (
          <button
            type="button"
            className="button-secondary mx-auto mt-6"
            onClick={onRetry}
          >
            <RefreshCw size={16} aria-hidden="true" /> Try again
          </button>
        )}
        {action && <div className="mt-6">{action}</div>}
      </section>
    </main>
  );
}
