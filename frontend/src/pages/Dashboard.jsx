import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api, { photoUrl } from "../api";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import { RequestBadge, StatusBadge, UrgencyBadge } from "../components/ui/Badges";
import { Alert, StatCard } from "../components/ui/Feedback";
import { BarChart, DonutChart, ProgressRow } from "../components/ui/Charts";
import { dailySeries } from "../lib/charts";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
  InboxIcon,
  LeafIcon,
  MapIcon,
  PackageIcon,
  PlusIcon,
  RefreshIcon,
  ScaleIcon,
  ShieldIcon,
  StarIcon,
  TruckIcon,
  UsersIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";
import { timeAgo, timeUntil } from "../lib/format";
import { isDone, isInProgress, isOpen, normaliseStatus } from "../lib/status";
import { locale, useT } from "../i18n/core";
import useTrust from "../lib/useTrust";
import ImpactReportButton from "../components/features/ImpactReport";
import { RatingDialog, TrustLine, BadgeChips } from "../components/features/Trust";

const nf = (n, digits = 0) => Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: digits });
const WEEK = 7 * 86400000;
const urgencyRank = { Urgent: 0, Moderate: 1, Low: 2 };

const statusParts = (list) => {
  const count = (k) => list.filter((d) => normaliseStatus(d.status) === k).length;
  return [
    { label: "Available", value: count("available"), color: "#0ea5e9" },
    { label: "Requested", value: count("requested"), color: "#f59e0b" },
    { label: "Approved", value: count("claimed"), color: "#8b5cf6" },
    { label: "Picked up", value: count("picked_up"), color: "#6366f1" },
    { label: "Delivered", value: count("delivered"), color: "#10b981" },
  ];
};

function Panel({ title, description, action, children, className = "" }) {
  return (
    <section className={`card flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

function PanelLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
      {children} <ArrowRightIcon className="h-3.5 w-3.5" />
    </Link>
  );
}

function Thumb({ d }) {
  const src = photoUrl(d);
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-300">
      {src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <PackageIcon className="h-5 w-5" />}
    </span>
  );
}

function DonationTable({ rows, showDonor }) {
  const t = useT();
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">{t("No donations yet.")}</p>;
  return (
    <div className="-mx-5 -my-5 overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <th className="px-5 py-2.5">{t("Food")}</th>
            {showDonor && <th className="px-3 py-2.5">{t("Donor")}</th>}
            <th className="px-3 py-2.5">{t("Urgency")}</th>
            <th className="px-3 py-2.5">{t("Status")}</th>
            <th className="px-5 py-2.5 text-right">{t("Posted")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((d) => (
            <tr key={d._id} className="transition hover:bg-slate-50/70">
              <td className="px-5 py-3">
                <div className="flex items-center gap-3">
                  <Thumb d={d} />
                  <div className="min-w-0">
                    <p className="max-w-[14rem] truncate font-medium text-slate-900">{d.foodType}</p>
                    <p className="max-w-[14rem] truncate text-xs text-slate-500">{d.quantity}</p>
                  </div>
                </div>
              </td>
              {showDonor && <td className="whitespace-nowrap px-3 py-3 text-slate-600">{d.donor?.name || "—"}</td>}
              <td className="px-3 py-3">
                <UrgencyBadge urgency={d.urgency} />
              </td>
              <td className="px-3 py-3">
                <StatusBadge status={d.status} />
              </td>
              <td className="whitespace-nowrap px-5 py-3 text-right text-xs text-slate-500">{d.createdAt ? timeAgo(d.createdAt) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const t = useT();
  const user = getUser();
  const role = user?.role;
  const [toRate, setToRate] = useState([]);
  const [rateFor, setRateFor] = useState(null);
  const myTrust = useTrust(role === "donor" || role === "receiver" ? [user?.id] : [])[user?.id];
  const [donations, setDonations] = useState([]);
  const [impact, setImpact] = useState(null);
  const [requests, setRequests] = useState([]);
  const [pending, setPending] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const jobs = [
      api.get("/donations").then(({ data }) => setDonations(data)),
      api.get("/stats/me").then(({ data }) => setImpact(data)).catch(() => setImpact(null)),
    ];
    if (role === "receiver") jobs.push(api.get("/requests/mine").then(({ data }) => setRequests(data)).catch(() => {}));
    if (role === "donor" || role === "receiver") jobs.push(api.get("/ratings/pending").then(({ data }) => setToRate(data)).catch(() => {}));
    if (role === "admin") {
      jobs.push(api.get("/admin/unverified").then(({ data }) => setPending(data)).catch(() => {}));
      jobs.push(api.get("/admin/users").then(({ data }) => setUsers(data)).catch(() => {}));
    }
    try {
      await Promise.all(jobs);
    } catch {
      setError("We couldn't load your dashboard");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const mine = useMemo(() => (role === "donor" ? donations.filter((d) => d.donor?._id === user?.id) : donations), [donations, role, user?.id]);
  const scope = role === "donor" ? mine : donations;
  const thisWeek = scope.filter((d) => d.createdAt && now - new Date(d.createdAt) < WEEK).length;
  const series = useMemo(() => dailySeries(scope, 14), [scope]);
  const parts = useMemo(() => statusParts(scope).map((p) => ({ ...p, label: t(p.label) })), [scope, t]);
  const openFresh = donations.filter((d) => isOpen(d) && !timeUntil(d.expiryTime).expired);

  const firstName = user?.name?.split(" ")[0] || t("there");
  const today = new Date().toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });

  // ----- KPI cards per role -----
  const meals = nf(impact?.mealsRescued);
  const kg = `${nf(impact?.kgRescued, 1)} kg`;
  const kpis =
    role === "donor"
      ? [
          { label: t("Donations posted"), value: nf(mine.length), icon: PackageIcon, tone: "brand", delta: thisWeek ? t("+{n} this week", { n: thisWeek }) : null, hint: thisWeek ? null : t("None this week") },
          { label: t("Waiting for you"), value: nf(mine.filter((d) => d.status === "requested").length), icon: InboxIcon, tone: "amber", hint: t("Requests to review") },
          { label: t("Meals rescued"), value: meals, icon: UtensilsIcon, tone: "sky", hint: t("{n} donations collected", { n: nf(impact?.donationsRescued) }) },
          { label: t("Food rescued"), value: kg, icon: ScaleIcon, tone: "violet", hint: t("{n} kg CO₂ avoided", { n: nf(impact?.co2Kg) }) },
        ]
      : role === "receiver"
      ? [
          { label: t("Available now"), value: nf(openFresh.length), icon: PackageIcon, tone: "brand", hint: t("About {n} meals", { n: nf(openFresh.reduce((s, d) => s + (Number(d.estimatedMeals) || 0), 0)) }) },
          { label: t("Urgent pickups"), value: nf(openFresh.filter((d) => d.urgency === "Urgent").length), icon: AlertIcon, tone: "red", hint: t("Move these first") },
          { label: t("Pickups to collect"), value: nf(impact?.activePickups), icon: TruckIcon, tone: "amber", hint: t("Approved for you") },
          { label: t("Meals you've rescued"), value: meals, icon: CheckCircleIcon, tone: "violet", hint: t("{kg} of food", { kg }) },
        ]
      : [
          { label: t("Total donations"), value: nf(donations.length), icon: PackageIcon, tone: "brand", delta: thisWeek ? t("+{n} this week", { n: thisWeek }) : null, hint: t("{n} open now", { n: nf(donations.filter(isOpen).length) }) },
          { label: t("Pending verifications"), value: nf(pending.length), icon: ShieldIcon, tone: pending.length ? "amber" : "slate", hint: t("NGOs waiting for approval") },
          { label: t("Meals rescued"), value: meals, icon: UtensilsIcon, tone: "sky", hint: t("{n} donations collected", { n: nf(impact?.donationsRescued) }) },
          { label: t("Registered users"), value: nf(users.length), icon: UsersIcon, tone: "violet", hint: t("{ngos} NGOs · {donors} donors", { ngos: nf(users.filter((u) => u.role === "receiver").length), donors: nf(users.filter((u) => u.role === "donor").length) }) },
        ];

  const header = {
    donor: {
      title: t("Good to see you, {name}", { name: firstName }),
      description: t("Here's how your food donations are doing."),
      actions: (
        <>
          <ImpactReportButton />
          <Link to="/donations?new=1" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> {t("Post a donation")}
          </Link>
        </>
      ),
    },
    receiver: {
      title: t("Good to see you, {name}", { name: firstName }),
      description: t("Food available to collect and your pickups, at a glance."),
      actions: (
        <>
          <Link to="/donations?view=map" className="btn btn-secondary">
            <MapIcon className="h-4 w-4" /> {t("Open map")}
          </Link>
          <Link to="/donations" className="btn btn-primary">
            <PackageIcon className="h-4 w-4" /> {t("Find food")}
          </Link>
        </>
      ),
    },
    admin: {
      title: t("Platform overview"),
      description: t("Activity, verifications and impact across FoodBridge."),
      actions: (
        <Link to="/admin" className="btn btn-primary">
          <ShieldIcon className="h-4 w-4" /> {t("Review verifications")}
        </Link>
      ),
    },
  }[role] || { title: t("Overview") };

  // ----- role-specific panels -----
  const needsReview = mine.filter((d) => d.status === "requested");
  const urgentFood = [...openFresh]
    .sort((a, b) => (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3) || new Date(a.expiryTime) - new Date(b.expiryTime))
    .slice(0, 5);
  const activeRequests = requests.filter(
    (r) => r.status === "pending" || (r.status === "approved" && isInProgress(r.donation))
  );
  const topDonors = useMemo(() => {
    const m = new Map();
    donations.forEach((d) => {
      const name = d.donor?.name || "Unknown donor";
      m.set(name, (m.get(name) || 0) + 1);
    });
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [donations]);
  const delivered = scope.filter(isDone).length;
  const rescueRate = scope.length ? Math.round((delivered / scope.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{today}</p>
      <PageHeader
        title={header.title}
        description={header.description}
        actions={
          <>
            <button onClick={load} className="btn btn-secondary" aria-label={t("Refresh")}>
              <RefreshIcon className="h-4 w-4" />
            </button>
            {header.actions}
          </>
        }
      />

      {role === "receiver" && user.isVerified === false && (
        <Alert type="warning" title={t("Your organisation is awaiting verification")} className="mt-6">
          {t("You can browse donations now. An admin needs to verify you before your requests go through. If you were approved recently, log out and back in.")}
        </Alert>
      )}
      {error && (
        <Alert type="error" title={t(error)} className="mt-6" action={<button onClick={load} className="btn btn-secondary btn-sm">{t("Try again")}</button>}>
          {t("Check your connection and try again.")}
        </Alert>
      )}

      {(role === "donor" || role === "receiver") && (myTrust || toRate.length > 0) && (
        <div className="card mt-6 flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-500">
              <StarIcon className="h-6 w-6 fill-amber-400" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{t("Your reputation")}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <TrustLine trust={myTrust} showBadges={false} />
                <BadgeChips badges={myTrust?.badges || []} max={5} />
              </div>
            </div>
          </div>
          {toRate.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <p className="text-sm text-slate-600">{t("{n} finished pickups are waiting for your rating", { n: toRate.length })}</p>
              <button onClick={() => setRateFor(toRate[0])} className="btn btn-primary btn-sm">
                <StarIcon className="h-3.5 w-3.5" />
                {t("Rate {name}", { name: toRate[0].other?.name || (role === "donor" ? t("the NGO") : t("the donor")) })}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <StatCard key={k.label} {...k} loading={loading} />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={t(role === "donor" ? "Your donations, last 14 days" : "Donations posted, last 14 days")}
          description={t("{n} in the last 7 days", { n: nf(thisWeek) })}
          action={<PanelLink to="/donations">{t("All donations")}</PanelLink>}
        >
          {loading ? <div className="h-48 animate-pulse rounded-xl bg-slate-50" /> : <BarChart data={series} />}
        </Panel>
        <Panel title={t("Pickup pipeline")} description={t("{n}% delivered", { n: rescueRate })}>
          {loading ? <div className="h-40 animate-pulse rounded-xl bg-slate-50" /> : <DonutChart parts={parts} centerLabel={t("Donations")} />}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {role === "donor" && (
          <>
            <Panel title={t("Needs your attention")} description={t("NGOs have asked for these donations")} action={<PanelLink to="/donations">{t("Review")}</PanelLink>}>
              {needsReview.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircleIcon className="h-8 w-8 text-emerald-400" />
                  <p className="mt-2 text-sm font-medium text-slate-700">{t("Nothing to review")}</p>
                  <p className="text-xs text-slate-500">{t("New pickup requests will show up here.")}</p>
                </div>
              ) : (
                <ul className="-my-2 divide-y divide-slate-100">
                  {needsReview.slice(0, 5).map((d) => (
                    <li key={d._id} className="flex items-center gap-3 py-3">
                      <Thumb d={d} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{d.foodType}</p>
                        <p className="text-xs text-amber-700">{t("Request waiting")} · {timeUntil(d.expiryTime).label}</p>
                      </div>
                      <Link to="/donations" className="btn btn-secondary btn-sm">{t("Open")}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel className="lg:col-span-2" title={t("Recent donations")} action={<PanelLink to="/donations">{t("View all")}</PanelLink>}>
              <DonationTable rows={mine.slice(0, 6)} />
            </Panel>
          </>
        )}

        {role === "receiver" && (
          <>
            <Panel className="lg:col-span-2" title={t("Most urgent food near you")} description={t("Sorted by urgency, then time left")} action={<PanelLink to="/donations">{t("Browse all")}</PanelLink>}>
              {urgentFood.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t("No food is waiting right now. Check back soon.")}</p>
              ) : (
                <ul className="-my-2 divide-y divide-slate-100">
                  {urgentFood.map((d) => {
                    const left = timeUntil(d.expiryTime);
                    return (
                      <li key={d._id} className="flex flex-wrap items-center gap-3 py-3">
                        <Thumb d={d} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{d.foodType}</p>
                          <p className="truncate text-xs text-slate-500">
                            {d.quantity} · {d.pickupAddress}
                          </p>
                        </div>
                        <UrgencyBadge urgency={d.urgency} />
                        <span className={`hidden w-24 text-right text-xs sm:block ${left.hours < 3 ? "font-semibold text-red-600" : "text-slate-500"}`}>
                          <ClockIcon className="mr-1 inline h-3.5 w-3.5" />
                          {left.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
            <Panel title={t("Your active requests")} action={<PanelLink to="/my-requests">{t("My requests")}</PanelLink>}>
              {activeRequests.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t("No active requests. Find food and request a pickup.")}</p>
              ) : (
                <ul className="-my-2 divide-y divide-slate-100">
                  {activeRequests.slice(0, 5).map((r) => (
                    <li key={r._id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{r.donation?.foodType}</p>
                        <p className="text-xs text-slate-500">{r.createdAt ? t("Requested {time}", { time: timeAgo(r.createdAt) }) : ""}</p>
                      </div>
                      {r.status === "approved" ? <StatusBadge status={r.donation?.status} /> : <RequestBadge status={r.status} />}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        )}

        {role === "admin" && (
          <>
            <Panel title={t("Waiting for verification")} description={t("Check each organisation is genuine")} action={<PanelLink to="/admin">{t("Review all")}</PanelLink>}>
              {pending.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircleIcon className="h-8 w-8 text-emerald-400" />
                  <p className="mt-2 text-sm font-medium text-slate-700">{t("All caught up")}</p>
                </div>
              ) : (
                <ul className="-my-2 divide-y divide-slate-100">
                  {pending.slice(0, 5).map((u) => (
                    <li key={u._id} className="flex items-center gap-3 py-3">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{u.name}</p>
                        <p className="truncate text-xs text-slate-500">{u.createdAt ? t("Signed up {time}", { time: timeAgo(u.createdAt) }) : u.email}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title={t("Top donors")} description={t("By number of donations")}>
              {topDonors.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t("No donations yet.")}</p>
              ) : (
                <div className="space-y-4">
                  {topDonors.map(([name, n]) => (
                    <ProgressRow key={name} label={name} value={n} max={topDonors[0][1]} />
                  ))}
                </div>
              )}
            </Panel>
            <Panel title={t("Impact so far")}>
              <dl className="space-y-4">
                {[
                  [t("Meals rescued"), meals, UtensilsIcon],
                  [t("Food saved from waste"), kg, ScaleIcon],
                  [t("CO₂ avoided"), `${nf(impact?.co2Kg)} kg`, LeafIcon],
                  [t("Donations delivered"), nf(impact?.donationsRescued), TruckIcon],
                ].map(([label, value, Icon]) => (
                  <div key={label} className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <dt className="flex-1 text-sm text-slate-600">{label}</dt>
                    <dd className="text-lg font-bold tabular-nums text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel className="lg:col-span-3" title={t("Latest donations")} action={<PanelLink to="/donations">{t("View all")}</PanelLink>}>
              <DonationTable rows={donations.slice(0, 8)} showDonor />
            </Panel>
          </>
        )}
      </div>

      <RatingDialog
        key={rateFor?.donationId || "none"}
        open={!!rateFor}
        donationId={rateFor?.donationId}
        otherName={rateFor?.other?.name}
        otherId={rateFor?.other?._id}
        onClose={() => setRateFor(null)}
        onRated={() => {
          setToRate((list) => list.filter((p) => p.donationId !== rateFor?.donationId));
          setRateFor(null);
        }}
      />
    </div>
  );
}
