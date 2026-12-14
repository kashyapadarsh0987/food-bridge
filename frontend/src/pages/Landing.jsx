import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import Logo from "../components/ui/Logo";
import {
  ArrowRightIcon,
  BuildingIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  HandHeartIcon,
  InboxIcon,
  MapIcon,
  PackageIcon,
  ShieldIcon,
  SparklesIcon,
  TruckIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";
import LanguageSwitch from "../components/LanguageSwitch";
import { locale, useT } from "../i18n/core";

const steps = [
  {
    icon: HandHeartIcon,
    title: "Donors post surplus food",
    text: "Add what you have, how much, where to pick it up and when it should be eaten by.",
  },
  {
    icon: SparklesIcon,
    title: "AI sizes it up instantly",
    text: "Each post gets an estimated meal count, an urgency tag and a food safety tip.",
  },
  {
    icon: TruckIcon,
    title: "Verified NGOs pick it up",
    text: "Receivers request a donation, the donor approves one, and every pickup is tracked until the food is delivered.",
  },
];

const features = [
  {
    icon: UtensilsIcon,
    title: "Meal estimates",
    text: "Turn \"10 kg of rice\" into a clear number of meals so receivers can plan distribution.",
  },
  {
    icon: ClockIcon,
    title: "Urgency tags",
    text: "Urgent, Moderate or Low, based on the food type and time left, so perishable food moves first.",
  },
  {
    icon: SparklesIcon,
    title: "Safety tips",
    text: "A short handling tip on every donation to keep food safe from pickup to plate.",
  },
  {
    icon: ShieldIcon,
    title: "Verified receivers",
    text: "Admins verify every NGO and volunteer before they can request food.",
  },
  {
    icon: TruckIcon,
    title: "Pickup tracking",
    text: "Follow each donation from Available to Requested, Picked up and Delivered, with email alerts along the way.",
  },
  {
    icon: MapIcon,
    title: "Photos and a live map",
    text: "Donors add a photo and a pin, so NGOs can see what's on offer and find food closest to them.",
  },
];

const audiences = [
  {
    icon: HandHeartIcon,
    title: "For donors",
    text: "Restaurants, caterers, hostels, events and households.",
    points: ["Post surplus food in under a minute", "Choose which NGO collects it", "See the meals and kilos you've rescued"],
  },
  {
    icon: BuildingIcon,
    title: "For NGOs and volunteers",
    text: "Verified organisations that collect and serve food.",
    points: ["Find the most urgent food near you", "Road routes and directions to every pickup", "Track each pickup until it's delivered"],
  },
  {
    icon: ShieldIcon,
    title: "For admins",
    text: "The team that keeps the network trustworthy.",
    points: ["Verify every NGO before it can request food", "See all users and donations in one place", "Follow platform-wide impact"],
  },
];

const pipeline = [
  { icon: PackageIcon, label: "Available", text: "Donor posts the food" },
  { icon: InboxIcon, label: "Requested", text: "NGOs ask to collect it" },
  { icon: CheckCircleIcon, label: "Approved", text: "Donor picks one NGO" },
  { icon: TruckIcon, label: "Picked up", text: "NGO confirms collection" },
  { icon: UtensilsIcon, label: "Delivered", text: "Food reaches people" },
];

const faqs = [
  {
    q: "Is FoodBridge free to use?",
    a: "Yes. Donors and NGOs can sign up and use every feature without paying anything.",
  },
  {
    q: "Who can request food?",
    a: "Only NGOs and volunteers that an admin has verified. Anyone can sign up as a receiver, but requests go through only after verification.",
  },
  {
    q: "How does the AI help?",
    a: "Each donation gets an estimated meal count, an urgency level and a food safety tip, so receivers can decide quickly. These are estimates, so always check the food before serving.",
  },
  {
    q: "How do NGOs find the pickup?",
    a: "Every donation has an address and, where the donor adds one, a map pin. NGOs can see road routes on the map and open turn-by-turn directions.",
  },
];

const nf = (n, digits = 0) => Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: digits });

function useImpact() {
  const [impact, setImpact] = useState(null);
  useEffect(() => {
    let alive = true;
    api
      .get("/stats/impact")
      .then(({ data }) => alive && setImpact(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return impact;
}

function Faq({ q, a }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200 py-5">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-4 text-left" aria-expanded={open}>
        <span className="font-semibold text-slate-900">{t(q)}</span>
        <ChevronDownIcon className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <p className="mt-3 text-sm leading-relaxed text-slate-600">{t(a)}</p>}
    </div>
  );
}

export default function Landing() {
  const t = useT();
  const user = getUser();
  const loggedIn = !!(user && localStorage.getItem("token"));
  const impact = useImpact();
  const hasImpact = impact && (impact.mealsRescued > 0 || impact.kgRescued > 0);
  const metrics = hasImpact
    ? [
        [nf(impact.mealsRescued), "Meals rescued"],
        [t("{n} kg", { n: nf(impact.kgRescued, 1) }), "Food saved from waste"],
        [nf(impact.donationsRescued), "Donations collected"],
        [nf(impact.verifiedNgos), "Verified NGOs"],
      ]
    : [
        ["Free", "For donors and NGOs"],
        ["Verified", "Every NGO is checked"],
        ["AI", "Meals, urgency and safety"],
        ["Live map", "Routes to every pickup"],
      ];

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#how" className="hover:text-slate-900">{t("How it works")}</a>
            <a href="#who" className="hover:text-slate-900">{t("Who it's for")}</a>
            <a href="#features" className="hover:text-slate-900">{t("Features")}</a>
            <a href="#faq" className="hover:text-slate-900">{t("FAQ")}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            {loggedIn ? (
              <Link to="/dashboard" className="btn btn-primary">
                <span className="hidden sm:inline">{t("Open dashboard")}</span> <ArrowRightIcon className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">{t("Log in")}</Link>
                <Link to="/register" className="btn btn-primary">{t("Get started")}</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_40%,transparent_100%)] opacity-60" />
          <div className="absolute left-1/2 top-[-10rem] h-[32rem] w-[56rem] -translate-x-1/2 rounded-full bg-gradient-to-b from-brand-200/50 to-transparent blur-3xl" />
        </div>
        <div className="mx-auto max-w-4xl px-4 pb-16 pt-20 text-center sm:px-6 lg:pb-20 lg:pt-28">
          <span className="badge bg-white text-brand-700 shadow-sm ring-brand-600/20">
            <SparklesIcon className="h-3.5 w-3.5" /> {t("AI-assisted food rescue platform")}
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-6xl lg:text-7xl">
            {t("Surplus food,")} <span className="bg-gradient-to-r from-brand-600 to-emerald-500 bg-clip-text text-transparent">{t("rescued in hours")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            {t("FoodBridge connects restaurants, caterers and households with verified NGOs and volunteers, and tracks every pickup from post to plate so good food never goes to waste.")}
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to={loggedIn ? "/dashboard" : "/register"} className="btn btn-primary btn-lg">
              {t(loggedIn ? "Go to your dashboard" : "Start donating")} <ArrowRightIcon className="h-4 w-4" />
            </Link>
            {!loggedIn && (
              <Link to="/register" className="btn btn-secondary btn-lg">
                <BuildingIcon className="h-4 w-4" /> {t("Join as an NGO")}
              </Link>
            )}
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
            {["Free to use", "Verified NGOs only", "Works on any phone"].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckIcon className="h-4 w-4 text-brand-600" /> {t(item)}
              </li>
            ))}
          </ul>
        </div>

        {/* Metrics */}
        <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-soft lg:grid-cols-4">
            {metrics.map(([v, l]) => (
              <div key={l} className="flex flex-col-reverse bg-white p-6 text-center">
                <dt className="mt-1 text-sm text-slate-500">{t(l)}</dt>
                <dd className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{hasImpact ? v : t(v)}</dd>
              </div>
            ))}
          </dl>
          {hasImpact && <p className="mt-3 text-center text-xs text-slate-400">{t("Live totals from FoodBridge")}</p>}
        </div>
      </section>

      {/* Pipeline */}
      <section id="how" className="scroll-mt-16 border-y border-slate-200/70 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{t("How it works")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("Every pickup, tracked from post to plate")}</h2>
            <p className="mt-4 text-slate-600">{t("Donors, NGOs and admins see the same live status, so nothing falls through the cracks.")}</p>
          </div>
          <ol className="relative mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            <div className="absolute left-[10%] right-[10%] top-7 hidden h-0.5 bg-gradient-to-r from-brand-200 via-brand-400 to-brand-200 lg:block" aria-hidden="true" />
            {pipeline.map(({ icon: Icon, label, text }, i) => (
              <li key={label} className="relative flex flex-col items-center text-center">
                <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-white text-brand-600 shadow-soft ring-1 ring-slate-200">
                  <Icon className="h-6 w-6" />
                  <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span>
                </span>
                <p className="mt-4 font-semibold text-slate-900">{t(label)}</p>
                <p className="mt-1 text-sm text-slate-500">{t(text)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }) => (
              <div key={title} className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-slate-900">{t(title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{t(text)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section id="who" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{t("Who it's for")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("One platform, three roles")}</h2>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {audiences.map(({ icon: Icon, title, text, points }) => (
              <div key={title} className="flex flex-col rounded-2xl border border-slate-200 p-7 transition hover:border-brand-200 hover:shadow-soft">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-slate-900">{t(title)}</h3>
                <p className="mt-1 text-sm text-slate-500">{t(text)}</p>
                <ul className="mt-5 space-y-3 text-sm text-slate-700">
                  {points.map((p) => (
                    <li key={p} className="flex gap-2.5">
                      <CheckCircleIcon className="h-5 w-5 shrink-0 text-brand-500" /> {t(p)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 border-t border-slate-200/70 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{t("Features")}</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t("Every donation comes with the details that matter")}</h2>
              <p className="mt-4 text-slate-600">
                {t("Google Gemini reads each post and adds the context receivers need to decide quickly, while admins keep the network trustworthy.")}
              </p>
              <Link to={loggedIn ? "/dashboard" : "/register"} className="btn btn-dark mt-8">
                {t(loggedIn ? "Open dashboard" : "Create a free account")} <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {features.map(({ icon: Icon, title, text }) => (
                <div key={title} className="card p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-slate-900">{t(title)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t(text)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-16 py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{t("FAQ")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{t("Questions, answered")}</h2>
          </div>
          <div className="border-t border-slate-200">
            {faqs.map((f) => (
              <Faq key={f.q} {...f} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-14 sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
            <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{t("Ready to make a difference?")}</h2>
                <p className="mt-3 max-w-md text-slate-300">
                  {t("Whether you have food to give or people to feed, it takes a minute to get started.")}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: HandHeartIcon, title: "Donors", text: "Post surplus food and approve who picks it up." },
                  { icon: BuildingIcon, title: "NGOs & volunteers", text: "Find nearby food and request it in one tap." },
                ].map(({ icon: Icon, title, text }) => (
                  <Link
                    key={title}
                    to={loggedIn ? "/dashboard" : "/register"}
                    className="group rounded-2xl bg-white/5 p-5 ring-1 ring-white/10 transition hover:bg-white/10"
                  >
                    <Icon className="h-6 w-6 text-brand-300" />
                    <p className="mt-3 font-semibold text-white">{t(title)}</p>
                    <p className="mt-1 text-sm text-slate-400">{t(text)}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-300 transition-all group-hover:gap-2">
                      {t(loggedIn ? "Open dashboard" : "Sign up")} <ArrowRightIcon className="h-4 w-4" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-slate-500">
              {t("Rescue surplus food and feed communities. Built for donors, NGOs and volunteers.")}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{t("Product")}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><a href="#how" className="hover:text-slate-900">{t("How it works")}</a></li>
              <li><a href="#features" className="hover:text-slate-900">{t("Features")}</a></li>
              <li><a href="#faq" className="hover:text-slate-900">{t("FAQ")}</a></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{t("Account")}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/register" className="hover:text-slate-900">{t("Create an account")}</Link></li>
              <li><Link to="/login" className="hover:text-slate-900">{t("Log in")}</Link></li>
              <li><Link to="/admin/login" className="hover:text-slate-900">{t("Admin login")}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200">
          <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
            © {new Date().getFullYear()} FoodBridge. {t("AI insights are estimates. Always check food before serving.")}
          </p>
        </div>
      </footer>
    </div>
  );
}
