import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import { StatusBadge } from "../../components/ui/Badges";
import { AlertIcon, RefreshIcon } from "../../components/ui/Icons";
import {
  FilterTabs,
  LoadError,
  MoreRows,
  SearchBox,
  SuspendedTag,
  TableHead,
  TableSkeleton,
  Th,
  matches,
  useAdminData,
} from "../../components/admin/AdminUi";
import { formatDateTime, timeAgo } from "../../lib/format";
import { normaliseStatus } from "../../lib/status";
import { useT } from "../../i18n/core";

const PAGE = 50;
const DAY = 86400000;

// Where a request stands, from the NGO's side.
const stageOf = (r) => {
  if (r.status === "pending") return "pending";
  if (r.status === "rejected") return "rejected";
  const s = normaliseStatus(r.donation?.status);
  if (s === "picked_up") return "picked_up";
  if (s === "delivered") return "delivered";
  return "approved";
};

const STAGES = {
  all: { label: "All" },
  pending: { label: "Waiting for donor", cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  approved: { label: "Approved, not picked up", cls: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  picked_up: { label: "Picked up", cls: "bg-indigo-50 text-indigo-700 ring-indigo-600/20" },
  delivered: { label: "Delivered", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  rejected: { label: "Not selected", cls: "bg-slate-100 text-slate-500 ring-slate-500/20" },
};

// Approved more than a day ago and still not collected, or picked up and not delivered after a day.
const isSlow = (r, now) => {
  const stage = stageOf(r);
  const d = r.donation || {};
  if (stage === "approved") return d.approvedAt && now - new Date(d.approvedAt) > DAY;
  if (stage === "picked_up") return d.pickedUpAt && now - new Date(d.pickedUpAt) > DAY;
  return false;
};

export default function AdminRequests() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload } = useAdminData("/admin/requests");
  const [query, setQuery] = useState("");
  const [slowOnly, setSlowOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const stage = STAGES[params.get("stage")] ? params.get("stage") : "all";
  const requests = useMemo(() => data || [], [data]);
  const now = Date.now();

  const setStage = (v) => {
    setShown(PAGE);
    setParams(v === "all" ? {} : { stage: v }, { replace: true });
  };
  const count = (k) => (k === "all" ? requests.length : requests.filter((r) => stageOf(r) === k).length);
  const slowCount = requests.filter((r) => isSlow(r, now)).length;

  const rows = useMemo(() => {
    const at = Date.now();
    return requests.filter(
      (r) =>
        (stage === "all" || stageOf(r) === stage) &&
        (!slowOnly || isSlow(r, at)) &&
        matches(query, r.donation?.foodType, r.donation?.pickupAddress, r.donation?.donor?.name, r.receiver?.name, r.receiver?.email),
    );
  }, [requests, stage, slowOnly, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("Requests and pickups")}
        description={t("Every NGO request, from asking for food to delivering it.")}
        actions={
          <button onClick={reload} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      {!loading && !error && slowCount > 0 && (
        <button
          onClick={() => setSlowOnly((v) => !v)}
          className={`mt-6 flex w-full items-center gap-3 rounded-xl p-4 text-left text-sm ring-1 ring-inset transition ${
            slowOnly ? "bg-amber-100 text-amber-900 ring-amber-600/30" : "bg-amber-50 text-amber-900 ring-amber-600/20 hover:bg-amber-100"
          }`}
        >
          <AlertIcon className="h-5 w-5 shrink-0 text-amber-500" />
          <span className="flex-1">
            {slowCount === 1
              ? t("1 pickup has been waiting more than a day.")
              : t("{n} pickups have been waiting more than a day.", { n: slowCount })}
          </span>
          <span className="font-semibold">{t(slowOnly ? "Show all" : "Show them")}</span>
        </button>
      )}

      <div className="card mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center xl:justify-between">
          <FilterTabs value={stage} onChange={setStage} options={Object.entries(STAGES).map(([k, s]) => [k, s.label, count(k)])} />
          <SearchBox value={query} onChange={(v) => { setQuery(v); setShown(PAGE); }} placeholder="Search food, NGO, donor…" label="Search requests" />
        </div>

        {error ? (
          <div className="p-4">
            <LoadError error={error} onRetry={reload} />
          </div>
        ) : loading ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{t("No requests match.")}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <TableHead>
                  <Th>{t("Food")}</Th>
                  <Th>{t("NGO")}</Th>
                  <Th>{t("Donor")}</Th>
                  <Th>{t("Request")}</Th>
                  <Th>{t("Donation")}</Th>
                  <Th className="text-right">{t("Requested")}</Th>
                  <Th className="text-right">{t("Last update")}</Th>
                </TableHead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, shown).map((r) => {
                    const st = STAGES[stageOf(r)];
                    const d = r.donation || {};
                    const last = d.deliveredAt || d.pickedUpAt || d.approvedAt || r.updatedAt;
                    const slow = isSlow(r, now);
                    return (
                      <tr key={r._id} className="transition hover:bg-slate-50/70">
                        <td className="py-3 pl-5 pr-3">
                          <p className="max-w-[14rem] truncate font-medium text-slate-900">{d.foodType}</p>
                          <p className="max-w-[14rem] truncate text-xs text-slate-500">{d.quantity}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="max-w-[12rem] truncate text-slate-700">{r.receiver?.name || "—"}</p>
                          <p className="max-w-[12rem] truncate text-xs text-slate-500">{r.receiver?.phone || r.receiver?.email}</p>
                          {r.receiver?.suspended && <SuspendedTag />}
                        </td>
                        <td className="px-3 py-3">
                          <p className="max-w-[12rem] truncate text-slate-700">{d.donor?.name || "—"}</p>
                          <p className="max-w-[12rem] truncate text-xs text-slate-500">{d.donor?.phone || d.donor?.email}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={`badge ${st.cls}`}>{t(st.label)}</span>
                          {slow && (
                            <span className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700">
                              <AlertIcon className="h-3.5 w-3.5" /> {t("Over a day")}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={normaliseStatus(d.status)} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-500">{formatDateTime(r.createdAt)}</td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right text-xs text-slate-500">{last ? timeAgo(last) : ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <MoreRows shown={Math.min(shown, rows.length)} total={rows.length} onMore={() => setShown((n) => n + PAGE)} />
          </>
        )}
      </div>
    </div>
  );
}
