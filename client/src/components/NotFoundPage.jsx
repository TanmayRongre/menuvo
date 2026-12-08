import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import menuvoLogoPrimary from "../assets/menuvo-logo-primary.svg";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-5 py-12">
      <section className="card w-full max-w-md p-7 text-center sm:p-9">
        <img src={menuvoLogoPrimary} alt="Menuvo" className="mx-auto h-9 w-auto" />
        <p className="eyebrow mt-6">404 · Wrong turn</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">
          This page isn’t on the menu.
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-600">
          The link may have changed, or this page might not exist.
        </p>
        <Link to="/login" className="button-primary mt-6 w-full">
          <ArrowLeft size={16} aria-hidden="true" /> Back to Menuvo
        </Link>
      </section>
    </main>
  );
}
