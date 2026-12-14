import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api";
import PageHeader from "../components/layout/PageHeader";
import DonationCard from "../components/DonationCard";
import DonationForm from "../components/DonationForm";
import Modal from "../components/ui/Modal";
import { useToast } from "../components/ui/toast-context";
import { Alert, CardSkeleton, EmptyState } from "../components/ui/Feedback";
import {
  AlertIcon,
  ClockIcon,
  GridIcon,
  MapIcon,
  PackageIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
} from "../components/ui/Icons";
import { getUser } from "../lib/session";
import { timeUntil } from "../lib/format";
import { isDone, isInProgress, isOpen } from "../lib/status";
import { distanceKm, getCurrentPosition, hasLocation } from "../lib/geo";
import useDonationLocations from "../lib/useDonationLocations";
import useChatSummary from "../lib/useChatSummary";
import useTrust from "../lib/useTrust";
import { ChatDialog } from "../components/features/Chat";
import { RatingDialog } from "../components/features/Trust";
import { useT } from "../i18n/core";

const DonationMap = lazy(() => import("../components/map/DonationMap"));

const urgencyRank = { Urgent: 0, Moderate: 1, Low: 2 };

function FilterTabs({ value, onChange, options }) {
  const t = useT();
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
          {t(o.label)}
          {o.count !== undefined && (
            <span className={`ml-1.5 text-xs ${value === o.value ? "text-brand-600" : "text-slate-400"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export default function Donations() {
  const t = useT();
  const user = getUser();
  const { notify } = useToast();
  const isMember = user?.role === "donor" || user?.role === "receiver";
  const chat = useChatSummary(isMember);
  const [chatId, setChatId] = useState(null);
  const [rateFor, setRateFor] = useState(null); // donation being rated
  const [toRate, setToRate] = useState(new Set()); // donation ids I still need to rate

  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [showForm, setShowForm] = useState(searchParams.get("new") === "1");

  const [requests, setRequests] = useState({}); // donationId -> { open, loading, items }
  const [approvingId, setApprovingId] = useState(null);
  const [requestingId, setRequestingId] = useState(null);
  const [myRequests, setMyRequests] = useState({}); // donationId -> request (receivers)
  // The view lives in the address (?view=map) so the sidebar's "Live map" link works.
  const view = searchParams.get("view") === "map" ? "map" : "grid";
  const setView = useCallback(
    (v) =>
      setSearchParams(
        (p) => {
          const next = new URLSearchParams(p);
          if (v === "map") next.set("view", "map");
          else next.delete("view");
          return next;
        },
        { replace: true }
      ),
    [setSearchParams]
  );
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);

  const [scope, setScope] = useState(searchParams.get("scope") === "mine" ? "mine" : "all"); // all | mine (donor)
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

  const loadToRate = useCallback(async () => {
    if (!isMember) return;
    try {
      const { data } = await api.get("/ratings/pending");
      setToRate(new Set(data.map((p) => p.donationId)));
    } catch {
      // Not critical: rate buttons just won't show.
    }
  }, [isMember]);

  const refresh = useCallback(() => {
    loadDonations();
    loadMyRequests();
    loadToRate();
  }, [loadDonations, loadMyRequests, loadToRate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // "Post a donation" from the overview opens the form here (?new=1), once.
  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setShowForm(true);
    setSearchParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.delete("new");
        return next;
      },
      { replace: true }
    );
  }, [searchParams, setSearchParams]);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setUserLocation(pos);
      return pos;
    } catch (err) {
      notify({ type: "error", title: t("Couldn't find you"), message: t("{reason}. Showing all donations instead.", { reason: t(err.message) }) });
      return null;
    } finally {
      setLocating(false);
    }
  }, [notify, t]);

  // Opening the map finds the user once, for distances and routes.
  useEffect(() => {
    if (view === "map" && !userLocation && !locating) locate();
    // Only when the view switches to the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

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
  }, [setView]);

  const handleCreate = async (form) => {
    const { data } = await api.post("/donations", form);
    setShowForm(false);
    const bits = [];
    if (data?.estimatedMeals) bits.push(t("about {n} meals", { n: data.estimatedMeals }));
    if (data?.urgency) bits.push(t("{urgency} urgency", { urgency: t(data.urgency).toLowerCase() }));
    notify({
      type: "success",
      title: t("Donation posted"),
      message: bits.length ? t("AI estimates {details}.", { details: bits.join(", ") }) : t("Receivers can now request it."),
    });
    loadDonations();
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

  // Ratings and badges for the donors on screen and for NGOs in open request lists.
  const trustIds = useMemo(() => {
    const ids = visible.slice(0, 60).map(({ d }) => d.donor?._id);
    for (const r of Object.values(requests)) if (r?.open && r.items) ids.push(...r.items.map((x) => x.receiver?._id));
    return ids;
  }, [visible, requests]);
  const trust = useTrust(view === "grid" ? trustIds : []);

  const available = donations.filter(isOpen);
  const availableFresh = available.filter((d) => !timeUntil(d.expiryTime).expired);
  const urgentCount = availableFresh.filter((d) => d.urgency === "Urgent").length;

  const rawHeader = {
    donor: {
      eyebrow: "Donations",
      title: "Your food donations",
      description: "Post surplus food, review pickup requests and track every pickup to delivery.",
    },
    receiver: {
      eyebrow: "Find food",
      title: "Food available to collect",
      description: "Sorted so what needs to move first is easy to spot. Switch to the map to see what's closest.",
    },
    admin: {
      eyebrow: "Donations",
      title: "All donations",
      description: "Every donation on FoodBridge, with its pickup status.",
    },
  }[user?.role] || { title: "Donations" };
  const header = Object.fromEntries(Object.entries(rawHeader).map(([k, v]) => [k, t(v)]));

  const filtersActive = status !== "all" || urgency !== "all" || query;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        {...header}
        actions={
          <>
            <button onClick={() => { setLoading(true); refresh(); }} className="btn btn-secondary" aria-label={t("Refresh donations")}>
              <RefreshIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{t("Refresh")}</span>
            </button>
            {user?.role === "donor" && (
              <button onClick={() => setShowForm(true)} className="btn btn-primary">
                <PlusIcon className="h-4 w-4" /> {t("Post a donation")}
              </button>
            )}
          </>
        }
      />

      {user?.role === "receiver" && user.isVerified === false && (
        <Alert type="warning" title={t("Your account is awaiting verification")} className="mt-6">
          {t("You can browse donations now. An admin needs to verify your organisation before your requests go through. If you've been approved recently, log out and back in to refresh your status.")}
        </Alert>
      )}

      {/* Summary strip */}
      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {[
          { label: "open for requests", value: availableFresh.length, Icon: PackageIcon, cls: "bg-sky-50 text-sky-800 ring-sky-600/15" },
          { label: "urgent", value: urgentCount, Icon: AlertIcon, cls: "bg-red-50 text-red-800 ring-red-600/15" },
          { label: "in progress", value: donations.filter(isInProgress).length, Icon: ClockIcon, cls: "bg-violet-50 text-violet-800 ring-violet-600/15" },
          { label: "delivered", value: donations.filter(isDone).length, Icon: ShieldIcon, cls: "bg-emerald-50 text-emerald-800 ring-emerald-600/15" },
        ].map(({ label, value, Icon, cls }) => (
          <span key={label} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ring-1 ring-inset ${cls}`}>
            <Icon className="h-4 w-4 opacity-70" />
            <span className="font-semibold tabular-nums">{loading ? "…" : value}</span> {t(label)}
          </span>
        ))}
      </div>

      {/* Toolbar */}
      <div className="card mt-6 flex flex-col gap-4 p-4">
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
                placeholder={t("Search food, area, donor…")}
                className="input py-2 pl-9"
                aria-label={t("Search donations")}
              />
            </div>
            <div className="flex gap-3">
              <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="input w-auto py-2" aria-label={t("Filter by urgency")}>
                <option value="all">{t("Any urgency")}</option>
                <option value="Urgent">{t("Urgent")}</option>
                <option value="Moderate">{t("Moderate")}</option>
                <option value="Low">{t("Low")}</option>
              </select>
              <select value={sort} onChange={(e) => handleSort(e.target.value)} disabled={locating} className="input w-auto py-2" aria-label={t("Sort donations")}>
                <option value="newest">{t("Newest first")}</option>
                <option value="urgent">{t("Most urgent")}</option>
                <option value="expiry">{t("Expiring soonest")}</option>
                <option value="nearest">{t(locating ? "Finding you…" : "Nearest to me")}</option>
              </select>
              <div className="inline-flex shrink-0 rounded-lg bg-slate-100 p-1" role="group" aria-label={t("Choose view")}>
                {[
                  { value: "grid", label: "List", Icon: GridIcon },
                  { value: "map", label: "Map", Icon: MapIcon },
                ].map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    onClick={() => setView(value)}
                    aria-pressed={view === value}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                      view === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t(label)}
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
            title={t("Couldn't load donations")}
            action={
              <button onClick={() => { setLoading(true); refresh(); }} className="btn btn-secondary btn-sm">
                {t("Try again")}
              </button>
            }
          >
            {t("{error}. Check your connection and try again.", { error: t(error) })}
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
              title={t("No donations posted yet")}
              description={t(
                user?.role === "donor"
                  ? "Have surplus food? Post your first donation and nearby NGOs can request it."
                  : "New donations will show up here as soon as donors post them."
              )}
              action={
                user?.role === "donor" && (
                  <button onClick={() => setShowForm(true)} className="btn btn-primary">
                    <PlusIcon className="h-4 w-4" /> {t("Post a donation")}
                  </button>
                )
              }
            />
          ) : (
            <EmptyState
              icon={SearchIcon}
              title={t("Nothing matches these filters")}
              description={t("Try another status, urgency or search term.")}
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
                    {t("Clear filters")}
                  </button>
                )
              }
            />
          )
        ) : view === "map" ? (
          <div>
            <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-2xl bg-slate-100" />}>
              <DonationMap
                donations={visibleDonations}
                userLocation={userLocation}
                onOpen={openFromMap}
                onLocate={locate}
                locating={locating}
              />
            </Suspense>
            <p className="mt-3 text-xs text-slate-500">
              {t("Showing {shown} of {total} donations on the map.", { shown: visibleDonations.filter(hasLocation).length, total: visibleDonations.length })}{" "}
              {t("Donations without a pin are placed by their address; ones whose address can't be found are left off.")}
            </p>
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
                trust={trust}
                unread={chat.byRequest}
                onChat={isMember ? setChatId : undefined}
                needsRating={toRate.has(d._id)}
                onRate={setRateFor}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={t("Post a donation")}
        description={t("Share the details so NGOs and volunteers can plan the pickup.")}
      >
        <DonationForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
      </Modal>

      <ChatDialog open={!!chatId} requestId={chatId} onClose={() => { setChatId(null); chat.refresh(); }} onRead={chat.refresh} />

      <RatingDialog
        key={rateFor?._id || "none"}
        open={!!rateFor}
        donationId={rateFor?._id}
        otherName={user?.role === "donor" ? rateFor?.claimedBy?.name : rateFor?.donor?.name}
        otherId={user?.role === "donor" ? rateFor?.claimedBy?._id : rateFor?.donor?._id}
        onClose={() => setRateFor(null)}
        onRated={() => {
          setToRate((s) => {
            const next = new Set(s);
            next.delete(rateFor?._id);
            return next;
          });
          setRateFor(null);
          notify({ type: "success", title: t("Thanks for your rating"), message: t("It helps everyone know who they can rely on.") });
        }}
      />
    </div>
  );
}
