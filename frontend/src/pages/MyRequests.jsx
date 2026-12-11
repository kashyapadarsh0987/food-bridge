import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api, { photoUrl } from "../api";
import PageHeader from "../components/layout/PageHeader";
import StatusTracker from "../components/StatusTracker";
import { RequestBadge, UrgencyBadge } from "../components/ui/Badges";
import { useToast } from "../components/ui/toast-context";
import { Alert, EmptyState, Spinner, StatCard } from "../components/ui/Feedback";
import {
  CheckCircleIcon,
  ClockIcon,
  InboxIcon,
  MapPinIcon,
  NavigationIcon,
  PackageIcon,
  PhoneIcon,
  RefreshIcon,
  TruckIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { formatDateTime, timeAgo } from "../lib/format";
import { directionsUrl } from "../lib/geo";
import { getUser } from "../lib/session";

// What the receiver should do next for a request.
const nextStep = (r) => {
  const d = r.donation;
  if (r.status === "pending") return { text: "Waiting for the donor to approve your request.", tone: "text-amber-700" };
  if (r.status === "rejected") return { text: "The donor chose another organisation this time.", tone: "text-slate-500" };
  if (d.status === "claimed") return { text: "Approved. Collect the food, then confirm the pickup here.", tone: "text-brand-700" };
  if (d.status === "picked_up") return { text: "Picked up. Mark it delivered once the food has been served.", tone: "text-indigo-700" };
  return { text: "Delivered. Thank you for rescuing this food!", tone: "text-emerald-700" };
};

const isActive = (r) => r.status === "pending" || (r.status === "approved" && ["claimed", "picked_up"].includes(r.donation?.status));

export function RequestRow({ r, busy, onAction }) {
  const d = r.donation;
  const step = nextStep(r);
  const image = photoUrl(d);
  const approved = r.status === "approved";

  return (
    <li className="card overflow-hidden">
      <div className="flex flex-col gap-5 p-5 sm:flex-row">
        <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-24 sm:w-32">
          {image ? (
            <img src={image} alt={d.foodType} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center text-slate-300">
              <PackageIcon className="h-8 w-8" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold text-slate-900">{d.foodType}</h3>
              <p className="text-sm text-slate-500">
                {d.quantity}
                {d.estimatedMeals ? ` · ~${d.estimatedMeals} meals` : ""} · requested {timeAgo(r.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <UrgencyBadge urgency={d.urgency} />
              <RequestBadge status={r.status} />
            </div>
          </div>

          <dl className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <dt className="sr-only">Pickup address</dt>
              <dd>{d.pickupAddress}</dd>
            </div>
            <div className="flex items-start gap-2">
              <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <dt className="sr-only">Best before</dt>
              <dd>Best before {formatDateTime(d.expiryTime)}</dd>
            </div>
            {approved && (
              <div className="flex items-start gap-2 sm:col-span-2">
                <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <dt className="sr-only">Donor contact</dt>
                <dd>
                  {d.donor?.name}
                  {d.donor?.phone ? (
                    <>
                      {" · "}
                      <a href={`tel:${d.donor.phone}`} className="font-medium text-brand-700 hover:underline">
                        {d.donor.phone}
                      </a>
                    </>
                  ) : d.donor?.email ? (
                    <>
                      {" · "}
                      <a href={`mailto:${d.donor.email}`} className="font-medium text-brand-700 hover:underline">
                        {d.donor.email}
                      </a>
                    </>
                  ) : null}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {approved && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-5 pb-4 pt-5">
          <StatusTracker donation={d} />
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className={`text-sm font-medium ${step.tone}`}>{step.text}</p>
        <div className="flex flex-wrap gap-2">
          {approved && d.status === "claimed" && (
            <>
              <a href={directionsUrl(d)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                <NavigationIcon className="h-3.5 w-3.5" /> Directions
              </a>
              <button onClick={() => onAction(r, "pickup")} disabled={!!busy} className="btn btn-primary btn-sm">
                {busy === "pickup" ? <Spinner className="h-3.5 w-3.5" /> : <TruckIcon className="h-3.5 w-3.5" />}
                Confirm pickup
              </button>
            </>
          )}
          {approved && d.status === "picked_up" && (
            <button onClick={() => onAction(r, "deliver")} disabled={!!busy} className="btn btn-primary btn-sm">
              {busy === "deliver" ? <Spinner className="h-3.5 w-3.5" /> : <CheckCircleIcon className="h-3.5 w-3.5" />}
              Mark delivered
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function MyRequests() {
  const user = getUser();
  const { notify } = useToast();
  const [requests, setRequests] = useState([]);
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState({}); // requestId -> "pickup" | "deliver"
  const [tab, setTab] = useState("active");

  const load = useCallback(async () => {
    setError("");
    try {
      const [{ data }, stats] = await Promise.all([api.get("/requests/mine"), api.get("/stats/me").catch(() => null)]);
      setRequests(data);
      setImpact(stats?.data || null);
    } catch {
      setError("Failed to load your requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (r, action) => {
    setBusy((b) => ({ ...b, [r._id]: action }));
    try {
      await api.patch(`/requests/${r._id}/${action}`);
      notify(
        action === "pickup"
          ? { type: "success", title: "Pickup confirmed", message: "The donor can now see the food is on its way." }
          : { type: "success", title: "Marked as delivered", message: "Thank you! This counts towards your impact." }
      );
      load();
    } catch (err) {
      notify({ type: "error", title: "Couldn't update", message: err.response?.data?.message || "Please try again" });
    } finally {
      setBusy((b) => ({ ...b, [r._id]: undefined }));
    }
  };

  const shown = useMemo(() => (tab === "active" ? requests.filter(isActive) : requests), [requests, tab]);
  const pending = requests.filter((r) => r.status === "pending").length;
  const toCollect = requests.filter((r) => r.status === "approved" && r.donation.status === "claimed").length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        eyebrow="My requests"
        title="Track your pickups"
        description="See every donation you've asked for, confirm pickups and mark food as delivered."
        actions={
          <button onClick={() => { setLoading(true); load(); }} className="btn btn-secondary">
            <RefreshIcon className="h-4 w-4" /> Refresh
          </button>
        }
      />

      {user?.isVerified === false && (
        <Alert type="warning" title="Your account is awaiting verification" className="mt-6">
          You'll be able to request food once an admin verifies your organisation. We'll email you when that happens.
        </Alert>
      )}

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Awaiting donor" value={pending} icon={InboxIcon} tone="amber" loading={loading} />
        <StatCard label="Ready to collect" value={toCollect} icon={TruckIcon} tone="brand" loading={loading} />
        <StatCard label="Meals you've rescued" value={(impact?.mealsRescued ?? 0).toLocaleString()} icon={UtensilsIcon} tone="sky" loading={loading} />
        <StatCard
          label="Food rescued"
          value={`${Number(impact?.kgRescued || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`}
          icon={CheckCircleIcon}
          tone="violet"
          loading={loading}
        />
      </div>

      <div className="mt-10 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[
            { value: "active", label: "Active", count: requests.filter(isActive).length },
            { value: "all", label: "All requests", count: requests.length },
          ].map((o) => (
            <button
              key={o.value}
              onClick={() => setTab(o.value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                tab === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {o.label}
              <span className={`ml-1.5 text-xs ${tab === o.value ? "text-brand-600" : "text-slate-400"}`}>{o.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {error ? (
          <Alert type="error" title="Couldn't load your requests" action={<button onClick={load} className="btn btn-secondary btn-sm">Try again</button>}>
            {error}. Check your connection and try again.
          </Alert>
        ) : loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card h-40 animate-pulse" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={InboxIcon}
            title={requests.length ? "No active requests" : "You haven't requested any food yet"}
            description={
              requests.length
                ? "Everything you've requested is finished. Switch to All requests to see your history."
                : "Browse available donations and request the ones you can collect."
            }
            action={
              <Link to="/donations" className="btn btn-primary">
                Find food to collect
              </Link>
            }
          />
        ) : (
          <ul className="space-y-4">
            {shown.map((r) => (
              <RequestRow key={r._id} r={r} busy={busy[r._id]} onAction={handleAction} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
