import { useState } from "react";
import { Field } from "./ui/FormField";
import { Alert, Spinner } from "./ui/Feedback";
import { SparklesIcon } from "./ui/Icons";

const empty = { foodType: "", quantity: "", description: "", pickupAddress: "", expiryTime: "" };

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
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      await onSubmit(form);
      setForm(empty);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create donation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <Alert type="error">{error}</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Food type" htmlFor="foodType">
          <input
            id="foodType"
            className="input"
            type="text"
            name="foodType"
            placeholder="e.g. Veg biryani, bread, fruit"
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
            placeholder="e.g. 10 kg, 20 plates"
            value={form.quantity}
            onChange={handleChange}
            required
          />
        </Field>
      </div>

      <Field label="Pickup address" htmlFor="pickupAddress">
        <input
          id="pickupAddress"
          className="input"
          type="text"
          name="pickupAddress"
          placeholder="Building, street, area, city"
          value={form.pickupAddress}
          onChange={handleChange}
          required
        />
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
              {p.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Description" htmlFor="description" optional>
        <textarea
          id="description"
          className="input min-h-24 resize-y"
          name="description"
          placeholder="Packaging, dietary notes (veg / non-veg / contains nuts), pickup instructions…"
          value={form.description}
          onChange={handleChange}
        />
      </Field>

      <div className="flex items-start gap-3 rounded-xl bg-brand-50/70 p-4 text-sm text-brand-900 ring-1 ring-inset ring-brand-100">
        <SparklesIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>When you post, AI estimates the number of meals, tags the urgency and adds a food safety tip.</p>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn btn-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? (
            <>
              <Spinner /> AI is analysing…
            </>
          ) : (
            "Post donation"
          )}
        </button>
      </div>
    </form>
  );
}
