import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../../api";
import PageHeader from "../../components/layout/PageHeader";
import Avatar from "../../components/ui/Avatar";
import Modal from "../../components/ui/Modal";
import { RoleBadge } from "../../components/ui/Badges";
import { useToast } from "../../components/ui/toast-context";
import { Spinner } from "../../components/ui/Feedback";
import { CheckCircleIcon, ClockIcon, RefreshIcon, StarIcon } from "../../components/ui/Icons";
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
import { formatDate } from "../../lib/format";
import { getUser } from "../../lib/session";
import { useT } from "../../i18n/core";

const PAGE = 50;

const TESTS = {
  all: () => true,
  donor: (u) => u.role === "donor",
  receiver: (u) => u.role === "receiver",
  pending: (u) => u.role === "receiver" && !u.isVerified,
  admin: (u) => u.role === "admin",
  suspended: (u) => u.suspended,
};

function SuspendDialog({ user, onClose, onDone }) {
  const t = useT();
  const { notify } = useToast();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch(`/admin/users/${user._id}/suspend`, { suspended: true, reason });
      notify({ type: "success", title: t("Account suspended"), message: t("{name} can't log in until you restore the account.", { name: user.name }) });
      onDone(data.user);
    } catch (err) {
      notify({ type: "error", title: t("Couldn't suspend"), message: t(err.response?.data?.message || "Please try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="md" title={t("Suspend {name}?", { name: user.name })} description={user.email}>
      <form onSubmit={submit} className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>{t("They can't log in or use FoodBridge until you restore the account.")}</li>
          <li>{t("Their open donations are hidden, and their new requests can't be approved.")}</li>
          <li>{t("Nothing is deleted. You can restore the account at any time.")}</li>
        </ul>
        <div>
          <label htmlFor="suspend-reason" className="field-label">
            {t("Reason (only admins see this)")}
          </label>
          <textarea
            id="suspend-reason"
            className="input min-h-20"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("For example: fake organisation, repeated no-shows")}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            {t("Cancel")}
          </button>
          <button type="submit" disabled={saving} className="btn bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500">
            {saving && <Spinner />} {t("Suspend account")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const t = useT();
  const me = getUser();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const { data, setData, loading, error, reload } = useAdminData("/admin/users");
  const [query, setQuery] = useState(params.get("q") || "");
  const [shown, setShown] = useState(PAGE);
  const [suspending, setSuspending] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const filter = params.get("show") || "all";
  const users = useMemo(() => data || [], [data]);

  const setFilter = (v) => {
    setShown(PAGE);
    const next = new URLSearchParams(params);
    if (v === "all") next.delete("show");
    else next.set("show", v);
    setParams(next, { replace: true });
  };

  const count = (k) => users.filter(TESTS[k]).length;

  const rows = useMemo(
    () => users.filter((u) => (TESTS[filter] || TESTS.all)(u) && matches(query, u.name, u.email, u.phone)),
    [users, filter, query],
  );

  const replaceUser = (updated) => setData((list) => (list || []).map((u) => (u._id === updated._id ? { ...u, ...updated } : u)));

  const restore = async (u) => {
    setBusyId(u._id);
    try {
      const { data: res } = await api.patch(`/admin/users/${u._id}/suspend`, { suspended: false });
      replaceUser(res.user);
      notify({ type: "success", title: t("Account restored"), message: t("{name} can log in again.", { name: u.name }) });
    } catch (err) {
      notify({ type: "error", title: t("Couldn't restore"), message: t(err.response?.data?.message || "Please try again.") });
    } finally {
      setBusyId(null);
    }
  };

  const verify = async (u) => {
    setBusyId(u._id);
    try {
      await api.patch(`/admin/verify/${u._id}`);
      replaceUser({ _id: u._id, isVerified: true });
      notify({ type: "success", title: t("Receiver verified"), message: t("{name} can now request donations. We've emailed them.", { name: u.name }) });
    } catch (err) {
      notify({ type: "error", title: t("Couldn't approve"), message: t(err.response?.data?.message || "Failed to approve") });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t("Admin console")}
        title={t("Users")}
        description={t("Everyone on FoodBridge. Verify NGOs, and suspend accounts that break the rules.")}
        actions={
          <button onClick={reload} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> {t("Refresh")}
          </button>
        }
      />

      <div className="card mt-8 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center xl:justify-between">
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              ["all", "All", count("all")],
              ["donor", "Donors", count("donor")],
              ["receiver", "NGOs", count("receiver")],
              ["pending", "Waiting for verification", count("pending")],
              ["admin", "Admins", count("admin")],
              ["suspended", "Suspended", count("suspended")],
            ]}
          />
          <SearchBox value={query} onChange={(v) => { setQuery(v); setShown(PAGE); }} placeholder="Search name, email, phone…" label="Search users" />
        </div>

        {error ? (
          <div className="p-4">
            <LoadError error={error} onRetry={reload} />
          </div>
        ) : loading ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{t("No users match.")}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <TableHead>
                  <Th>{t("User")}</Th>
                  <Th>{t("Role")}</Th>
                  <Th>{t("Status")}</Th>
                  <Th>{t("Phone")}</Th>
                  <Th className="text-right">{t("Activity")}</Th>
                  <Th className="text-right">{t("Rating")}</Th>
                  <Th className="text-right">{t("Joined")}</Th>
                  <Th className="text-right">{t("Actions")}</Th>
                </TableHead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, shown).map((u) => {
                    const isAdmin = u.role === "admin" || u.protectedAdmin;
                    const isMe = String(u._id) === String(me?.id);
                    return (
                      <tr key={u._id} className={`transition hover:bg-slate-50/70 ${u.suspended ? "bg-red-50/30" : ""}`}>
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={u.name} size="sm" />
                            <div className="min-w-0">
                              <p className="max-w-[16rem] truncate font-medium text-slate-900">
                                {u.name} {isMe && <span className="text-xs font-normal text-slate-400">({t("you")})</span>}
                              </p>
                              <p className="max-w-[16rem] truncate text-xs text-slate-500">{u.email}</p>
                              {u.suspended && u.suspendedReason && (
                                <p className="max-w-[16rem] truncate text-xs text-red-600" title={u.suspendedReason}>
                                  {u.suspendedReason}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <RoleBadge role={u.role} />
                        </td>
                        <td className="px-3 py-3">
                          {u.suspended ? (
                            <SuspendedTag />
                          ) : u.isVerified ? (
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
                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-600">
                          {u.role === "donor"
                            ? t("{n} donations", { n: u.donations || 0 })
                            : u.role === "receiver"
                              ? t("{n} pickups", { n: u.pickups || 0 })
                              : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs">
                          {u.ratingCount ? (
                            <span className={`inline-flex items-center gap-1 font-semibold ${u.ratingAvg < 3 ? "text-red-600" : "text-slate-700"}`}>
                              <StarIcon className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {u.ratingAvg}
                              <span className="font-normal text-slate-400">({u.ratingCount})</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-500">{u.createdAt ? formatDate(u.createdAt) : ""}</td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                          {isAdmin ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <div className="flex justify-end gap-2">
                              {u.role === "receiver" && !u.isVerified && !u.suspended && (
                                <button onClick={() => verify(u)} disabled={busyId === u._id} className="btn btn-primary btn-sm">
                                  {t("Verify")}
                                </button>
                              )}
                              {u.suspended ? (
                                <button onClick={() => restore(u)} disabled={busyId === u._id} className="btn btn-secondary btn-sm">
                                  {busyId === u._id && <Spinner className="h-3.5 w-3.5" />} {t("Restore")}
                                </button>
                              ) : (
                                <button
                                  onClick={() => setSuspending(u)}
                                  disabled={busyId === u._id}
                                  className="btn btn-sm bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                                >
                                  {t("Suspend")}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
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

      {suspending && (
        <SuspendDialog
          user={suspending}
          onClose={() => setSuspending(null)}
          onDone={(updated) => {
            replaceUser(updated);
            setSuspending(null);
          }}
        />
      )}
    </div>
  );
}
