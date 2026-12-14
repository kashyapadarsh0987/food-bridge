import Logo from "../ui/Logo";
import { CheckCircleIcon, LeafIcon, ShieldIcon } from "../ui/Icons";
import LanguageSwitch from "../LanguageSwitch";
import { useT } from "../../i18n/core";

const points = [
  "AI estimates how many meals each donation can serve",
  "Urgency tags so the most perishable food moves first",
  "Verified NGOs and volunteers only, approved by admins",
];

const adminPoints = [
  "Verify NGOs before they can request food",
  "See every donation, request and pickup in one place",
  "Suspend accounts that break the rules",
];

export default function AuthLayout({ title, subtitle, children, footer, variant = "default" }) {
  const t = useT();
  const admin = variant === "admin";
  const list = admin ? adminPoints : points;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside
        className={`relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12 ${admin ? "bg-slate-950" : "bg-brand-950"}`}
      >
        <div className="pointer-events-none absolute inset-0">
          <div className={`absolute -left-24 -top-24 h-96 w-96 rounded-full blur-3xl ${admin ? "bg-sky-500/15" : "bg-brand-500/25"}`} />
          <div className="absolute -bottom-32 right-0 h-[28rem] w-[28rem] rounded-full bg-emerald-300/15 blur-3xl" />
          {admin ? (
            <ShieldIcon className="absolute -right-16 top-1/3 h-[26rem] w-[26rem] text-white/[0.04]" strokeWidth={1} />
          ) : (
            <LeafIcon className="absolute -right-16 top-1/3 h-[26rem] w-[26rem] text-white/[0.04]" strokeWidth={1} />
          )}
        </div>

        <Logo light className="relative" />

        <div className="relative max-w-md">
          {admin && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-200">
              <ShieldIcon className="h-3.5 w-3.5" /> {t("Admin console")}
            </p>
          )}
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-white">
            {t(admin ? "Keep FoodBridge safe and trusted." : "Good food should feed people, not landfills.")}
          </h2>
          <p className={`mt-4 text-lg ${admin ? "text-slate-300" : "text-brand-100/80"}`}>
            {t(
              admin
                ? "Your admin dashboard shows the whole platform: people, donations, pickups and ratings."
                : "FoodBridge connects restaurants, caterers and households with surplus food to the NGOs and volunteers who can get it to people in need, fast."
            )}
          </p>
          <ul className="mt-8 space-y-3">
            {list.map((p) => (
              <li key={p} className="flex items-start gap-3 text-brand-50/90">
                <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
                <span>{t(p)}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-brand-200/60">© {new Date().getFullYear()} FoodBridge</p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col bg-white px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <span className="lg:hidden">
            <Logo />
          </span>
          <LanguageSwitch className="ml-auto" />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-500 sm:text-base">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
