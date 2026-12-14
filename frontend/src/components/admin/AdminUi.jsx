// Small building blocks shared by the admin pages.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { photoUrl } from "../../api";
import { Alert } from "../ui/Feedback";
import { ArrowRightIcon, PackageIcon, SearchIcon } from "../ui/Icons";
import { useT } from "../../i18n/core";

// Loads one admin endpoint. A 404 almost always means the backend wasn't redeployed yet.
export function useAdminData(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(path);
      setData(res.data);
      setError("");
    } catch (err) {
      setError(
        err.response?.status === 404
          ? "The server needs the latest update for this page. Redeploy the backend on Render."
          : err.response?.data?.message || "Couldn't reach the server. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, loading, error, reload };
}

export function LoadError({ error, onRetry }) {
  const t = useT();
  return (
    <Alert
      type="error"
      title={t("Couldn't load this page")}
      action={
        onRetry && (
          <button onClick={onRetry} className="btn btn-secondary btn-sm">
            {t("Try again")}
          </button>
        )
      }
    >
      {t(error)}
    </Alert>
  );
}

export function Panel({ title, description, action, children, className = "", bodyClass = "p-5" }) {
  return (
    <section className={`card flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
      <div className={`flex-1 ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function PanelLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
      {children} <ArrowRightIcon className="h-3.5 w-3.5" />
    </Link>
  );
}

// Row of pill buttons with counts. `options` is [[value, label, count]].
export function FilterTabs({ value, onChange, options }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
      {options.map(([v, label, count]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            value === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {t(label)}
          {count !== undefined && (
            <span className={`ml-1.5 text-xs tabular-nums ${value === v ? "text-brand-600" : "text-slate-400"}`}>{count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label }) {
  const t = useT();
  return (
    <div className="relative w-full sm:w-72">
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t(placeholder)}
        className="input py-2 pl-9"
        aria-label={t(label || placeholder)}
      />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}

export function Th({ children, className = "" }) {
  return <th className={`px-3 py-2.5 first:pl-5 last:pr-5 ${className}`}>{children}</th>;
}

export function TableHead({ children }) {
  return (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
        {children}
      </tr>
    </thead>
  );
}

export function FoodThumb({ d }) {
  const src = photoUrl(d);
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-300">
      {src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <PackageIcon className="h-5 w-5" />}
    </span>
  );
}

export function SuspendedTag() {
  const t = useT();
  return <span className="badge bg-red-50 text-red-700 ring-red-600/20">{t("Suspended")}</span>;
}

// Shows "Showing 50 of 120" under long tables, with a button for more.
export function MoreRows({ shown, total, onMore }) {
  const t = useT();
  if (shown >= total) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
      <span>{t("Showing {shown} of {total}", { shown, total })}</span>
      <button onClick={onMore} className="btn btn-secondary btn-sm">
        {t("Show more")}
      </button>
    </div>
  );
}

export const matches = (q, ...parts) => {
  const s = q.trim().toLowerCase();
  return !s || parts.filter(Boolean).join(" ").toLowerCase().includes(s);
};
