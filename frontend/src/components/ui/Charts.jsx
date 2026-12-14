// Small dependency-free charts drawn with SVG and CSS.

import { useT } from "../../i18n/core";

// Vertical bars, one per day. `data` is [{ label, value, title }].
export function BarChart({ data, height = 180, color = "#059669", emptyText = "No activity yet" }) {
  const t = useT();
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const ticks = [max, Math.round(max / 2), 0].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div>
      <div className="relative flex gap-3" style={{ height }}>
        {/* y-axis */}
        <div className="flex w-6 flex-col justify-between text-right text-[11px] tabular-nums text-slate-400">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-slate-200" />
            ))}
          </div>
          <div className="relative flex h-full items-end gap-1.5 sm:gap-2">
            {data.map((d, i) => (
              <div key={i} className="group relative flex h-full flex-1 items-end">
                <div
                  className="w-full rounded-t-md transition-all duration-300 group-hover:opacity-80"
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 4 : 0, background: color }}
                />
                <span className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow group-hover:block">
                  {d.title || `${d.label}: ${d.value}`}
                </span>
              </div>
            ))}
          </div>
          {total === 0 && (
            <div className="absolute inset-0 grid place-items-center text-sm text-slate-400">{t(emptyText)}</div>
          )}
        </div>
      </div>
      <div className="ml-9 mt-2 flex gap-1.5 sm:gap-2">
        {data.map((d, i) => (
          <span key={i} className="flex-1 truncate text-center text-[10px] text-slate-400">
            {i % 2 === 0 || data.length <= 7 ? d.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

// Ring chart with a legend. `parts` is [{ label, value, color }].
export function DonutChart({ parts, centerLabel = "Total", size = 148 }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 15.915; // circumference 100
  let offset = 25;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-0">
          <circle cx="21" cy="21" r={r} fill="none" stroke="#f1f5f9" strokeWidth="5" />
          {total > 0 &&
            parts
              .filter((p) => p.value > 0)
              .map((p) => {
                const pct = (p.value / total) * 100;
                const el = (
                  <circle
                    key={p.label}
                    cx="21"
                    cy="21"
                    r={r}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="5"
                    strokeDasharray={`${pct} ${100 - pct}`}
                    strokeDashoffset={offset}
                  >
                    <title>{`${p.label}: ${p.value}`}</title>
                  </circle>
                );
                offset -= pct;
                return el;
              })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900">{total.toLocaleString()}</p>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{centerLabel}</p>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="flex-1 text-slate-600">{p.label}</span>
            <span className="font-semibold tabular-nums text-slate-900">{p.value.toLocaleString()}</span>
            <span className="w-10 text-right text-xs tabular-nums text-slate-400">
              {total ? `${Math.round((p.value / total) * 100)}%` : "0%"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Thin horizontal progress bar with a label.
export function ProgressRow({ label, value, max, color = "#059669", suffix = "" }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate font-medium text-slate-700">{label}</span>
        <span className="shrink-0 tabular-nums text-slate-500">
          {value.toLocaleString()}
          {suffix}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
