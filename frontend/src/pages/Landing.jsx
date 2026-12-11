import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import Logo from "../components/ui/Logo";
import { UrgencyBadge, StatusBadge } from "../components/ui/Badges";
import {
  ArrowRightIcon,
  BuildingIcon,
  ClockIcon,
  HandHeartIcon,
  MapIcon,
  MapPinIcon,
  ShieldIcon,
  SparklesIcon,
  TruckIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";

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

const nf = (n, digits = 0) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: digits });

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

function PreviewCard() {
  return (
    <div className="card relative w-full max-w-md rotate-1 p-5 shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-slate-900">Veg Biryani</p>
          <p className="text-sm text-slate-500">25 plates</p>
        </div>
        <UrgencyBadge urgency="Urgent" />
      </div>
      <div className="mt-4 space-y-2 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <MapPinIcon className="h-4 w-4 text-slate-400" /> Koregaon Park, Pune
        </p>
        <p className="flex items-center gap-2">
          <ClockIcon className="h-4 w-4 text-slate-400" /> 3h 40m left
        </p>
      </div>
      <div className="mt-4 rounded-xl bg-gradient-to-br from-brand-50 to-emerald-50/40 p-4 ring-1 ring-brand-100">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
          <SparklesIcon className="h-4 w-4" /> AI insights
        </p>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          ~25 <span className="text-sm font-medium text-slate-500">meals</span>
        </p>
        <p className="mt-1 text-sm text-slate-600">Keep covered and serve within 4 hours of cooking.</p>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <StatusBadge status="available" />
        <span className="btn btn-primary btn-sm pointer-events-none">Request pickup</span>
      </div>
    </div>
  );
}

export default function Landing() {
  const user = getUser();
  const loggedIn = !!(user && localStorage.getItem("token"));
  const impact = useImpact();
  const hasImpact = impact && (impact.mealsRescued > 0 || impact.kgRescued > 0);
  const heroStats = hasImpact
    ? [
        [nf(impact.mealsRescued), "Meals rescued"],
        [`${nf(impact.kgRescued, 1)} kg`, "Food saved from waste"],
        [nf(impact.verifiedNgos), "Verified NGOs"],
      ]
    : [
        ["3 roles", "Donor, receiver, admin"],
        ["AI", "Meals, urgency, safety"],
        ["1 tap", "To request a pickup"],
      ];

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#how" className="hover:text-slate-900">How it works</a>
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#join" className="hover:text-slate-900">Who it's for</a>
          </nav>
          <div className="flex items-center gap-2">
            {loggedIn ? (
              <Link to="/donations" className="btn btn-primary">
                Open dashboard <ArrowRightIcon className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Log in</Link>
                <Link to="/register" className="btn btn-primary">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-gradient-to-b from-brand-100/70 to-transparent blur-3xl" />
        </div>
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:pb-28 lg:pt-24">
          <div>
            <span className="badge bg-brand-50 text-brand-700 ring-brand-600/20">
              <SparklesIcon className="h-3.5 w-3.5" /> AI-assisted food rescue
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Share surplus food. <span className="text-brand-600">Feed more people.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              FoodBridge connects donors with verified NGOs and volunteers, so good food reaches people who need it
              before it goes to waste.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={loggedIn ? "/donations" : "/register"} className="btn btn-primary btn-lg">
                {loggedIn ? "Go to your dashboard" : "Start donating"} <ArrowRightIcon className="h-4 w-4" />
              </Link>
              {!loggedIn && (
                <Link to="/register" className="btn btn-secondary btn-lg">
                  Join as an NGO
                </Link>
              )}
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-slate-200 pt-6">
              {heroStats.map(([v, l]) => (
                <div key={l}>
                  <p className="text-xl font-bold text-slate-900">{v}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center lg:justify-end">
            <PreviewCard />
          </div>
        </div>
      </section>

      {/* Impact */}
      {hasImpact && (
        <section className="border-t border-slate-200/70 bg-brand-950 py-12" aria-label="Impact so far">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 text-center sm:px-6 lg:grid-cols-4 lg:px-8">
            {[
              [nf(impact.mealsRescued), "meals rescued"],
              [`${nf(impact.kgRescued, 1)} kg`, "of food saved from waste"],
              [nf(impact.donationsRescued), "donations collected"],
              [nf(impact.verifiedNgos), "verified NGOs"],
            ].map(([v, l]) => (
              <div key={l}>
                <p className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{v}</p>
                <p className="mt-1 text-sm text-brand-100/70">{l}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section id="how" className="scroll-mt-16 border-y border-slate-200/70 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand-600">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">From surplus to served in three steps</h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="card relative p-6">
                <span className="absolute right-5 top-5 text-5xl font-extrabold text-slate-100">{i + 1}</span>
                <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="relative mt-5 text-lg font-semibold text-slate-900">{title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-brand-600">Built for speed and trust</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Every donation comes with the details that matter</h2>
              <p className="mt-4 text-slate-600">
                Google Gemini reads each post and adds the context receivers need to decide quickly, while admins keep
                the network trustworthy.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {features.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-slate-200 p-6 transition hover:border-brand-200 hover:shadow-soft">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Roles / CTA */}
      <section id="join" className="scroll-mt-16 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-brand-950 px-6 py-14 sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
            <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready to make a difference?</h2>
                <p className="mt-3 max-w-md text-brand-100/80">
                  Whether you have food to give or people to feed, it takes a minute to get started.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: HandHeartIcon, title: "Donors", text: "Post surplus food and approve who picks it up." },
                  { icon: BuildingIcon, title: "NGOs & volunteers", text: "Find nearby food and request it in one tap." },
                ].map(({ icon: Icon, title, text }) => (
                  <Link
                    key={title}
                    to={loggedIn ? "/donations" : "/register"}
                    className="group rounded-2xl bg-white/5 p-5 ring-1 ring-white/10 transition hover:bg-white/10"
                  >
                    <Icon className="h-6 w-6 text-brand-300" />
                    <p className="mt-3 font-semibold text-white">{title}</p>
                    <p className="mt-1 text-sm text-brand-100/70">{text}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-300 group-hover:gap-2 transition-all">
                      {loggedIn ? "Open dashboard" : "Sign up"} <ArrowRightIcon className="h-4 w-4" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
          <Logo />
          <p className="text-sm text-slate-500">© {new Date().getFullYear()} FoodBridge. Rescue surplus food, feed communities.</p>
        </div>
      </footer>
    </div>
  );
}
