import { useState } from "react";
import { useNavigate, useLocation, Link, Navigate, useSearchParams } from "react-router-dom";
import api from "../api";
import AuthLayout from "../components/layout/AuthLayout";
import { Field, IconInput, PasswordInput } from "../components/ui/FormField";
import { Alert, Spinner } from "../components/ui/Feedback";
import { ArrowRightIcon, LockIcon, MailIcon, ShieldIcon } from "../components/ui/Icons";
import { clearSession, getUser, setSession } from "../lib/session";
import { useT } from "../i18n/core";

const NOT_ADMIN = "This account doesn't have admin access. Please use the regular login.";

// One page for both logins. With `admin`, only admin accounts get in and they land on /admin.
export default function Login({ admin = false }) {
  const t = useT();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const registered = location.state?.registered;
  const registeredRole = location.state?.role;
  const suspended = params.get("suspended") === "1";

  const current = getUser();
  if (current && localStorage.getItem("token") && (!admin || current.role === "admin")) {
    return <Navigate to={current.role === "admin" ? "/admin" : "/dashboard"} replace />;
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", admin ? { ...form, portal: "admin" } : form);
      // Older servers don't check the admin login themselves, so check here too.
      if (admin && data.user?.role !== "admin") {
        setError(t(NOT_ADMIN));
        return;
      }
      if (admin) clearSession();
      setSession(data.token, data.user);
      const home = data.user?.role === "admin" ? "/admin" : "/dashboard";
      const from = location.state?.from;
      const allowed = from && !from.startsWith("/login") && !from.startsWith("/admin/login") && (data.user?.role === "admin" || !from.startsWith("/admin"));
      navigate(allowed ? from : home, { replace: true });
    } catch (err) {
      setError(t(err.response?.data?.message || "Login failed. Please check your connection and try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      variant={admin ? "admin" : "default"}
      title={t(admin ? "Admin login" : "Welcome back")}
      subtitle={t(admin ? "For the FoodBridge team. Only approved admin accounts can sign in here." : "Log in to post donations, request food or manage the platform.")}
      footer={
        admin ? (
          <>
            {t("Donor or NGO?")}{" "}
            <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
              {t("Go to the regular login")}
            </Link>
          </>
        ) : (
          <>
            {t("New to FoodBridge?")}{" "}
            <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
              {t("Create an account")}
            </Link>
          </>
        )
      }
    >
      {suspended && (
        <Alert type="error" title={t("Account suspended")} className="mb-6">
          {t("This account is suspended. Please contact the FoodBridge team.")}
        </Alert>
      )}
      {registered && !admin && (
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
        <Field label={admin ? "Admin email" : "Email address"} htmlFor="email">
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
        <button type="submit" disabled={loading} className={`btn btn-lg w-full ${admin ? "btn-dark" : "btn-primary"}`}>
          {loading ? (
            <>
              <Spinner /> {t("Logging in…")}
            </>
          ) : admin ? (
            <>
              <ShieldIcon className="h-4 w-4" /> {t("Log in as admin")}
            </>
          ) : (
            <>
              {t("Log in")} <ArrowRightIcon className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {admin ? (
        <div className="mt-6 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
          <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <p>{t("There's no sign-up for admins. The platform owner adds admin emails on the server, then those people log in here with their normal password.")}</p>
        </div>
      ) : (
        <Link
          to="/admin/login"
          className="group mt-6 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-100"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-white">
            <ShieldIcon className="h-4 w-4" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-slate-900">{t("Admin login")}</span>
            <span className="block text-xs text-slate-500">{t("For the FoodBridge team")}</span>
          </span>
          <ArrowRightIcon className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </AuthLayout>
  );
}
