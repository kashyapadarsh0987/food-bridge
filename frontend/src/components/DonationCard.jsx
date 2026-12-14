import { Link } from "react-router-dom";
import { UrgencyBadge, StatusBadge } from "./ui/Badges";
import StatusTracker from "./StatusTracker";
import Avatar from "./ui/Avatar";
import { Spinner } from "./ui/Feedback";
import {
  CheckCircleIcon,
  CheckIcon,
  StarIcon,
  ClockIcon,
  InboxIcon,
  MailIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
  SparklesIcon,
  UsersIcon,
  UtensilsIcon,
} from "./ui/Icons";
import { formatDateTime, timeAgo, timeUntil } from "../lib/format";
import { isOpen } from "../lib/status";
import { formatDistance } from "../lib/geo";
import { photoUrl } from "../api";
import { useT } from "../i18n/core";
import { PickupCodeBox } from "./features/PickupCode";
import { ChatButton } from "./features/Chat";
import { ProfileLink, TrustLine } from "./features/Trust";

const urgencyAccent = {
  Urgent: "before:bg-red-500",
  Moderate: "before:bg-amber-400",
  Low: "before:bg-emerald-400",
};

export default function DonationCard({
  id,
  donation: d,
  user,
  myRequest,
  distance,
  requesting,
  onRequest,
  requestsState,
  onToggleRequests,
  approvingId,
  onApprove,
  trust = {},
  unread = {},
  onChat,
  needsRating,
  onRate,
}) {
  const t = useT();
  const expiry = timeUntil(d.expiryTime);
  const isMine = user?.role === "donor" && d.donor?._id === user.id;
  const open = isOpen(d);
  const canRequest = user?.role === "receiver" && open;
  const canManage = isMine && open;
  const image = photoUrl(d);
  const aiFailed = d.safetyTip === "Could not generate tip right now.";
  const hasAi = d.estimatedMeals || (d.safetyTip && !aiFailed) || d.urgencyReason;

  const expiryTone = expiry.expired
    ? "text-slate-400"
    : expiry.hours < 6
    ? "text-red-600 font-semibold"
    : expiry.hours < 24
    ? "text-amber-600 font-medium"
    : "text-slate-600";

  return (
    <article
      id={id}
      className={`card relative scroll-mt-24 flex flex-col overflow-hidden p-5 transition hover:shadow-lift before:absolute before:inset-y-0 before:left-0 before:w-1 ${
        urgencyAccent[d.urgency] || "before:bg-slate-300"
      } ${!open ? "opacity-90" : ""}`}
    >
      {image && (
        <div className="-mx-5 -mt-5 mb-4 aspect-[16/9] overflow-hidden bg-slate-100">
          <img src={image} alt={d.foodType} loading="lazy" className="h-full w-full object-cover" />
        </div>
      )}
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-lg font-semibold text-slate-900">{d.foodType}</h3>
            {isMine && <span className="badge bg-slate-900 text-white ring-slate-900">{t("Yours")}</span>}
          </div>
          <p className="mt-0.5 text-sm font-medium text-slate-500">{d.quantity}</p>
        </div>
        <UrgencyBadge urgency={d.urgency} />
      </div>

      {d.description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{d.description}</p>}

      {/* Meta */}
      <dl className="mt-4 space-y-2 text-sm">
        {d.pickupAddress && (
          <div className="flex items-start gap-2 text-slate-600">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dt className="sr-only">{t("Pickup address")}</dt>
            <dd>{d.pickupAddress}</dd>
          </div>
        )}
        <div className="flex items-start gap-2">
          <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <dt className="sr-only">{t("Best before")}</dt>
          <dd className="text-slate-600">
            {t("Best before {time}", { time: formatDateTime(d.expiryTime) })}
            {open && <span className={`ml-1.5 ${expiryTone}`}>· {expiry.label}</span>}
          </dd>
        </div>
        {distance != null && (
          <div className="flex items-start gap-2">
            <NavigationIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
            <dt className="sr-only">{t("Distance")}</dt>
            <dd className="font-medium text-brand-700">{formatDistance(distance)}</dd>
          </div>
        )}
      </dl>

      {d.status !== "available" && (
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/60 px-2 pb-2.5 pt-3">
          <StatusTracker donation={d} compact />
          {d.claimedBy?.name && (isMine || user?.role === "admin") && (
            <p className="mt-2.5 text-center text-xs text-slate-500">
              {d.status === "claimed"
                ? t("Waiting for {name} to confirm pickup", { name: d.claimedBy.name })
                : t("Collected by {name}", { name: d.claimedBy.name })}
            </p>
          )}
        </div>
      )}

      {isMine && d.status === "claimed" && <PickupCodeBox donation={d} />}

      {/* AI insights */}
      {hasAi && (
        <div className="mt-4 rounded-xl bg-gradient-to-br from-brand-50 to-emerald-50/30 p-4 ring-1 ring-inset ring-brand-100">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
              <SparklesIcon className="h-4 w-4" /> {t("AI insights")}
            </p>
            {d.estimatedMeals ? (
              <p className="flex items-center gap-1.5 text-sm text-slate-600">
                <UtensilsIcon className="h-4 w-4 text-brand-600" />
                <span className="text-lg font-bold text-slate-900">~{d.estimatedMeals}</span> {t("meals")}
              </p>
            ) : null}
          </div>
          {d.safetyTip && !aiFailed && <p className="mt-2 text-sm leading-relaxed text-slate-700">{d.safetyTip}</p>}
          {d.urgencyReason && d.urgencyReason !== "Could not classify automatically." && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              <span className="font-medium text-slate-600">{t("Why {urgency}:", { urgency: t(d.urgency || "").toLowerCase() })}</span> {d.urgencyReason}
            </p>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={d.donor?.name || "?"} size="sm" />
            <div className="min-w-0 leading-tight">
              <ProfileLink
                userId={d.donor?._id}
                name={d.donor?.name || t("Unknown donor")}
                className="block max-w-full truncate text-sm font-medium text-slate-800"
              />
              <p className="text-xs text-slate-400">{d.createdAt ? t("Posted {time}", { time: timeAgo(d.createdAt) }) : t("Donor")}</p>
              {trust[d.donor?._id] && (
                <div className="mt-1">
                  <TrustLine trust={trust[d.donor._id]} />
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={open && expiry.expired ? "expired" : d.status} />
          </div>
        </div>

        {canRequest && (
          <div className="mt-4">
            {myRequest ? (
              <Link
                to="/my-requests"
                className="flex items-center justify-center gap-2 rounded-lg bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
              >
                <CheckCircleIcon className="h-4 w-4" /> {t("Request sent · awaiting donor")}
              </Link>
            ) : (
              <button onClick={() => onRequest(d._id)} disabled={requesting} className="btn btn-primary w-full">
                {requesting ? <Spinner /> : <InboxIcon className="h-4 w-4" />}
                {t(requesting ? "Sending request…" : "Request this donation")}
              </button>
            )}
          </div>
        )}

        {user?.role === "receiver" && !open && myRequest?.status === "approved" && (
          <Link to="/my-requests" className="btn btn-primary mt-4 w-full">
            <CheckCircleIcon className="h-4 w-4" /> {t("Approved for you · track pickup")}
          </Link>
        )}

        {user?.role === "receiver" && myRequest && myRequest.status !== "rejected" && onChat && (
          <div className="mt-2 flex justify-center">
            <ChatButton
              unread={unread[myRequest._id] || 0}
              onClick={() => onChat(myRequest._id)}
              label={t("Message donor")}
              className="btn btn-ghost btn-sm"
            />
          </div>
        )}

        {isMine && d.approvedRequestId && ["claimed", "picked_up"].includes(d.status) && onChat && (
          <div className="mt-4">
            <ChatButton
              unread={unread[d.approvedRequestId] || 0}
              onClick={() => onChat(d.approvedRequestId)}
              label={t("Message {name}", { name: d.claimedBy?.name || t("NGO") })}
              className="btn btn-secondary w-full"
            />
          </div>
        )}

        {needsRating && onRate && (
          <button onClick={() => onRate(d)} className="btn btn-primary mt-4 w-full">
            <StarIcon className="h-4 w-4" />
            {isMine ? t("Rate {name}", { name: d.claimedBy?.name || t("the NGO") }) : t("Rate the donor")}
          </button>
        )}

        {canManage && (
          <div className="mt-4">
            <button onClick={() => onToggleRequests(d._id)} className="btn btn-secondary w-full">
              {requestsState?.loading ? <Spinner /> : <UsersIcon className="h-4 w-4" />}
              {requestsState?.open
                ? t("Hide requests")
                : requestsState?.items
                ? t("View requests ({n})", { n: requestsState.items.length })
                : t("View requests")}
            </button>

            {requestsState?.open && requestsState.items && (
              <div className="mt-3 animate-fade-in rounded-xl border border-slate-200 bg-slate-50/60">
                {requestsState.items.length === 0 ? (
                  <p className="px-4 py-5 text-center text-sm text-slate-500">
                    {t("No requests yet. Verified NGOs and volunteers will appear here.")}
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-slate-200">
                      {requestsState.items.map((r) => (
                        <li key={r._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                          <Avatar name={r.receiver?.name || "?"} size="sm" />
                          <div className="min-w-0 flex-1 text-sm">
                            <ProfileLink userId={r.receiver?._id} name={r.receiver?.name} className="block max-w-full truncate font-semibold text-slate-900" />
                            {trust[r.receiver?._id] && (
                              <div className="my-0.5">
                                <TrustLine trust={trust[r.receiver._id]} />
                              </div>
                            )}
                            <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                              <MailIcon className="h-3.5 w-3.5" /> {r.receiver?.email}
                            </p>
                            {r.receiver?.phone && (
                              <p className="flex items-center gap-1 text-xs text-slate-500">
                                <PhoneIcon className="h-3.5 w-3.5" /> {r.receiver.phone}
                              </p>
                            )}
                          </div>
                          {onChat && (
                            <ChatButton unread={unread[r._id] || 0} onClick={() => onChat(r._id)} label={t("Chat")} />
                          )}
                          <button
                            onClick={() => onApprove(r._id, d._id)}
                            disabled={!!approvingId}
                            className="btn btn-primary btn-sm"
                          >
                            {approvingId === r._id ? <Spinner className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
                            {t("Approve")}
                          </button>
                        </li>
                      ))}
                    </ul>
                    {requestsState.items.length > 1 && (
                      <p className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500">
                        {t("Approving one request marks this donation as claimed and declines the others.")}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
