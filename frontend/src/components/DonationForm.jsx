import { lazy, Suspense, useRef, useState } from "react";
import { Field } from "./ui/FormField";
import { Alert, Spinner } from "./ui/Feedback";
import { CameraIcon, CrosshairIcon, MapPinIcon, SearchIcon, SparklesIcon, TrashIcon } from "./ui/Icons";
import { compressImage } from "../lib/image";
import { getCurrentPosition, reverseGeocode, searchAddress } from "../lib/geo";
import { useT } from "../i18n/core";

const LocationPicker = lazy(() => import("./map/LocationPicker"));

const empty = { foodType: "", quantity: "", weightKg: "", description: "", pickupAddress: "", expiryTime: "" };

// Format a Date as the value a datetime-local input expects, in local time.
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const presets = [
  { label: "In 2 hours", hours: 2 },
  { label: "In 6 hours", hours: 6 },
  { label: "Tomorrow", hours: 24 },
  { label: "In 3 days", hours: 72 },
];

export default function DonationForm({ onSubmit, onCancel }) {
  const t = useT();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState(null); // data URL
  const [photoBusy, setPhotoBusy] = useState(false);
  const [location, setLocation] = useState(null); // { lat, lng }
  const [showMap, setShowMap] = useState(false);
  const [locBusy, setLocBusy] = useState("");
  const [locError, setLocError] = useState("");
  const [locNote, setLocNote] = useState("");
  const fileRef = useRef(null);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setPhotoBusy(true);
    try {
      setPhoto(await compressImage(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  // Fill the address box from a map position, unless the donor already typed one.
  const fillAddressFrom = async (pos, { overwrite = false } = {}) => {
    if (!overwrite && form.pickupAddress.trim()) return;
    setLocNote("Looking up the address…");
    try {
      const address = await reverseGeocode(pos);
      if (address) {
        setForm((f) => (overwrite || !f.pickupAddress.trim() ? { ...f, pickupAddress: address } : f));
        setLocNote("Address filled in from your location. Add a flat or shop number if needed.");
      } else {
        setLocNote("Pin set, but we couldn't find a street address. Please type it in.");
      }
    } catch {
      setLocNote("Pin set, but the address lookup didn't work. Please type the address in.");
    }
  };

  const useMyLocation = async () => {
    setLocError("");
    setLocNote("");
    setLocBusy("gps");
    try {
      const pos = await getCurrentPosition();
      setLocation(pos);
      setShowMap(true);
      setLocBusy("");
      await fillAddressFrom(pos, { overwrite: true });
    } catch (err) {
      setLocError(err.message);
    } finally {
      setLocBusy("");
    }
  };

  const handlePin = (pos) => {
    setLocation(pos);
    fillAddressFrom(pos);
  };

  const findAddress = async () => {
    if (!form.pickupAddress.trim()) {
      setLocError("Type the pickup address first.");
      return;
    }
    setLocError("");
    setLocNote("");
    setLocBusy("search");
    try {
      setLocation(await searchAddress(form.pickupAddress));
      setShowMap(true);
    } catch (err) {
      setLocError(err.message);
    } finally {
      setLocBusy("");
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const setPreset = (hours) => {
    const d = new Date(Date.now() + hours * 3600000);
    setForm((f) => ({ ...f, expiryTime: toLocalInput(d) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit({
        ...form,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
        location: location || undefined,
        photo: photo || undefined,
      });
      setForm(empty);
      setPhoto(null);
      setLocation(null);
      setShowMap(false);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create donation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <Alert type="error">{t(error)}</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Food type" htmlFor="foodType">
          <input
            id="foodType"
            className="input"
            type="text"
            name="foodType"
            placeholder={t("e.g. Veg biryani, bread, fruit")}
            value={form.foodType}
            onChange={handleChange}
            required
            autoFocus
          />
        </Field>
        <Field label="Quantity" htmlFor="quantity">
          <input
            id="quantity"
            className="input"
            type="text"
            name="quantity"
            placeholder={t("e.g. 10 kg, 20 plates")}
            value={form.quantity}
            onChange={handleChange}
            required
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
        <Field label="Approx. weight (kg)" htmlFor="weightKg" optional>
          <input
            id="weightKg"
            className="input"
            type="number"
            name="weightKg"
            min="0"
            step="0.1"
            placeholder={t("e.g. 8")}
            value={form.weightKg}
            onChange={handleChange}
          />
        </Field>
        <Field label="Photo" optional hint="A clear photo helps NGOs decide quickly.">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={handlePhoto} />
          {photo ? (
            <div className="flex items-center gap-3">
              <img src={photo} alt={t("Food preview")} className="h-[2.65rem] w-16 rounded-lg object-cover ring-1 ring-slate-200" />
              <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary btn-sm">
                {t("Change")}
              </button>
              <button type="button" onClick={() => setPhoto(null)} className="btn btn-ghost btn-sm text-red-600" aria-label={t("Remove photo")}>
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} className="btn btn-secondary w-full">
              {photoBusy ? <Spinner /> : <CameraIcon className="h-4 w-4" />}
              {t(photoBusy ? "Preparing photo…" : "Add a photo")}
            </button>
          )}
        </Field>
      </div>

      <Field label="Pickup address" htmlFor="pickupAddress">
        <input
          id="pickupAddress"
          className="input"
          type="text"
          name="pickupAddress"
          placeholder={t("Building, street, area, city")}
          value={form.pickupAddress}
          onChange={handleChange}
          required
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={useMyLocation} disabled={!!locBusy} className="btn btn-secondary btn-sm">
            {locBusy === "gps" ? <Spinner className="h-3.5 w-3.5" /> : <CrosshairIcon className="h-3.5 w-3.5" />}
            {t("Use my location")}
          </button>
          <button type="button" onClick={findAddress} disabled={!!locBusy} className="btn btn-secondary btn-sm">
            {locBusy === "search" ? <Spinner className="h-3.5 w-3.5" /> : <SearchIcon className="h-3.5 w-3.5" />}
            {t("Find address on map")}
          </button>
          {!showMap && (
            <button type="button" onClick={() => setShowMap(true)} className="btn btn-ghost btn-sm">
              <MapPinIcon className="h-3.5 w-3.5" /> {t("Drop a pin")}
            </button>
          )}
          {location && (
            <span className="text-xs font-medium text-brand-700">{t("Pin set · NGOs will see it on the map")}</span>
          )}
        </div>
        {locError && <p className="mt-1.5 text-xs text-red-600">{t(locError)}</p>}
        {!locError && locNote && <p className="mt-1.5 text-xs text-slate-500">{t(locNote)}</p>}
        {showMap && (
          <div className="mt-3">
            <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-slate-100" />}>
              <LocationPicker value={location} onChange={handlePin} />
            </Suspense>
            <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-slate-500">
              <span>{t("Tap the map or drag the pin to the exact pickup spot.")}</span>
              {location && (
                <button type="button" onClick={() => setLocation(null)} className="font-medium text-slate-600 hover:text-red-600">
                  {t("Remove pin")}
                </button>
              )}
            </div>
          </div>
        )}
      </Field>

      <Field label="Best before" htmlFor="expiryTime" hint="When the food should be eaten by. This drives the urgency tag.">
        <input
          id="expiryTime"
          className="input"
          type="datetime-local"
          name="expiryTime"
          value={form.expiryTime}
          min={toLocalInput(new Date())}
          onChange={handleChange}
          required
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPreset(p.hours)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {t(p.label)}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Description" htmlFor="description" optional>
        <textarea
          id="description"
          className="input min-h-24 resize-y"
          name="description"
          placeholder={t("Packaging, dietary notes (veg / non-veg / contains nuts), pickup instructions…")}
          value={form.description}
          onChange={handleChange}
        />
      </Field>

      <div className="flex items-start gap-3 rounded-xl bg-brand-50/70 p-4 text-sm text-brand-900 ring-1 ring-inset ring-brand-100">
        <SparklesIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>{t("When you post, AI estimates the number of meals, tags the urgency and adds a food safety tip.")}</p>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn btn-secondary" disabled={loading}>
          {t("Cancel")}
        </button>
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? (
            <>
              <Spinner /> {t("AI is analysing…")}
            </>
          ) : (
            t("Post donation")
          )}
        </button>
      </div>
    </form>
  );
}
