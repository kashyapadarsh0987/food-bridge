import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import { RoleBadge, UrgencyBadge, StatusBadge } from "../components/ui/Badges";
import { useToast } from "../components/ui/toast-context";
import { Alert, EmptyState, Spinner, StatCard } from "../components/ui/Feedback";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  MailIcon,
  PhoneIcon,
  RefreshIcon,
  ScaleIcon,
  SearchIcon,
  ShieldIcon,
  UsersIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { formatDate, timeAgo } from "../lib/format";
import { isOpen } from "../lib/status";
import { locale, useT } from "../i18n/core";

function UsersTable() {
  const t = useT();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/users");
      setUsers(data);
      setError("");
    } catch (err) {
      setError(err.response?.status === 404 ? "The server needs the latest update to list users" : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: users.length,
      donor: users.filter((u) => u.role === "donor").length,
      receiver: users.filter((u) => u.role === "receiver").length,
      admin: users.filter((u) => u.role === "admin").length,
    }),
    [users],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (role === "all" || u.role === role) &&
        (!q || [u.name, u.email, u.phone].filter(Boolean).join(" ").toLowerCase().includes(q)),
    );
  }, [users, role, query]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[
            ["all", "All"],
            ["donor", "Donors"],
            ["receiver", "NGOs"],
            ["admin", "Admins"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setRole(value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                role === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t(label)}
              <span className={`ml-1.5 text-xs ${role === value ? "text-brand-600" : "text-slate-400"}`}>{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search name, email, phone…")}
              className="input py-2 pl-9"
              aria-label={t("Search users")}
            />
          </div>
          <button onClick={load} className="btn btn-secondary" aria-label={t("Refresh users")}>
            <RefreshIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <div className="p-4">
          <Alert type="error" title={t("Couldn't load users")}>
            {t(error)}.
          </Alert>
        </div>
      ) : loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-500">{t("No users match.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2.5">{t("User")}</th>
                <th className="px-3 py-2.5">{t("Role")}</th>
                <th className="px-3 py-2.5">{t("Status")}</th>
                <th className="px-3 py-2.5">{t("Phone")}</th>
                <th className="px-3 py-2.5 text-right">{t("Donations")}</th>
                <th className="px-5 py-2.5 text-right">{t("Joined")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((u) => (
                <tr key={u._id} className="transition hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="max-w-[16rem] truncate font-medium text-slate-900">{u.name}</p>
                        <p className="max-w-[16rem] truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <RoleBadge role={u.role} />
                  </td>
                  <td className="px-3 py-3">
                    {u.isVerified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircleIcon className="h-4 w-4" /> {t("Verified")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <ClockIcon className="h-4 w-4" /> {t("Pending")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">{u.phone || "—"}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">{u.role === "donor" ? u.donations : "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right text-xs text-slate-500">
                    {u.createdAt ? formatDate(u.createdAt) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const t = useT();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "users" ? "users" : "verify";
  const [pending, setPending] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [approvingId, setApprovingId] = useState(null);
  const [approvedCount, setApprovedCount] = useState(0);
  const [impact, setImpact] = useState(null);

  const loadPending = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/unverified");
      setPending(data);
      setError("");
    } catch {
      setError("Failed to load pending receivers");
    }
  }, []);

  const loadDonations = useCallback(async () => {
    try {
      const { data } = await api.get("/donations");
      setDonations(data);
    } catch {
      // Overview numbers are secondary; the approvals list still works.
    }
  }, []);

  const loadImpact = useCallback(async () => {
    try {
      const { data } = await api.get("/stats/me");
      setImpact(data);
    } catch {
      setImpact(null);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadPending(), loadDonations(), loadImpact()]);
    setLoading(false);
  }, [loadPending, loadDonations, loadImpact]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApprove = async (u) => {
    setApprovingId(u._id);
    try {
      await api.patch(`/admin/verify/${u._id}`);
      setApprovedCount((c) => c + 1);
      notify({
        type: "success",
        title: t("Receiver verified"),
        message: t("{name} can now request donations. We've emailed them.", { name: u.name }),
      });
      loadPending();
    } catch (err) {
      notify({ type: "error", title: "Couldn't approve", message: err.response?.data?.message || "Failed to approve" });
    } finally {
      setApprovingId(null);
    }
  };

  const available = donations.filter(isOpen);
  const recent = donations.slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("Keep FoodBridge trusted")}
        description={t("Verify NGOs and volunteers before they can request food, and manage everyone on the platform.")}
        actions={
          <button onClick={loadAll} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      <div className="mt-6 flex gap-6 border-b border-slate-200" role="tablist">
        {[
          ["verify", "Verifications", pending.length],
          ["users", "Users", null],
        ].map(([value, label, count]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setSearchParams(value === "users" ? { tab: "users" } : {}, { replace: true })}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-semibold transition ${
              tab === value ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t(label)}
            {count > 0 && <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">{count}</span>}
          </button>
        ))}
      </div>

      {tab === "users" ? (
        <div className="mt-6">
          <UsersTable />
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label={t("Pending verifications")}
              value={pending.length}
              icon={ShieldIcon}
              tone={pending.length ? "amber" : "brand"}
              loading={loading}
              hint={approvedCount ? t("{n} approved this session", { n: approvedCount }) : undefined}
            />
            <StatCard
              label={t("Open donations")}
              value={available.length}
              icon={ClockIcon}
              tone="sky"
              loading={loading}
              hint={t("{n} posted in total", { n: donations.length })}
            />
            <StatCard
              label={t("Meals rescued")}
              value={(impact?.mealsRescued ?? 0).toLocaleString(locale())}
              icon={UtensilsIcon}
              tone="brand"
              loading={loading}
              hint={t("{n} donations collected", { n: impact?.donationsRescued ?? 0 })}
            />
            <StatCard
              label={t("Food rescued")}
              value={`${Number(impact?.kgRescued || 0).toLocaleString(locale(), { maximumFractionDigits: 1 })} kg`}
              icon={ScaleIcon}
              tone="violet"
              loading={loading}
            />
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            {/* Pending approvals */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                  {t("Pending receiver approvals")}
                  {pending.length > 0 && (
                    <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">{pending.length}</span>
                  )}
                </h2>
              </div>

              {error ? (
                <Alert
                  type="error"
                  title={t("Couldn't load approvals")}
                  action={
                    <button onClick={loadAll} className="btn btn-secondary btn-sm">
                      {t("Try again")}
                    </button>
                  }
                >
                  {t(error)}.
                </Alert>
              ) : loading ? (
                <div className="card divide-y divide-slate-100">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex animate-pulse items-center gap-4 p-5">
                      <div className="h-10 w-10 rounded-full bg-slate-100" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-40 rounded bg-slate-100" />
                        <div className="h-3 w-56 rounded bg-slate-100" />
                      </div>
                      <div className="h-8 w-24 rounded-lg bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : pending.length === 0 ? (
                <EmptyState
                  icon={CheckCircleIcon}
                  title={t("You're all caught up")}
                  description={t("No receivers are waiting for verification right now. New NGO and volunteer sign-ups will appear here.")}
                />
              ) : (
                <ul className="card divide-y divide-slate-100 overflow-hidden">
                  {pending.map((u) => (
                    <li
                      key={u._id}
                      className="flex flex-col gap-4 p-5 transition hover:bg-slate-50/60 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <Avatar name={u.name} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{u.name}</p>
                          <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <MailIcon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{u.email}</span>
                            </span>
                            {u.phone && (
                              <span className="flex items-center gap-1.5">
                                <PhoneIcon className="h-4 w-4" /> {u.phone}
                              </span>
                            )}
                          </div>
                          {u.createdAt && (
                            <p className="mt-1 text-xs text-slate-400">
                              {t("Signed up {time}", { time: formatDate(u.createdAt) })} · {timeAgo(u.createdAt)}
                            </p>
                          )}
                        </div>
                      </div>
                      <button onClick={() => handleApprove(u)} disabled={!!approvingId} className="btn btn-primary shrink-0">
                        {approvingId === u._id ? <Spinner /> : <CheckIcon className="h-4 w-4" />}
                        {t(approvingId === u._id ? "Verifying…" : "Verify receiver")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-4 flex items-start gap-2 text-xs text-slate-500">
                <UsersIcon className="mt-0.5 h-4 w-4 shrink-0" />
                {t("Verified receivers can request donations. Check that the organisation is genuine before approving.")}
              </p>
            </section>

            {/* Recent activity */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">{t("Recent donations")}</h2>
                <Link
                  to="/donations"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  {t("View all")} <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>
              <div className="card overflow-hidden">
                {loading ? (
                  <div className="space-y-4 p-5">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                    ))}
                  </div>
                ) : recent.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">{t("No donations yet.")}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recent.map((d) => (
                      <li key={d._id} className="flex items-center gap-3 px-5 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{d.foodType}</p>
                          <p className="truncate text-xs text-slate-500">
                            {d.quantity} · {d.donor?.name || t("Unknown donor")}
                            {d.createdAt ? ` · ${timeAgo(d.createdAt)}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <UrgencyBadge urgency={d.urgency} />
                          <StatusBadge status={d.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
