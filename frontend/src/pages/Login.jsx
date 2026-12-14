import { useState } from "react";
import { useNavigate, useLocation, Link, Navigate } from "react-router-dom";
import api from "../api";
import AuthLayout from "../components/layout/AuthLayout";
import { Field, IconInput, PasswordInput } from "../components/ui/FormField";
import { Alert, Spinner } from "../components/ui/Feedback";
import { ArrowRightIcon, LockIcon, MailIcon, ShieldIcon } from "../components/ui/Icons";
import { getUser, setSession } from "../lib/session";
import { useT } from "../i18n/core";

export default function Login() {
  const t = useT();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const registered = location.state?.registered;
  const registeredRole = location.state?.role;

  if (getUser() && localStorage.getItem("token")) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", form);
      setSession(data.token, data.user);
      const from = location.state?.from;
      navigate(from && from !== "/login" ? from : "/dashboard", { replace: true });
    } catch (err) {
      setError(t(err.response?.data?.message || "Login failed. Please check your connection and try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t("Welcome back")}
      subtitle={t("Log in to post donations, request food or manage the platform.")}
      footer={
        <>
          {t("New to FoodBridge?")}{" "}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
            {t("Create an account")}
          </Link>
        </>
      }
    >
      {registered && (
        <Alert type="success" title={t("Account created")} className="mb-6">
          {t(
            registeredRole === "receiver"
              ? "Log in to browse donations. You can request food once an admin verifies your organisation."
              : "Log in with your new account to get started."
          )}
        </Alert>
      )}
      {error && (
        <Alert type="error" className="mb-6">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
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
        <Field label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            icon={LockIcon}
            name="password"
            autoComplete="current-password"
            placeholder={t("Enter your password")}
            value={form.password}
            onChange={handleChange}
            required
          />
        </Field>
        <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
          {loading ? (
            <>
              <Spinner /> {t("Logging in…")}
            </>
          ) : (
            <>
              {t("Log in")} <ArrowRightIcon className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p>
          {t("Donors, NGOs and admins all log in here. Admin accounts also get the admin console in their menu.")}
        </p>
      </div>
    </AuthLayout>
  );
}
