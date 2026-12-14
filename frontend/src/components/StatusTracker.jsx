import { STAGES, normaliseStatus, stageIndex, stageTime } from "../lib/status";
import { formatDateTime } from "../lib/format";
import { CheckIcon } from "./ui/Icons";
import { useT } from "../i18n/core";

// Five-step progress bar: Available -> Requested -> Approved -> Picked up -> Delivered.
export default function StatusTracker({ donation, compact = false }) {
  const t = useT();
  const current = stageIndex(donation?.status);
  const done = normaliseStatus(donation?.status) === "delivered";

  return (
    <ol className="flex items-start" aria-label={t("Pickup progress")}>
      {STAGES.map((s, i) => {
        const reached = i <= current;
        const isCurrent = i === current && !done;
        const at = stageTime(donation, s.key);
        return (
          <li key={s.key} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                className={`absolute right-1/2 top-2.5 h-0.5 w-full -translate-y-1/2 ${i <= current ? "bg-brand-500" : "bg-slate-200"}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative grid h-5 w-5 place-items-center rounded-full text-white ring-4 ring-white ${
                reached ? "bg-brand-600" : "bg-slate-200"
              } ${isCurrent ? "outline-2 outline-offset-1 outline-brand-300" : ""}`}
              title={at ? `${t(s.label)} · ${formatDateTime(at)}` : t(s.label)}
            >
              {reached && <CheckIcon className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span
              className={`mt-1.5 text-[11px] leading-tight ${
                isCurrent ? "font-semibold text-brand-700" : reached ? "font-medium text-slate-700" : "text-slate-400"
              }`}
            >
              {t(s.label)}
            </span>
            {!compact && at && reached && <span className="mt-0.5 text-[10px] text-slate-400">{formatDateTime(at)}</span>}
          </li>
        );
      })}
    </ol>
  );
}
