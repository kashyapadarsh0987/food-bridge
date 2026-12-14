import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api";
import AuthLayout from "../components/layout/AuthLayout";
import { Field, IconInput, PasswordInput } from "../components/ui/FormField";
import { Alert, Spinner } from "../components/ui/Feedback";
import { useT } from "../i18n/core";
import { ArrowRightIcon, BuildingIcon, CheckIcon, HandHeartIcon, LockIcon, MailIcon, PhoneIcon, UserIcon } from "../components/ui/Icons";

const roles = [
  {
    value: "donor",
    title: "I want to donate",
    text: "Restaurants, caterers, events and households with surplus food.",
    icon: HandHeartIcon,
  },
  {
    value: "receiver",
    title: "I collect food",
    text: "NGOs and volunteers who pick up and distribute food.",
    icon: BuildingIcon,
  },
];

export default function Register() {
  const t = useT();
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", role: "donor" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = { ...form };
      if (!payload.phone) delete payload.phone;
      await api.post("/auth/register", payload);
      navigate("/login", { state: { registered: true, role: form.role } });
    } catch (err) {
      setError(t(err.response?.data?.message || "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t("Create your account")}
      subtitle={t("Join the network rescuing surplus food in your city.")}
      footer={
        <>
          {t("Already have an account?")}{" "}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            {t("Log in")}
          </Link>
        </>
      }
    >
      {error && (
        <Alert type="error" className="mb-6">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <fieldset>
          <legend className="field-label">{t("How will you use FoodBridge?")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {roles.map(({ value, title, text, icon: Icon }) => {
              const active = form.role === value;
              return (
                <label
                  key={value}
                  className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition ${
                    active ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <input type="radio" name="role" value={value} checked={active} onChange={handleChange} className="sr-only" />
                  <span className={`grid h-9 w-9 place-items-center rounded-lg ${active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mt-3 text-sm font-semibold text-slate-900">{t(title)}</span>
                  <span className="mt-0.5 text-xs leading-relaxed text-slate-500">{t(text)}</span>
                  {active && (
                    <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
          {form.role === "receiver" && (
            <p className="field-hint">{t("Receiver accounts are verified by an admin before they can request food.")}</p>
          )}
        </fieldset>

        <Field label={form.role === "receiver" ? "Name or organisation" : "Full name"} htmlFor="name">
          <IconInput
            id="name"
            icon={UserIcon}
            type="text"
            name="name"
            autoComplete="name"
            placeholder={t(form.role === "receiver" ? "e.g. Helping Hands Foundation" : "e.g. Priya Sharma")}
            value={form.name}
            onChange={handleChange}
            required
          />
        </Field>
        <Field label="Email address" htmlFor="email">
          <IconInput
            id="email"
            icon={MailIcon}
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            required
          />
        </Field>
        <Field label="Phone" htmlFor="phone" optional hint="Helps donors and receivers coordinate pickups.">
          <IconInput
            id="phone"
            icon={PhoneIcon}
            type="tel"
            name="phone"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={form.phone}
            onChange={handleChange}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            icon={LockIcon}
            name="password"
            autoComplete="new-password"
            placeholder={t("Create a password")}
            value={form.password}
            onChange={handleChange}
            required
          />
        </Field>

        <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
          {loading ? (
            <>
              <Spinner /> {t("Creating account…")}
            </>
          ) : (
            <>
              {t("Create account")} <ArrowRightIcon className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
