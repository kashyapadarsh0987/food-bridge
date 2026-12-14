import { useT } from "../../i18n/core";
import { AlertIcon, ClockIcon, CheckCircleIcon, InboxIcon, TruckIcon } from "./Icons";

const urgencyStyles = {
  Urgent: { cls: "bg-red-50 text-red-700 ring-red-600/20", dot: "bg-red-500", pulse: true },
  Moderate: { cls: "bg-amber-50 text-amber-700 ring-amber-600/20", dot: "bg-amber-500" },
  Low: { cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
};

export function UrgencyBadge({ urgency }) {
  const t = useT();
  const s = urgencyStyles[urgency] || { cls: "bg-slate-50 text-slate-600 ring-slate-500/20", dot: "bg-slate-400" };
  return (
    <span className={`badge ${s.cls}`} title={t("AI urgency classification")}>
      <span className="relative flex h-2 w-2">
        {s.pulse && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${s.dot} opacity-60`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${s.dot}`} />
      </span>
      {t(urgency || "Unrated")}
    </span>
  );
}

const statusStyles = {
  available: { cls: "bg-sky-50 text-sky-700 ring-sky-600/20", label: "Available", Icon: ClockIcon },
  requested: { cls: "bg-amber-50 text-amber-700 ring-amber-600/20", label: "Requested", Icon: InboxIcon },
  claimed: { cls: "bg-violet-50 text-violet-700 ring-violet-600/20", label: "Approved", Icon: CheckCircleIcon },
  picked_up: { cls: "bg-indigo-50 text-indigo-700 ring-indigo-600/20", label: "Picked up", Icon: TruckIcon },
  delivered: { cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", label: "Delivered", Icon: CheckCircleIcon },
  completed: { cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", label: "Delivered", Icon: CheckCircleIcon },
  expired: { cls: "bg-slate-100 text-slate-500 ring-slate-500/20", label: "Expired", Icon: AlertIcon },
};

export function StatusBadge({ status }) {
  const t = useT();
  const s = statusStyles[status] || { cls: "bg-slate-50 text-slate-600 ring-slate-500/20", label: status, Icon: ClockIcon };
  const { Icon } = s;
  return (
    <span className={`badge ${s.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {t(s.label)}
    </span>
  );
}

export function RoleBadge({ role }) {
  const t = useT();
  const styles = {
    donor: "bg-brand-50 text-brand-700 ring-brand-600/20",
    receiver: "bg-sky-50 text-sky-700 ring-sky-600/20",
    admin: "bg-slate-900 text-white ring-slate-900",
  };
  const labels = { donor: "Donor", receiver: "Receiver", admin: "Admin" };
  return <span className={`badge ${styles[role] || "bg-slate-50 text-slate-600 ring-slate-500/20"}`}>{t(labels[role] || role)}</span>;
}

const requestStyles = {
  pending: { cls: "bg-amber-50 text-amber-700 ring-amber-600/20", label: "Awaiting donor", Icon: ClockIcon },
  approved: { cls: "bg-brand-50 text-brand-700 ring-brand-600/20", label: "Approved for you", Icon: CheckCircleIcon },
  rejected: { cls: "bg-slate-100 text-slate-500 ring-slate-500/20", label: "Not selected", Icon: AlertIcon },
};

export function RequestBadge({ status }) {
  const t = useT();
  const s = requestStyles[status] || requestStyles.pending;
  const { Icon } = s;
  return (
    <span className={`badge ${s.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {t(s.label)}
    </span>
  );
}
