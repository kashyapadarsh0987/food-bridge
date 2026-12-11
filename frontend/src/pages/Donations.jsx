import { useCallback, useEffect, useMemo, useState } from "react";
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
  InboxIcon,
  PackageIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  UtensilsIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";
import { timeUntil } from "../lib/format";

const urgencyRank = { Urgent: 0, Moderate: 1, Low: 2 };

// Receivers can't list their own requests through the API, so remember
// which donations they've requested on this device to show "Request sent".
const requestedKey = (id) => `fb_requested_${id}`;
const loadRequested = (id) => {
  try {
    return new Set(JSON.parse(localStorage.getItem(requestedKey(id)) || "[]"));
  } catch {
    return new Set();
  }
};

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
  const [requested, setRequested] = useState(() => (user ? loadRequested(user.id) : new Set()));

  const [scope, setScope] = useState("all"); // all | mine (donor)
  const [status, setStatus] = useState(user?.role === "receiver" ? "available" : "all");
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

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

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
  };

  const handleRequest = async (donationId) => {
    setRequestingId(donationId);
    const markRequested = () => {
      setRequested((prev) => {
        const next = new Set(prev).add(donationId);
        localStorage.setItem(requestedKey(user.id), JSON.stringify([...next]));
        return next;
      });
    };
    try {
      await api.post(`/requests/${donationId}`);
      markRequested();
      notify({ type: "success", title: "Request sent", message: "The donor will review it." });
    } catch (err) {
      const message = err.response?.data?.message || "Failed to send request";
      if (/already requested/i.test(message)) markRequested();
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
      notify({ type: "success", title: "Request approved", message: "The donation is now claimed. Coordinate the pickup with the receiver." });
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

  const scoped = user?.role === "donor" && scope === "mine" ? mine : donations;

  const counts = useMemo(
    () => ({
      all: scoped.length,
      available: scoped.filter((d) => d.status === "available").length,
      claimed: scoped.filter((d) => d.status !== "available").length,
    }),
    [scoped]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = scoped.filter((d) => {
      if (status === "available" && d.status !== "available") return false;
      if (status === "claimed" && d.status === "available") return false;
      if (urgency !== "all" && d.urgency !== urgency) return false;
      if (q) {
        const hay = [d.foodType, d.quantity, d.pickupAddress, d.description, d.donor?.name].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === "urgent") {
      list = [...list].sort(
        (a, b) =>
          (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3) ||
          new Date(a.expiryTime) - new Date(b.expiryTime)
      );
    } else if (sort === "expiry") {
      list = [...list].sort((a, b) => new Date(a.expiryTime) - new Date(b.expiryTime));
    }
    return list;
  }, [scoped, status, urgency, sort, query]);

  const sumMeals = (list) => list.reduce((s, d) => s + (Number(d.estimatedMeals) || 0), 0);
  const available = donations.filter((d) => d.status === "available");
  const availableFresh = available.filter((d) => !timeUntil(d.expiryTime).expired);

  const stats =
    user?.role === "donor"
      ? [
          { label: "Your donations", value: mine.length, icon: PackageIcon, tone: "brand" },
          { label: "Waiting for pickup", value: mine.filter((d) => d.status === "available").length, icon: ClockIcon, tone: "amber" },
          { label: "Claimed by NGOs", value: mine.filter((d) => d.status !== "available").length, icon: CheckCircleIcon, tone: "violet" },
          { label: "Meals shared (est.)", value: sumMeals(mine).toLocaleString(), icon: UtensilsIcon, tone: "sky" },
        ]
      : user?.role === "receiver"
      ? [
          { label: "Available now", value: availableFresh.length, icon: PackageIcon, tone: "brand" },
          { label: "Urgent pickups", value: availableFresh.filter((d) => d.urgency === "Urgent").length, icon: AlertIcon, tone: "red" },
          { label: "Meals available (est.)", value: sumMeals(availableFresh).toLocaleString(), icon: UtensilsIcon, tone: "sky" },
          { label: "Requests you've sent", value: requested.size, icon: InboxIcon, tone: "violet", hint: "On this device" },
        ]
      : [
          { label: "Total donations", value: donations.length, icon: PackageIcon, tone: "brand" },
          { label: "Available", value: available.length, icon: ClockIcon, tone: "amber" },
          { label: "Claimed", value: donations.length - available.length, icon: CheckCircleIcon, tone: "violet" },
          { label: "Meals listed (est.)", value: sumMeals(donations).toLocaleString(), icon: UtensilsIcon, tone: "sky" },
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
            <button onClick={() => { setLoading(true); loadDonations(); }} className="btn btn-secondary" aria-label="Refresh donations">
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
                { value: "available", label: "Available", count: counts.available },
                { value: "claimed", label: "Claimed", count: counts.claimed },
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
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto py-2" aria-label="Sort donations">
                <option value="newest">Newest first</option>
                <option value="urgent">Most urgent</option>
                <option value="expiry">Expiring soonest</option>
              </select>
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
              <button onClick={() => { setLoading(true); loadDonations(); }} className="btn btn-secondary btn-sm">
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
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((d) => (
              <DonationCard
                key={d._id}
                donation={d}
                user={user}
                requested={requested.has(d._id)}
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
