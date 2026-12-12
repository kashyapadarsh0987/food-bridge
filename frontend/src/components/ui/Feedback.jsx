import { AlertIcon, CheckCircleIcon, InfoIcon, InboxIcon } from "./Icons";

export function Spinner({ className = "h-4 w-4" }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const alertStyles = {
  error: { cls: "bg-red-50 text-red-800 ring-red-600/15", Icon: AlertIcon, icon: "text-red-500" },
  success: { cls: "bg-emerald-50 text-emerald-800 ring-emerald-600/15", Icon: CheckCircleIcon, icon: "text-emerald-500" },
  info: { cls: "bg-sky-50 text-sky-800 ring-sky-600/15", Icon: InfoIcon, icon: "text-sky-500" },
  warning: { cls: "bg-amber-50 text-amber-900 ring-amber-600/20", Icon: AlertIcon, icon: "text-amber-500" },
};

export function Alert({ type = "info", title, children, action, className = "" }) {
  const s = alertStyles[type];
  const { Icon } = s;
  return (
    <div role={type === "error" ? "alert" : "status"} className={`flex gap-3 rounded-xl p-4 text-sm ring-1 ring-inset ${s.cls} ${className}`}>
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.icon}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = InboxIcon, title, description, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "brand", hint, delta, loading }) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    sky: "bg-sky-50 text-sky-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
    violet: "bg-violet-50 text-violet-600",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-2 h-8 w-16 animate-pulse rounded-md bg-slate-100" />
      ) : (
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-slate-900">{value}</p>
      )}
      {(hint || delta) && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          {delta && (
            <span className="inline-flex items-center rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">{delta}</span>
          )}
          {hint && <span>{hint}</span>}
        </p>
      )}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="card animate-pulse p-5">
      <div className="flex justify-between">
        <div className="h-5 w-40 rounded bg-slate-100" />
        <div className="h-5 w-16 rounded-full bg-slate-100" />
      </div>
      <div className="mt-3 h-4 w-24 rounded bg-slate-100" />
      <div className="mt-5 space-y-2">
        <div className="h-3.5 w-3/4 rounded bg-slate-100" />
        <div className="h-3.5 w-1/2 rounded bg-slate-100" />
      </div>
      <div className="mt-5 h-20 rounded-xl bg-slate-50" />
    </div>
  );
}
