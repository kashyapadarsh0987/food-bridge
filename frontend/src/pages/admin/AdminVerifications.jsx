import { useState } from "react";
import api from "../../api";
import PageHeader from "../../components/layout/PageHeader";
import Avatar from "../../components/ui/Avatar";
import { useToast } from "../../components/ui/toast-context";
import { EmptyState, Spinner } from "../../components/ui/Feedback";
import { CheckCircleIcon, CheckIcon, MailIcon, PhoneIcon, RefreshIcon, UsersIcon } from "../../components/ui/Icons";
import { LoadError, SuspendedTag, useAdminData } from "../../components/admin/AdminUi";
import { formatDate, timeAgo } from "../../lib/format";
import { useT } from "../../i18n/core";

export default function AdminVerifications() {
  const t = useT();
  const { notify } = useToast();
  const { data, setData, loading, error, reload } = useAdminData("/admin/unverified");
  const [approvingId, setApprovingId] = useState(null);
  const [approved, setApproved] = useState([]);
  const pending = data || [];

  const handleApprove = async (u) => {
    setApprovingId(u._id);
    try {
      await api.patch(`/admin/verify/${u._id}`);
      setData((list) => (list || []).filter((x) => x._id !== u._id));
      setApproved((list) => [u, ...list]);
      notify({
        type: "success",
        title: t("Receiver verified"),
        message: t("{name} can now request donations. We've emailed them.", { name: u.name }),
      });
    } catch (err) {
      notify({ type: "error", title: t("Couldn't approve"), message: t(err.response?.data?.message || "Failed to approve") });
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("NGO verifications")}
        description={t("Check each organisation is genuine before it can request food.")}
        actions={
          <button onClick={reload} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      <div className="mt-8">
        {error ? (
          <LoadError error={error} onRetry={reload} />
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
          <>
            <p className="mb-3 text-sm font-medium text-slate-600">
              {pending.length === 1 ? t("1 organisation waiting") : t("{n} organisations waiting", { n: pending.length })}
            </p>
            <ul className="card divide-y divide-slate-100 overflow-hidden">
              {pending.map((u) => (
                <li key={u._id} className="flex flex-col gap-4 p-5 transition hover:bg-slate-50/60 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Avatar name={u.name} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                        <span className="truncate">{u.name}</span>
                        {u.suspended && <SuspendedTag />}
                      </p>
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
          </>
        )}

        {approved.length > 0 && (
          <div className="mt-8">
            <h2 className="text-sm font-semibold text-slate-900">{t("Verified just now")}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {approved.map((u) => (
                <li key={u._id} className="badge bg-emerald-50 text-emerald-700 ring-emerald-600/20">
                  <CheckCircleIcon className="h-3.5 w-3.5" /> {u.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-6 flex items-start gap-2 text-xs text-slate-500">
          <UsersIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {t("Verified receivers can request donations. Check that the organisation is genuine before approving.")}
        </p>
      </div>
    </div>
  );
}
