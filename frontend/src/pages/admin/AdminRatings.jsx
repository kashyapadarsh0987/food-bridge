import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Avatar from "../../components/ui/Avatar";
import { RoleBadge } from "../../components/ui/Badges";
import { StatCard } from "../../components/ui/Feedback";
import { AlertIcon, LeafIcon, RefreshIcon, StarIcon } from "../../components/ui/Icons";
import { Stars } from "../../components/features/Trust";
import { FilterTabs, LoadError, MoreRows, Panel, SuspendedTag, TableSkeleton, useAdminData } from "../../components/admin/AdminUi";
import { timeAgo } from "../../lib/format";
import { useT } from "../../i18n/core";

const PAGE = 40;

export default function AdminRatings() {
  const t = useT();
  const { data, loading, error, reload } = useAdminData("/admin/ratings");
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const ratings = useMemo(() => data?.ratings || [], [data]);
  const watch = data?.watch || [];

  const low = ratings.filter((r) => r.stars <= 2);
  const avg = ratings.length ? Math.round((ratings.reduce((s, r) => s + r.stars, 0) / ratings.length) * 10) / 10 : null;
  const rows = filter === "low" ? low : filter === "comments" ? ratings.filter((r) => r.comment) : ratings;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("Ratings and reports")}
        description={t("What donors and NGOs say about each other after a pickup.")}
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
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-3">
            <StatCard label={t("Average rating")} value={avg ? `${avg} ★` : "—"} icon={StarIcon} tone="amber" loading={loading} hint={t("Recent ratings")} />
            <StatCard label={t("Ratings given")} value={ratings.length} icon={StarIcon} tone="brand" loading={loading} />
            <StatCard label={t("Low ratings (1–2 stars)")} value={low.length} icon={AlertIcon} tone={low.length ? "red" : "slate"} loading={loading} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.6fr]">
            <Panel title={t("Worth a look")} description={t("People with an average under 3 stars, or two or more low ratings")} bodyClass="p-0">
              {loading ? (
                <TableSkeleton rows={3} />
              ) : watch.length === 0 ? (
                <div className="py-10 text-center">
                  <LeafIcon className="mx-auto h-8 w-8 text-brand-500" />
                  <p className="mt-2 text-sm font-medium text-slate-700">{t("No one needs a closer look")}</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {watch.map((w) => (
                    <li key={w.user._id} className="flex items-center gap-3 px-5 py-3.5">
                      <Avatar name={w.user.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                          <span className="truncate">{w.user.name}</span>
                          <RoleBadge role={w.user.role} />
                          {w.user.suspended && <SuspendedTag />}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <Stars value={w.avg} /> {w.avg} · {t("{n} ratings", { n: w.count })} · {t("{n} low", { n: w.low })}
                        </p>
                      </div>
                      <Link to={`/admin/users?q=${encodeURIComponent(w.user.email || w.user.name)}`} className="btn btn-secondary btn-sm shrink-0">
                        {t("Open")}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title={t("Latest ratings")}
              bodyClass="p-0"
              action={
                <FilterTabs
                  value={filter}
                  onChange={(v) => {
                    setFilter(v);
                    setShown(PAGE);
                  }}
                  options={[
                    ["all", "All", ratings.length],
                    ["low", "Low", low.length],
                    ["comments", "With comments", ratings.filter((r) => r.comment).length],
                  ]}
                />
              }
            >
              {loading ? (
                <TableSkeleton />
              ) : rows.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">{t("No ratings yet.")}</p>
              ) : (
                <>
                  <ul className="divide-y divide-slate-100">
                    {rows.slice(0, shown).map((r) => (
                      <li key={r._id} className={`px-5 py-4 ${r.stars <= 2 ? "bg-red-50/40" : ""}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm text-slate-700">
                            <span className="font-semibold text-slate-900">{r.from?.name || t("Someone")}</span>
                            {" → "}
                            <span className="font-semibold text-slate-900">{r.to?.name || t("Someone")}</span>
                            {r.foodType && <span className="text-slate-500"> · {r.foodType}</span>}
                          </p>
                          <span className="flex items-center gap-2 text-xs text-slate-500">
                            <Stars value={r.stars} /> {timeAgo(r.createdAt)}
                          </span>
                        </div>
                        {r.comment && <p className="mt-1.5 text-sm text-slate-600">“{r.comment}”</p>}
                      </li>
                    ))}
                  </ul>
                  <MoreRows shown={Math.min(shown, rows.length)} total={rows.length} onMore={() => setShown((n) => n + PAGE)} />
                </>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
