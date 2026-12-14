import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Modal from "../../components/ui/Modal";
import StatusTracker from "../../components/StatusTracker";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badges";
import { MapPinIcon, RefreshIcon } from "../../components/ui/Icons";
import {
  FilterTabs,
  FoodThumb,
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
import { formatDateTime, timeAgo, timeUntil } from "../../lib/format";
import { isDone, isOpen, normaliseStatus } from "../../lib/status";
import { locale, useT } from "../../i18n/core";

const PAGE = 50;
const isExpired = (d, now) => isOpen(d) && d.expiryTime && new Date(d.expiryTime).getTime() <= now;

const STATUS_TESTS = {
  all: () => true,
  open: (d, now) => isOpen(d) && !isExpired(d, now),
  claimed: (d) => d.status === "claimed",
  picked_up: (d) => d.status === "picked_up",
  delivered: (d) => isDone(d),
  expired: (d, now) => isExpired(d, now),
};

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children || "—"}</dd>
    </div>
  );
}

function DonationDialog({ d, onClose }) {
  const t = useT();
  const now = Date.now();
  return (
    <Modal open onClose={onClose} size="xl" title={d.foodType} description={d.quantity}>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={isExpired(d, now) ? "expired" : d.status} />
          <UrgencyBadge urgency={d.urgency} />
        </div>
        <StatusTracker donation={d} />
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label={t("Donor")}>
            <span className="flex flex-wrap items-center gap-2">
              {d.donor?.name || t("Unknown donor")} {d.donor?.suspended && <SuspendedTag />}
            </span>
            <span className="block text-xs text-slate-500">{[d.donor?.email, d.donor?.phone].filter(Boolean).join(" · ")}</span>
          </Detail>
          <Detail label={t("NGO")}>
            {d.claimedBy ? (
              <>
                {d.claimedBy.name}
                <span className="block text-xs text-slate-500">{[d.claimedBy.email, d.claimedBy.phone].filter(Boolean).join(" · ")}</span>
              </>
            ) : (
              t("Not picked yet")
            )}
          </Detail>
          <Detail label={t("Pickup address")}>
            <span className="flex items-start gap-1.5">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /> {d.pickupAddress}
            </span>
          </Detail>
          <Detail label={t("Best before")}>
            {formatDateTime(d.expiryTime)}
            {isOpen(d) && <span className="block text-xs text-slate-500">{timeUntil(d.expiryTime).label}</span>}
          </Detail>
          <Detail label={t("Requests from NGOs")}>
            {t("{n} in total, {p} waiting", { n: d.requestCount || 0, p: d.pendingRequests || 0 })}
          </Detail>
          <Detail label={t("Estimated meals")}>
            {d.estimatedMeals ? t("About {n} meals", { n: d.estimatedMeals }) : "—"}
            {d.weightKg ? ` · ${Number(d.weightKg).toLocaleString(locale())} kg` : ""}
          </Detail>
          <Detail label={t("Posted")}>{formatDateTime(d.createdAt)}</Detail>
          {d.description && <Detail label={t("Notes from the donor")}>{d.description}</Detail>}
        </dl>
      </div>
    </Modal>
  );
}

export default function AdminDonations() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload } = useAdminData("/admin/donations");
  const [query, setQuery] = useState("");
  const [urgency, setUrgency] = useState("all");
  const [sort, setSort] = useState("newest");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(null);
  const status = STATUS_TESTS[params.get("status")] ? params.get("status") : "all";
  const donations = useMemo(() => data || [], [data]);
  const now = Date.now();

  const setStatus = (v) => {
    setShown(PAGE);
    setParams(v === "all" ? {} : { status: v }, { replace: true });
  };
  const count = (k) => donations.filter((d) => STATUS_TESTS[k](d, now)).length;

  const rows = useMemo(() => {
    const at = Date.now();
    const list = donations.filter(
      (d) =>
        STATUS_TESTS[status](d, at) &&
        (urgency === "all" || d.urgency === urgency) &&
        matches(query, d.foodType, d.quantity, d.pickupAddress, d.donor?.name, d.donor?.email, d.claimedBy?.name),
    );
    if (sort === "expiry") list.sort((a, b) => new Date(a.expiryTime) - new Date(b.expiryTime));
    if (sort === "requests") list.sort((a, b) => (b.requestCount || 0) - (a.requestCount || 0));
    return list;
  }, [donations, status, urgency, query, sort]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("All donations")}
        description={t("Every donation on FoodBridge, from every donor, with where it is now.")}
        actions={
          <button onClick={reload} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      <div className="card mt-8 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4">
          <FilterTabs
            value={status}
            onChange={setStatus}
            options={[
              ["all", "All", count("all")],
              ["open", "Open", count("open")],
              ["claimed", "Approved", count("claimed")],
              ["picked_up", "Picked up", count("picked_up")],
              ["delivered", "Delivered", count("delivered")],
              ["expired", "Expired", count("expired")],
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchBox value={query} onChange={(v) => { setQuery(v); setShown(PAGE); }} placeholder="Search food, donor, NGO, address…" label="Search donations" />
            <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="input py-2 sm:w-44" aria-label={t("Urgency")}>
              <option value="all">{t("Any urgency")}</option>
              <option value="Urgent">{t("Urgent")}</option>
              <option value="Moderate">{t("Moderate")}</option>
              <option value="Low">{t("Low")}</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input py-2 sm:w-52" aria-label={t("Sort")}>
              <option value="newest">{t("Newest first")}</option>
              <option value="expiry">{t("Best before, soonest first")}</option>
              <option value="requests">{t("Most requests")}</option>
            </select>
          </div>
        </div>

        {error ? (
          <div className="p-4">
            <LoadError error={error} onRetry={reload} />
          </div>
        ) : loading ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{t("No donations match.")}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <TableHead>
                  <Th>{t("Food")}</Th>
                  <Th>{t("Donor")}</Th>
                  <Th>{t("Status")}</Th>
                  <Th>{t("Urgency")}</Th>
                  <Th className="text-right">{t("Requests")}</Th>
                  <Th>{t("NGO")}</Th>
                  <Th className="text-right">{t("Best before")}</Th>
                  <Th className="text-right">{t("Posted")}</Th>
                </TableHead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, shown).map((d) => {
                    const expired = isExpired(d, now);
                    return (
                      <tr
                        key={d._id}
                        onClick={() => setOpen(d)}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(d))}
                        tabIndex={0}
                        className="cursor-pointer transition hover:bg-slate-50/70 focus:bg-slate-50 focus:outline-none"
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <FoodThumb d={d} />
                            <div className="min-w-0">
                              <p className="max-w-[14rem] truncate font-medium text-slate-900">{d.foodType}</p>
                              <p className="max-w-[14rem] truncate text-xs text-slate-500">{d.quantity}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <p className="max-w-[12rem] truncate text-slate-700">{d.donor?.name || "—"}</p>
                          {d.donor?.suspended && <SuspendedTag />}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={expired ? "expired" : normaliseStatus(d.status)} />
                        </td>
                        <td className="px-3 py-3">
                          <UrgencyBadge urgency={d.urgency} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-700">
                          {d.requestCount || 0}
                          {d.pendingRequests > 0 && <span className="ml-1 text-xs text-amber-600">({t("{n} waiting", { n: d.pendingRequests })})</span>}
                        </td>
                        <td className="max-w-[12rem] truncate px-3 py-3 text-slate-600">{d.claimedBy?.name || "—"}</td>
                        <td className={`whitespace-nowrap px-3 py-3 text-right text-xs ${expired ? "text-red-600" : "text-slate-500"}`}>
                          {formatDateTime(d.expiryTime)}
                        </td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right text-xs text-slate-500">{d.createdAt ? timeAgo(d.createdAt) : ""}</td>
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

      {open && <DonationDialog d={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
