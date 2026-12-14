import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "./Icons";
import { useT } from "../../i18n/core";

const tx = (t, v) => (typeof v === "string" ? t(v) : v);

// String labels and hints are translated here, so callers can pass plain English.
export function Field({ label, hint, htmlFor, children, optional }) {
  const t = useT();
  return (
    <div>
      {label && (
        <label htmlFor={htmlFor} className="field-label">
          {tx(t, label)}
          {optional && <span className="ml-1 font-normal text-slate-400">({t("optional")})</span>}
        </label>
      )}
      {children}
      {hint && <p className="field-hint">{tx(t, hint)}</p>}
    </div>
  );
}

export function IconInput({ icon: Icon, className = "", ...props }) {
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />}
      <input {...props} className={`input ${Icon ? "input-icon" : ""} ${className}`} />
    </div>
  );
}

export function PasswordInput({ icon: Icon, ...props }) {
  const [show, setShow] = useState(false);
  const t = useT();
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />}
      <input {...props} type={show ? "text" : "password"} className={`input pr-11 ${Icon ? "input-icon" : ""}`} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-600"
        aria-label={t(show ? "Hide password" : "Show password")}
      >
        {show ? <EyeOffIcon className="h-4.5 w-4.5" /> : <EyeIcon className="h-4.5 w-4.5" />}
      </button>
    </div>
  );
}
