import { Link, Navigate, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import { Alert, StatCard } from "../../components/ui/Feedback";
import { BarChart, DonutChart, ProgressRow } from "../../components/ui/Charts";
import {
  AlertIcon,
  ChevronRightIcon,
  ClockIcon,
  InboxIcon,
  LeafIcon,
  PackageIcon,
  RefreshIcon,
  ScaleIcon,
  ShieldIcon,
  StarIcon,
  TruckIcon,
  UsersIcon,
  UtensilsIcon,
} from "../../components/ui/Icons";
import { LoadError, Panel, PanelLink, useAdminData } from "../../components/admin/AdminUi";
import { dailySeries } from "../../lib/charts";
import { getUser } from "../../lib/session";
import { locale, useT } from "../../i18n/core";

const nf = (n, digits = 0) => Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: digits });

function AttentionItem({ to, icon: Icon, tone, text }) {
  const tones = {
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
    sky: "bg-sky-50 text-sky-600",
    violet: "bg-violet-50 text-violet-600",
  };
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="flex-1 text-sm text-slate-700">{text}</span>
        <ChevronRightIcon className="h-4 w-4 text-slate-400" />
      </Link>
    </li>
  );
}

function Leaders({ rows, empty }) {
  const t = useT();
  if (!rows?.length) return <p className="py-6 text-center text-sm text-slate-500">{t(empty)}</p>;
  const max = Math.max(1, ...rows.map((r) => r.meals));
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <ProgressRow
          key={r._id}
          label={`${r.name || t("Unknown")} · ${r.rescued === 1 ? t("1 donation") : t("{n} donations", { n: r.rescued })}`}
          value={r.meals}
          max={max}
          suffix={` ${t("meals")}`}
        />
      ))}
    </div>
  );
}

export default function AdminOverview() {
  const t = useT();
  const user = getUser();
  const [params] = useSearchParams();
  const { data, loading, error, reload } = useAdminData("/admin/overview");

  // Old links like /admin?tab=users still work.
  if (params.get("tab") === "users") return <Navigate to="/admin/users" replace />;

  const u = data?.users || {};
  const d = data?.donations || { byStatus: {} };
  const r = data?.requests || {};
  const impact = data?.impact || {};
  const ratings = data?.ratings || {};
  const s = d.byStatus || {};

  const posted = dailySeries(data?.recent?.donations || [], 14, "createdAt");
  const rescued = dailySeries(data?.recent?.rescued || [], 14, "at");

  const attention = [
    u.pendingReceivers > 0 && {
      to: "/admin/verifications",
      icon: ShieldIcon,
      tone: "amber",
      text: u.pendingReceivers === 1 ? t("1 NGO is waiting for verification") : t("{n} NGOs are waiting for verification", { n: u.pendingReceivers }),
    },
    d.expiredOpen > 0 && {
      to: "/admin/donations?status=expired",
      icon: AlertIcon,
      tone: "red",
      text: t("{n} open donations are past their best-before time", { n: d.expiredOpen }),
    },
    d.waitingPickup > 0 && {
      to: "/admin/requests?stage=approved",
      icon: TruckIcon,
      tone: "violet",
      text: t("{n} approved donations are waiting for pickup", { n: d.waitingPickup }),
    },
    r.pending > 0 && {
      to: "/admin/requests?stage=pending",
      icon: InboxIcon,
      tone: "sky",
      text: t("{n} NGO requests are waiting for the donor", { n: r.pending }),
    },
    ratings.low > 0 && {
      to: "/admin/ratings",
      icon: StarIcon,
      tone: "amber",
      text: t("{n} ratings of 1 or 2 stars", { n: ratings.low }),
    },
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("Hello, {name}", { name: user?.name?.split(" ")[0] || t("Admin") })}
        description={t("Everything happening on FoodBridge, in one place.")}
        actions={
          <button onClick={reload} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      {error ? (
        <div className="mt-8">
          <LoadError error={error} onRetry={reload} />
        </div>
      ) : (
        <>
          {u.pendingReceivers > 0 && (
            <Alert
              type="warning"
              className="mt-6"
              title={t("NGOs are waiting for you")}
              action={
                <Link to="/admin/verifications" className="btn btn-dark btn-sm">
                  {t("Review now")}
                </Link>
              }
            >
              {t("They can't request food until you verify them.")}
            </Alert>
          )}

          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label={t("People on FoodBridge")}
              value={nf(u.total)}
              icon={UsersIcon}
              tone="sky"
              loading={loading}
              hint={t("{n} new this week", { n: u.newThisWeek || 0 })}
            />
            <StatCard
              label={t("Open donations")}
              value={nf(d.open)}
              icon={ClockIcon}
              tone="amber"
              loading={loading}
              hint={t("{n} urgent", { n: d.urgentOpen || 0 })}
            />
            <StatCard
              label={t("Meals rescued")}
              value={nf(impact.mealsRescued)}
              icon={UtensilsIcon}
              tone="brand"
              loading={loading}
              hint={t("{n} donations collected", { n: impact.donationsRescued || 0 })}
            />
            <StatCard
              label={t("Food rescued")}
              value={`${nf(impact.kgRescued, 1)} kg`}
              icon={ScaleIcon}
              tone="violet"
              loading={loading}
              hint={t("About {n} kg CO₂ avoided", { n: nf(impact.co2Kg) })}
            />
            <StatCard
              label={t("Pending verifications")}
              value={nf(u.pendingReceivers)}
              icon={ShieldIcon}
              tone={u.pendingReceivers ? "amber" : "brand"}
              loading={loading}
              hint={t("{n} NGOs verified", { n: u.verifiedReceivers || 0 })}
            />
            <StatCard
              label={t("Waiting for pickup")}
              value={nf(d.waitingPickup)}
              icon={TruckIcon}
              tone="violet"
              loading={loading}
              hint={t("{n} requests waiting for the donor", { n: r.pending || 0 })}
            />
            <StatCard
              label={t("Average rating")}
              value={ratings.avg ? `${ratings.avg} ★` : "—"}
              icon={StarIcon}
              tone="amber"
              loading={loading}
              hint={t("{n} ratings", { n: ratings.count || 0 })}
            />
            <StatCard
              label={t("Suspended accounts")}
              value={nf(u.suspended)}
              icon={AlertIcon}
              tone={u.suspended ? "red" : "slate"}
              loading={loading}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel
              title={t("Donations posted")}
              description={t("Last 14 days")}
              action={<PanelLink to="/admin/donations">{t("All donations")}</PanelLink>}
            >
              {loading ? <div className="h-48 animate-pulse rounded-lg bg-slate-50" /> : <BarChart data={posted} color="#0ea5e9" />}
            </Panel>
            <Panel
              title={t("Donations collected by NGOs")}
              description={t("Last 14 days")}
              action={<PanelLink to="/admin/requests">{t("Pickups")}</PanelLink>}
            >
              {loading ? <div className="h-48 animate-pulse rounded-lg bg-slate-50" /> : <BarChart data={rescued} />}
            </Panel>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Panel title={t("Where donations are now")} description={t("Every donation by stage")}>
              <DonutChart
                centerLabel={t("Donations")}
                parts={[
                  { label: t("Available"), value: s.available || 0, color: "#0ea5e9" },
                  { label: t("Requested"), value: s.requested || 0, color: "#f59e0b" },
                  { label: t("Approved"), value: s.claimed || 0, color: "#8b5cf6" },
                  { label: t("Picked up"), value: s.picked_up || 0, color: "#6366f1" },
                  { label: t("Delivered"), value: s.delivered || 0, color: "#10b981" },
                ]}
              />
            </Panel>
            <Panel title={t("Who uses FoodBridge")} description={t("Accounts by type")} action={<PanelLink to="/admin/users">{t("All users")}</PanelLink>}>
              <DonutChart
                centerLabel={t("Users")}
                parts={[
                  { label: t("Donors"), value: u.donors || 0, color: "#10b981" },
                  { label: t("Verified NGOs"), value: u.verifiedReceivers || 0, color: "#0ea5e9" },
                  { label: t("NGOs waiting"), value: Math.max(0, (u.receivers || 0) - (u.verifiedReceivers || 0)), color: "#f59e0b" },
                  { label: t("Admins"), value: u.admins || 0, color: "#0f172a" },
                ]}
              />
            </Panel>
            <Panel title={t("Needs your attention")} description={t("Things worth a look today")} bodyClass="p-3">
              {loading ? (
                <div className="space-y-2 p-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-50" />
                  ))}
                </div>
              ) : attention.length ? (
                <ul className="space-y-0.5">
                  {attention.map((a) => (
                    <AttentionItem key={a.to + a.text} {...a} />
                  ))}
                </ul>
              ) : (
                <div className="grid h-full place-items-center py-8 text-center">
                  <div>
                    <LeafIcon className="mx-auto h-8 w-8 text-brand-500" />
                    <p className="mt-2 text-sm font-medium text-slate-700">{t("Nothing needs you right now")}</p>
                  </div>
                </div>
              )}
            </Panel>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel title={t("Top donors")} description={t("By meals rescued")}>
              {loading ? <div className="h-40 animate-pulse rounded-lg bg-slate-50" /> : <Leaders rows={data?.topDonors} empty="No food rescued yet." />}
            </Panel>
            <Panel title={t("Most active NGOs")} description={t("By meals collected")}>
              {loading ? <div className="h-40 animate-pulse rounded-lg bg-slate-50" /> : <Leaders rows={data?.topNgos} empty="No food rescued yet." />}
            </Panel>
          </div>

          <p className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <PackageIcon className="h-4 w-4" />
            {t("{n} donations posted in total, {m} requests from NGOs.", { n: nf(impact.totalDonations), m: nf(r.total) })}
          </p>
        </>
      )}
    </div>
  );
}
