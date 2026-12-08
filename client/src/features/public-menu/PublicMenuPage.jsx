import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client.js";
import { PageState } from "../../components/PageState.jsx";
import { logoVariant } from "../../lib/logoVariant.js";
import menuvoIcon from "../../assets/menuvo-icon.svg";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export default function PublicMenuPage() {
  const { slug } = useParams();
  const [menu, setMenu] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");

  useEffect(() => {
    let active = true;
    setState("loading"); setError("");
    api(`/api/public/restaurants/${encodeURIComponent(slug)}/menu`)
      .then((result) => { if (active) { setMenu(result); setState("ready"); } })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 404) { setState("not-found"); return; }
        setError(requestError.message || "This menu could not be loaded."); setState("error");
      });
    return () => { active = false; };
  }, [slug]);

  function load() {
    setState("loading"); setError("");
    api(`/api/public/restaurants/${encodeURIComponent(slug)}/menu`)
      .then((result) => { setMenu(result); setState("ready"); })
      .catch((requestError) => {
        if (requestError.status === 404) { setState("not-found"); return; }
        setError(requestError.message || "This menu could not be loaded."); setState("error");
      });
  }

  const categories = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return (menu?.categories || []).map((category) => ({
      ...category,
      items: (category.items || []).filter((item) => !term || item.name.toLocaleLowerCase().includes(term)),
    })).filter((category) => category.items.length);
  }, [menu, query]);
  useEffect(() => { if (!categories.some((category) => category._id === active)) setActive(categories[0]?._id || ""); }, [categories, active]);
  useEffect(() => {
    const restaurantName = menu?.restaurant?.name;
    if (!restaurantName) return undefined;
    const ogImage = menu?.restaurant?.logoUrl
      ? logoVariant(menu.restaurant.logoUrl, 512)
      : "/menuvo-avatar-512.png";
    document.title = `${restaurantName} | Menu`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", `${restaurantName} menu`);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", `${restaurantName} | Menu`);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", `${restaurantName} menu`);
    document.querySelector('meta[property="og:image"]')?.setAttribute("content", ogImage);
    return () => {
      document.title = "Menuvo";
      document.querySelector('meta[name="description"]')?.setAttribute("content", "Turn your paper menu into a digital QR menu in minutes.");
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", "Menuvo");
      document.querySelector('meta[property="og:description"]')?.setAttribute("content", "Turn your paper menu into a digital QR menu in minutes.");
      document.querySelector('meta[property="og:image"]')?.setAttribute("content", "/menuvo-avatar-512.png");
    };
  }, [menu?.restaurant?.name, menu?.restaurant?.logoUrl]);

  if (state === "loading") return <PageState loading title="Loading the menu" description="Getting the restaurant menu ready." />;
  if (state === "not-found") return <PageState title="Menu not found" description="This restaurant link may be incorrect or no longer available." />;
  if (state === "error") return <PageState error title="Menu unavailable" description={error} onRetry={load} />;
  const { restaurant } = menu;
  const accent = /^#[0-9a-f]{6}$/i.test(restaurant?.brandColor || "") ? restaurant.brandColor : "#C2410C";
  const accentText = (() => {
    const value = accent.slice(1);
    const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
    const luminance = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    return luminance > 0.179 ? "#1F2937" : "#FFFFFF";
  })();
  return (
    <main className="min-h-screen bg-paper font-sans text-ink-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
          {restaurant.page?.landingEnabled && (
            <Link
              to={`/r/${encodeURIComponent(slug)}`}
              className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-stone-600 hover:text-ink"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back
            </Link>
          )}
          <div className="flex items-center gap-4">
            {restaurant.logoUrl ? (
              <img
                src={logoVariant(restaurant.logoUrl, 160)}
                width="64"
                height="64"
                alt={restaurant.name}
                loading="eager"
                className="h-16 w-16 shrink-0 rounded-full border border-stone-100 object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full font-display text-2xl font-bold"
                style={{ backgroundColor: accent, color: accentText }}
              >
                {(restaurant.name || "M").trim().charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.15em]" style={{ color: accentText }}>Menu</p><h1 className="mt-1 break-words font-display text-2xl font-bold leading-[1.4] tracking-tight sm:text-3xl">{restaurant.name}</h1></div>
          </div>
        </div>
      </header>
      <div className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-3xl">
          <label className="relative block"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} aria-hidden="true" /><span className="sr-only">Search dishes</span><input className="field min-h-11 pl-10" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dishes" /></label>
          {categories.length > 0 && <nav className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Menu categories">{categories.map((category) => <a key={category._id} href={`#category-${category._id}`} onClick={() => setActive(category._id)} className="min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm font-bold" style={active === category._id ? { color: accentText, backgroundColor: accent, borderColor: accent } : { color: accentText, borderColor: `${accent}88` }}>{category.name}</a>)}</nav>}
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {categories.length === 0 ? <div className="card p-8 text-center"><h2 className="font-display text-lg font-bold">{query ? "No dishes match your search" : "Menu is being updated"}</h2><p className="mt-2 text-sm text-stone-500">{query ? "Try a different dish name." : "Please check back soon."}</p></div> : <div className="space-y-8">{categories.map((category) => <section id={`category-${category._id}`} key={category._id} className="scroll-mt-36" aria-labelledby={`heading-${category._id}`}><h2 id={`heading-${category._id}`} className="border-b-2 pb-2 font-display text-xl font-bold leading-[1.4]" style={{ borderColor: accent, color: accentText }}>{category.name}</h2><ul className="divide-y divide-stone-200">{category.items.map((item) => <li key={item._id} className={`flex gap-4 py-4 ${item.isAvailable === false ? "opacity-55" : ""}`}><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span aria-label={item.isVeg ? "Vegetarian" : "Non-vegetarian"} title={item.isVeg ? "Vegetarian" : "Non-vegetarian"} className={`grid h-4 w-4 shrink-0 place-items-center rounded-sm border ${item.isVeg ? "border-brand-600" : "border-rose-600"}`}><span className={`h-2 w-2 rounded-full ${item.isVeg ? "bg-brand-600" : "bg-rose-600"}`} /></span><h3 className="font-sans font-semibold">{item.name}</h3>{item.isAvailable === false && <span className="rounded-full bg-stone-200 px-2.5 py-1 text-xs font-bold text-stone-700">Sold out</span>}</div>{item.description && <p className="mt-1 text-sm leading-5 text-stone-600">{item.description}</p>}</div><p className="price shrink-0 font-semibold text-ink-900">{currency.format(Number(item.price) || 0)}</p></li>)}</ul></section>)}</div>}
        {import.meta.env.VITE_LANDING_URL && <footer className="mt-10 border-t border-stone-200 py-5 text-center text-xs text-stone-500"><a href={import.meta.env.VITE_LANDING_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded underline decoration-ink-200 underline-offset-2 hover:text-ink-900"><img src={menuvoIcon} alt="" className="h-4 w-4" />Powered by Menuvo</a></footer>}
      </div>
    </main>
  );
}
