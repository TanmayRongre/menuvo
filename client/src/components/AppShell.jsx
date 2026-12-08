import { Suspense, lazy, useEffect, useState } from "react";
import {
  CircleUserRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  MessageSquare,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import menuvoLogo from "../assets/menuvo-logo-primary.svg";
import menuvoIcon from "../assets/menuvo-icon.svg";
import { logoVariant } from "../lib/logoVariant.js";

const PageState = lazy(() =>
  import("./PageState.jsx").then((module) => ({ default: module.PageState })),
);

const navigation = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/menu/upload", label: "Upload menu", icon: Upload },
  { to: "/menu/edit", label: "Edit menu", icon: UtensilsCrossed },
  { to: "/feedback", label: "Feedback", icon: MessageSquare, hasUnread: true },
];

function NavigationLink({ item, unreadCount = 0, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition ${isActive ? "bg-brand-50 text-brand-700" : "text-ink-600 hover:bg-stone-100 hover:text-ink-900"}`
      }
    >
      <Icon aria-hidden="true" size={18} strokeWidth={1.9} />
      <span className="flex-1">{item.label}</span>
      {item.hasUnread && unreadCount > 0 && (
        <span className="rounded-full bg-brand-700 px-2 py-0.5 text-xs font-bold text-white">
          {unreadCount}
        </span>
      )}
    </NavLink>
  );
}

export default function AppShell() {
  const { user, restaurant, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    api("/api/feedback?limit=1")
      .then((data) => {
        if (active) setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      navigate("/login", { replace: true, state: { notice: error.message } });
    } finally {
      setSigningOut(false);
      setMobileOpen(false);
    }
  }

  const sidebar = (
    <>
      <div className="flex items-center justify-between border-b border-stone-200 px-5 py-5">
        <Link
          to="/dashboard"
          aria-label="Menuvo dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl"
        >
          <img src={menuvoLogo} alt="Menuvo" className="h-8 w-auto" />
        </Link>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl text-ink-600 hover:bg-stone-100 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        >
          <X size={20} />
        </button>
      </div>
      <div className="px-4 pt-6">
        <p className="eyebrow mb-3 px-4">Workspace</p>
        <nav className="grid gap-1" aria-label="Owner navigation">
          {navigation.map((item) => (
            <NavigationLink
              key={item.to}
              item={item}
              unreadCount={unreadCount}
              onNavigate={() => setMobileOpen(false)}
            />
          ))}
        </nav>
      </div>
      <div className="mt-auto p-4">
        <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-stone-50 p-3">
          {restaurant?.logoUrl && (
            <img
              src={logoVariant(restaurant.logoUrl, 64)}
              width="32"
              height="32"
              alt=""
              className="h-8 w-8 shrink-0 rounded-full border border-ink-200 object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">
              {restaurant?.name || "Your restaurant"}
            </p>
            <p className="mt-0.5 truncate text-xs text-stone-500">
              menuvo.com/r/{restaurant?.slug || "your-link"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl px-3 py-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">
            <CircleUserRound aria-hidden="true" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">
              {user?.name || "Restaurant owner"}
            </p>
            <p className="truncate text-xs text-stone-500">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-sm font-semibold text-stone-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
          aria-label="Log out"
        >
          <LogOut aria-hidden="true" size={18} />
          {signingOut ? "Signing out…" : "Log out"}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-stone-200 bg-white lg:flex">
        {sidebar}
      </aside>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link to="/dashboard" className="flex shrink-0 items-center gap-2.5 rounded-lg">
            <picture className="block h-8">
              <source media="(max-width: 359px)" srcSet={menuvoIcon} />
              <img src={menuvoLogo} alt="Menuvo" className="app-shell-wordmark h-8 w-auto" />
            </picture>
          </Link>
          {restaurant?.logoUrl && (
            <div className="hidden min-w-0 items-center gap-2 border-l border-stone-200 pl-2.5 min-[420px]:flex">
              <img
                src={logoVariant(restaurant.logoUrl, 48)}
                width="24"
                height="24"
                alt=""
                className="h-6 w-6 shrink-0 rounded-full border border-ink-200 object-cover"
              />
              <span className="truncate text-xs font-semibold text-ink-600">
                {restaurant.name}
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-stone-100"
          aria-label="Open navigation"
        >
          <MenuIcon size={22} />
        </button>
      </header>
      {mobileOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-30 bg-ink/35 lg:hidden"
            aria-label="Close navigation overlay"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-40 flex w-[min(88vw,300px)] flex-col border-r border-stone-200 bg-white shadow-2xl lg:hidden">
            {sidebar}
          </aside>
        </>
      )}
      <div className="min-w-0 lg:col-start-2">
        <main className="mx-auto min-h-[calc(100vh-4rem)] w-full max-w-6xl px-4 py-6 sm:px-7 sm:py-9 lg:px-10 lg:py-10">
          <Suspense
            fallback={
              <PageState
                loading
                title="Opening your workspace"
                description="Your page is on its way."
              />
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
