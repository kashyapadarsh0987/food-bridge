import { useEffect, useRef, useState } from "react";
import api from "../../api";
import Modal from "../ui/Modal";
import { Spinner } from "../ui/Feedback";
import { KeyIcon, RefreshIcon, TruckIcon } from "../ui/Icons";
import { useToast } from "../ui/toast-context";
import { useT } from "../../i18n/core";

// Donor side: the 4-digit code the NGO must enter when they collect the food.
export function PickupCodeBox({ donation }) {
  const t = useT();
  const { notify } = useToast();
  // A code made with "New code" shows until the donation reloads with it.
  const [renewed, setRenewed] = useState({ from: null, code: null });
  const [busy, setBusy] = useState(false);
  const code = renewed.from === donation.pickupCode ? renewed.code : donation.pickupCode;

  if (!code) return null;

  const renew = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/donations/${donation._id}/pickup-code`);
      setRenewed({ from: donation.pickupCode, code: data.pickupCode });
      notify({ type: "success", title: t("New pickup code ready"), message: t("The old code no longer works.") });
    } catch (err) {
      notify({ type: "error", title: t("Couldn't make a new code"), message: t(err.response?.data?.message || "Please try again") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
          <KeyIcon className="h-4 w-4" /> {t("Pickup code")}
        </p>
        <button onClick={renew} disabled={busy} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
          {busy ? <Spinner className="h-3 w-3" /> : <RefreshIcon className="h-3.5 w-3.5" />} {t("New code")}
        </button>
      </div>
      <p className="mt-2 flex gap-2" aria-label={t("Pickup code {code}", { code: code.split("").join(" ") })}>
        {code.split("").map((digit, i) => (
          <span key={i} className="grid h-11 w-10 place-items-center rounded-lg bg-white text-2xl font-bold tabular-nums text-slate-900 shadow-sm ring-1 ring-brand-200">
            {digit}
          </span>
        ))}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {t("Tell this code to the NGO only when they are with you collecting the food. Their pickup is confirmed once they enter it.")}
      </p>
    </div>
  );
}

// NGO side: enter the donor's code to confirm the pickup.
export function PickupCodeDialog({ open, request, onClose, onConfirmed }) {
  const t = useT();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  // The parent gives each request its own key, so the form starts empty every time.
  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(id);
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(code)) {
      setError(t("Enter all 4 digits"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.patch(`/requests/${request._id}/pickup`, { code });
      onConfirmed?.();
    } catch (err) {
      const d = err.response?.data || {};
      if (d.code === "CODE_LOCKED") setError(t("Too many wrong codes. Ask the donor to make a new pickup code."));
      else if (d.code === "CODE_WRONG" && d.triesLeft) setError(t("That code doesn't match. {n} tries left.", { n: d.triesLeft }));
      else setError(t(d.message || "Couldn't confirm the pickup. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={t("Confirm pickup")}
      description={t("Ask the donor for their 4-digit pickup code and enter it here.")}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="pickup-code" className="label">
            {t("Pickup code")}
          </label>
          <input
            ref={inputRef}
            id="pickup-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className="input text-center text-3xl font-bold tracking-[0.6em] tabular-nums"
            placeholder="••••"
          />
          {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
        </div>
        <p className="text-xs text-slate-500">{t("The code proves you collected the food in person, so no pickup can be marked by mistake.")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            {t("Cancel")}
          </button>
          <button type="submit" disabled={busy || code.length !== 4} className="btn btn-primary">
            {busy ? <Spinner /> : <TruckIcon className="h-4 w-4" />} {t("Confirm pickup")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
