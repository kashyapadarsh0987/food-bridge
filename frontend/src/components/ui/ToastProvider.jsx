import { useCallback, useMemo, useRef, useState } from "react";
import { ToastContext } from "./toast-context";
import { useT } from "../../i18n/core";
import { AlertIcon, CheckCircleIcon, InfoIcon, XIcon } from "./Icons";

const styles = {
  success: { Icon: CheckCircleIcon, icon: "text-emerald-500" },
  error: { Icon: AlertIcon, icon: "text-red-500" },
  info: { Icon: InfoIcon, icon: "text-sky-500" },
};

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const tr = useT();
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback(
    ({ type = "info", title, message, duration = 4500 }) => {
      const id = ++idRef.current;
      setToasts((t) => [...t, { id, type, title, message }]);
      if (duration) setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:bottom-auto sm:top-4 sm:items-end">
        {toasts.map((t) => {
          const { Icon, icon } = styles[t.type] || styles.info;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm animate-slide-up gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lift"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${icon}`} />
              <div className="min-w-0 flex-1 text-sm">
                {t.title && <p className="font-semibold text-slate-900">{tr(t.title)}</p>}
                {t.message && <p className="mt-0.5 text-slate-600">{tr(t.message)}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="-m-1 rounded p-1 text-slate-400 hover:text-slate-600" aria-label={tr("Dismiss")}>
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
