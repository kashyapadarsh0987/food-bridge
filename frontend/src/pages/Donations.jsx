import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import api from "../api";
import PageHeader from "../components/layout/PageHeader";
import DonationCard from "../components/DonationCard";
import DonationForm from "../components/DonationForm";
import Modal from "../components/ui/Modal";
import { useToast } from "../components/ui/toast-context";
import { Alert, CardSkeleton, EmptyState, StatCard } from "../components/ui/Feedback";
import {
  AlertIcon,
  CheckCircleIcon,
  ClockIcon,
  GridIcon,
  MapIcon,
  PackageIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ScaleIcon,
  ShieldIcon,
  TruckIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";
import { timeUntil } from "../lib/format";
import { isDone, isInProgress, isOpen } from "../lib/status";
import { distanceKm, getCurrentPosition, hasLocation } from "../lib/geo";
import useDonationLocations from "../lib/useDonationLocations";

const DonationMap = lazy(() => import("../components/map/DonationMap"));

const urgencyRank = { Urgent: 0, Moderate: 1, Low: 2 };

const formatKg = (kg) => `${Number(kg || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;

function FilterTabs({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            value === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`ml-1.5 text-xs ${value === o.value ? "text-brand-600" : "text-slate-400"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export default function Donations() {
  const user = getUser();
  const { notify } = useToast();

  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [requests, setRequests] = useState({}); // donationId -> { open, loading, items }
  const [approvingId, setApprovingId] = useState(null);
  const [requestingId, setRequestingId] = useState(null);
  const [myRequests, setMyRequests] = useState({}); // donationId -> request (receivers)
  const [impact, setImpact] = useState(null);
  const [view, setView] = useState("grid"); // grid | map
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);

  const [scope, setScope] = useState("all"); // all | mine (donor)
  const [status, setStatus] = useState(user?.role === "receiver" ? "open" : "all");
  const [urgency, setUrgency] = useState("all");
  const [sort, setSort] = useState("newest");
  const [query, setQuery] = useState("");

  const loadDonations = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/donations");
      setDonations(data);
    } catch {
      setError("Failed to load donations");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyRequests = useCallback(async () => {
    if (user?.role !== "receiver") return;
    try {
      const { data } = await api.get("/requests/mine");
      setMyRequests(Object.fromEntries(data.map((r) => [r.donation?._id, r])));
    } catch {
      // Not critical: cards just won't show "Request sent".
    }
  }, [user?.role]);

  const loadImpact = useCallback(async () => {
    try {
      const { data } = await api.get("/stats/me");
      setImpact(data);
    } catch {
      setImpact(null);
    }
  }, []);

  const refresh = useCallback(() => {
    loadDonations();
    loadMyRequests();
    loadImpact();
  }, [loadDonations, loadMyRequests, loadImpact]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setUserLocation(pos);
      return pos;
    } catch (err) {
      notify({ type: "error", title: "Couldn't find you", message: `${err.message}. Showing all donations instead.` });
      return null;
    } finally {
      setLocating(false);
    }
  }, [notify]);

  const handleSort = async (value) => {
    setSort(value);
    if (value === "nearest" && !userLocation) {
      const pos = await locate();
      if (!pos) setSort("newest");
    }
  };

  const openFromMap = useCallback((d) => {
    setView("grid");
    setTimeout(() => {
      document.getElementById(`donation-${d._id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }, []);

  const handleCreate = async (form) => {
    const { data } = await api.post("/donations", form);
    setShowForm(false);
    const bits = [];
    if (data?.estimatedMeals) bits.push(`about ${data.estimatedMeals} meals`);
    if (data?.urgency) bits.push(`${data.urgency.toLowerCase()} urgency`);
    notify({
      type: "success",
      title: "Donation posted",
      message: bits.length ? `AI estimates ${bits.join(", ")}.` : "Receivers can now request it.",
    });
    loadDonations();
    loadImpact();
  };

  const handleRequest = async (donationId) => {
    setRequestingId(donationId);
    try {
      const { data } = await api.post(`/requests/${donationId}`);
      setMyRequests((m) => ({ ...m, [donationId]: data }));
      notify({ type: "success", title: "Request sent", message: "The donor will get an email and review it. Track it in My requests." });
      loadDonations();
    } catch (err) {
      const message = err.response?.data?.message || "Failed to send request";
      if (/already requested/i.test(message)) loadMyRequests();
      notify({ type: "error", title: "Couldn't send request", message });
    } finally {
      setRequestingId(null);
    }
  };

  const fetchRequests = async (donationId) => {
    setRequests((r) => ({ ...r, [donationId]: { ...r[donationId], open: true, loading: true } }));
    try {
      const { data } = await api.get(`/requests/donation/${donationId}`);
      setRequests((r) => ({ ...r, [donationId]: { open: true, loading: false, items: data } }));
    } catch (err) {
      setRequests((r) => ({ ...r, [donationId]: { ...r[donationId], open: false, loading: false } }));
      notify({ type: "error", title: "Couldn't load requests", message: err.response?.data?.message || "Failed to load requests" });
    }
  };

  const toggleRequests = (donationId) => {
    if (requests[donationId]?.open) {
      setRequests((r) => ({ ...r, [donationId]: { ...r[donationId], open: false } }));
    } else {
      fetchRequests(donationId);
    }
  };

  const handleApprove = async (requestId, donationId) => {
    setApprovingId(requestId);
    try {
      await api.patch(`/requests/${requestId}/approve`);
      notify({ type: "success", title: "Request approved", message: "We've emailed the NGO. They'll confirm here once they pick it up." });
      setRequests((r) => ({ ...r, [donationId]: { ...r[donationId], open: false } }));
      loadDonations();
    } catch (err) {
      notify({ type: "error", title: "Couldn't approve", message: err.response?.data?.message || "Failed to approve request" });
    } finally {
      setApprovingId(null);
    }
  };

  // ----- derived data -----
  const mine = useMemo(
    () => (user?.role === "donor" ? donations.filter((d) => d.donor?._id === user.id) : []),
    [donations, user?.role, user?.id]
  );

  const scopedRaw = user?.role === "donor" && scope === "mine" ? mine : donations;
  // Fill in map positions from the address for donations saved without a pin.
  const scoped = useDonationLocations(scopedRaw, view === "map" || sort === "nearest");

  const counts = useMemo(
    () => ({
      all: scoped.length,
      open: scoped.filter(isOpen).length,
      progress: scoped.filter(isInProgress).length,
      done: scoped.filter(isDone).length,
    }),
    [scoped]
  );

  const withDistance = useMemo(
    () =>
      scoped.map((d) => ({
        d,
        km: userLocation && hasLocation(d) ? distanceKm(userLocation, d.location) : null,
      })),
    [scoped, userLocation]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = withDistance.filter(({ d }) => {
      if (status === "open" && !isOpen(d)) return false;
      if (status === "progress" && !isInProgress(d)) return false;
      if (status === "done" && !isDone(d)) return false;
      if (urgency !== "all" && d.urgency !== urgency) return false;
      if (q) {
        const hay = [d.foodType, d.quantity, d.pickupAddress, d.description, d.donor?.name].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === "urgent") {
      list = [...list].sort(
        ({ d: a }, { d: b }) =>
          (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3) ||
          new Date(a.expiryTime) - new Date(b.expiryTime)
      );
    } else if (sort === "expiry") {
      list = [...list].sort(({ d: a }, { d: b }) => new Date(a.expiryTime) - new Date(b.expiryTime));
    } else if (sort === "nearest") {
      list = [...list].sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    }
    return list;
  }, [withDistance, status, urgency, sort, query]);

  const visibleDonations = useMemo(() => visible.map((v) => v.d), [visible]);

  const sumMeals = (list) => list.reduce((s, d) => s + (Number(d.estimatedMeals) || 0), 0);
  const available = donations.filter(isOpen);
  const availableFresh = available.filter((d) => !timeUntil(d.expiryTime).expired);
  const meals = (impact?.mealsRescued ?? 0).toLocaleString();
  const kg = formatKg(impact?.kgRescued);

  const stats =
    user?.role === "donor"
      ? [
          { label: "Your donations", value: mine.length, icon: PackageIcon, tone: "brand" },
          { label: "Waiting for pickup", value: mine.filter((d) => isOpen(d) || d.status === "claimed").length, icon: ClockIcon, tone: "amber" },
          { label: "Meals rescued", value: meals, icon: UtensilsIcon, tone: "sky", hint: "From food NGOs picked up" },
          { label: "Food rescued", value: kg, icon: ScaleIcon, tone: "violet", hint: `${impact?.donationsRescued ?? 0} donations collected` },
        ]
      : user?.role === "receiver"
      ? [
          { label: "Available now", value: availableFresh.length, icon: PackageIcon, tone: "brand", hint: `About ${sumMeals(availableFresh).toLocaleString()} meals` },
          { label: "Urgent pickups", value: availableFresh.filter((d) => d.urgency === "Urgent").length, icon: AlertIcon, tone: "red" },
          { label: "Pickups to collect", value: impact?.activePickups ?? 0, icon: TruckIcon, tone: "amber", hint: "Approved for you" },
          { label: "Meals you've rescued", value: meals, icon: CheckCircleIcon, tone: "violet", hint: `${kg} of food` },
        ]
      : [
          { label: "Total donations", value: donations.length, icon: PackageIcon, tone: "brand" },
          { label: "Open for requests", value: available.length, icon: ClockIcon, tone: "amber" },
          { label: "Meals rescued", value: meals, icon: UtensilsIcon, tone: "sky" },
          { label: "Food rescued", value: kg, icon: ScaleIcon, tone: "violet" },
        ];

  const firstName = user?.name?.split(" ")[0] || "there";
  const header = {
    donor: {
      eyebrow: "Donor dashboard",
      title: `Hi ${firstName}, thanks for sharing food`,
      description: "Post surplus food, review pickup requests and track what you've shared.",
    },
    receiver: {
      eyebrow: "Receiver dashboard",
      title: `Hi ${firstName}, find food to collect`,
      description: "Browse available donations, sorted by what needs to move first, and request a pickup.",
    },
    admin: {
      eyebrow: "Platform overview",
      title: "All donations",
      description: "A live view of every donation on FoodBridge.",
    },
  }[user?.role] || { title: "Donations" };

  const filtersActive = status !== "all" || urgency !== "all" || query;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        {...header}
        actions={
          <>
            <button onClick={() => { setLoading(true); refresh(); }} className="btn btn-secondary" aria-label="Refresh donations">
              <RefreshIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {user?.role === "donor" && (
              <button onClick={() => setShowForm(true)} className="btn btn-primary">
                <PlusIcon className="h-4 w-4" /> Post a donation
              </button>
            )}
          </>
        }
      />

      {user?.role === "receiver" && user.isVerified === false && (
        <Alert type="warning" title="Your account is awaiting verification" className="mt-6">
          You can browse donations now. An admin needs to verify your organisation before your requests go through. If
          you've been approved recently, log out and back in to refresh your status.
        </Alert>
      )}

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} loading={loading} />
        ))}
      </div>

      {/* Toolbar */}
      <div className="mt-10 flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {user?.role === "donor" && (
              <FilterTabs
                value={scope}
                onChange={setScope}
                options={[
                  { value: "all", label: "All donations" },
                  { value: "mine", label: "My donations", count: mine.length },
                ]}
              />
            )}
            <FilterTabs
              value={status}
              onChange={setStatus}
              options={[
                { value: "open", label: "Available", count: counts.open },
                { value: "progress", label: "In progress", count: counts.progress },
                { value: "done", label: "Delivered", count: counts.done },
                { value: "all", label: "All", count: counts.all },
              ]}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative sm:w-64">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search food, area, donor…"
                className="input py-2 pl-9"
                aria-label="Search donations"
              />
            </div>
            <div className="flex gap-3">
              <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="input w-auto py-2" aria-label="Filter by urgency">
                <option value="all">Any urgency</option>
                <option value="Urgent">Urgent</option>
                <option value="Moderate">Moderate</option>
                <option value="Low">Low</option>
              </select>
              <select value={sort} onChange={(e) => handleSort(e.target.value)} disabled={locating} className="input w-auto py-2" aria-label="Sort donations">
                <option value="newest">Newest first</option>
                <option value="urgent">Most urgent</option>
                <option value="expiry">Expiring soonest</option>
                <option value="nearest">{locating ? "Finding you…" : "Nearest to me"}</option>
              </select>
              <div className="inline-flex shrink-0 rounded-lg bg-slate-100 p-1" role="group" aria-label="Choose view">
                {[
                  { value: "grid", label: "List", Icon: GridIcon },
                  { value: "map", label: "Map", Icon: MapIcon },
                ].map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    onClick={() => {
                      setView(value);
                      if (value === "map" && !userLocation && !locating) locate();
                    }}
                    aria-pressed={view === value}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                      view === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feed */}
      <div className="mt-6">
        {error ? (
          <Alert
            type="error"
            title="Couldn't load donations"
            action={
              <button onClick={() => { setLoading(true); refresh(); }} className="btn btn-secondary btn-sm">
                Try again
              </button>
            }
          >
            {error}. Check your connection and try again.
          </Alert>
        ) : loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          donations.length === 0 ? (
            <EmptyState
              icon={user?.role === "admin" ? ShieldIcon : PackageIcon}
              title="No donations posted yet"
              description={
                user?.role === "donor"
                  ? "Have surplus food? Post your first donation and nearby NGOs can request it."
                  : "New donations will show up here as soon as donors post them."
              }
              action={
                user?.role === "donor" && (
                  <button onClick={() => setShowForm(true)} className="btn btn-primary">
                    <PlusIcon className="h-4 w-4" /> Post a donation
                  </button>
                )
              }
            />
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="Nothing matches these filters"
              description="Try another status, urgency or search term."
              action={
                filtersActive && (
                  <button
                    onClick={() => {
                      setStatus("all");
                      setUrgency("all");
                      setQuery("");
                    }}
                    className="btn btn-secondary"
                  >
                    Clear filters
                  </button>
                )
              }
            />
          )
        ) : view === "map" ? (
          <div>
            <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-2xl bg-slate-100" />}>
              <DonationMap donations={visibleDonations} userLocation={userLocation} onOpen={openFromMap} />
            </Suspense>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <p>
                Showing {visibleDonations.filter(hasLocation).length} of {visibleDonations.length} donations on the map.
                Donations without a pin are placed by their address; ones whose address can't be found are left off.
              </p>
              {!userLocation && (
                <button onClick={locate} disabled={locating} className="btn btn-secondary btn-sm">
                  {locating ? "Finding you…" : "Show my location"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map(({ d, km }) => (
              <DonationCard
                key={d._id}
                id={`donation-${d._id}`}
                donation={d}
                user={user}
                myRequest={myRequests[d._id]}
                distance={km}
                requesting={requestingId === d._id}
                onRequest={handleRequest}
                requestsState={requests[d._id]}
                onToggleRequests={toggleRequests}
                approvingId={approvingId}
                onApprove={handleApprove}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Post a donation"
        description="Share the details so NGOs and volunteers can plan the pickup."
      >
        <DonationForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
      </Modal>
    </div>
  );
}
