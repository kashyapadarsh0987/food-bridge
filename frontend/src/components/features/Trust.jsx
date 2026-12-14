import { useEffect, useState } from "react";
import api from "../../api";
import Modal from "../ui/Modal";
import Avatar from "../ui/Avatar";
import { Spinner } from "../ui/Feedback";
import { AwardIcon, CheckCircleIcon, ShieldIcon, StarIcon, UtensilsIcon } from "../ui/Icons";
import { useT } from "../../i18n/core";
import { formatDate, timeAgo } from "../../lib/format";
import { forgetTrust } from "../../lib/useTrust";

const BADGES = {
  verified: { label: "Verified", Icon: ShieldIcon, cls: "bg-sky-50 text-sky-700 ring-sky-600/20" },
  trusted_donor: { label: "Trusted donor", Icon: CheckCircleIcon, cls: "bg-brand-50 text-brand-700 ring-brand-600/20" },
  top_rated: { label: "Top rated", Icon: StarIcon, cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  meals_10: { label: "10 meals saved", Icon: UtensilsIcon, cls: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  meals_50: { label: "50 meals saved", Icon: AwardIcon, cls: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  meals_100: { label: "100 meals saved", Icon: AwardIcon, cls: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  meals_500: { label: "500 meals saved", Icon: AwardIcon, cls: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20" },
};

export function Stars({ value = 0, size = "h-3.5 w-3.5" }) {
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <StarIcon key={i} className={`${size} ${i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
      ))}
    </span>
  );
}

export function BadgeChips({ badges = [], max = 3 }) {
  const t = useT();
  if (!badges.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {badges.slice(0, max).map((b) => {
        const s = BADGES[b];
        if (!s) return null;
        const { Icon } = s;
        return (
          <span key={b} className={`badge px-2 py-0 text-[11px] ${s.cls}`}>
            <Icon className="h-3 w-3" /> {t(s.label)}
          </span>
        );
      })}
    </span>
  );
}

// "★ 4.6 (12)" plus badges, in one line.
export function TrustLine({ trust, showBadges = true }) {
  const t = useT();
  if (!trust) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
      {trust.count > 0 ? (
        <span className="inline-flex items-center gap-1" title={t("{avg} out of 5 from {n} ratings", { avg: trust.avg, n: trust.count })}>
          <StarIcon className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-slate-700">{trust.avg}</span>
          <span>({trust.count})</span>
        </span>
      ) : (
        <span className="text-slate-400">{t("No ratings yet")}</span>
      )}
      {showBadges && <BadgeChips badges={trust.badges} />}
    </span>
  );
}

// Profile card: rating, badges and recent reviews.
export function ProfileDialog({ userId, onClose }) {
  const t = useT();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    setData(null);
    setError("");
    api
      .get(`/users/${userId}/profile`)
      .then(({ data }) => alive && setData(data))
      .catch(() => alive && setError(t("Couldn't load this profile")));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const trust = data?.trust;
  return (
    <Modal open={!!userId} onClose={onClose} size="md" title={data?.name || t("Profile")}>
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : !data ? (
        <div className="grid h-40 place-items-center text-slate-400">
          <Spinner className="h-6 w-6" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={data.name} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-500">
                {data.role === "receiver" ? t("NGO / volunteer") : t("Donor")} ·{" "}
                {t("member since {date}", { date: formatDate(data.memberSince) })}
              </p>
              <div className="mt-1">
                <TrustLine trust={trust} showBadges={false} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">{t("Meals saved")}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{(trust?.meals || 0).toLocaleString()}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">{data.role === "receiver" ? t("Pickups done") : t("Donations rescued")}</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{(trust?.rescued || 0).toLocaleString()}</p>
            </div>
          </div>
          {trust?.badges?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Badges")}</p>
              <div className="mt-2">
                <BadgeChips badges={trust.badges} max={10} />
              </div>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Recent reviews")}</p>
            {data.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">{t("No reviews yet.")}</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {data.reviews.map((r) => (
                  <li key={r._id} className="py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <Stars value={r.stars} />
                      <span className="text-xs text-slate-400">{timeAgo(r.createdAt)}</span>
                    </div>
                    {r.comment && <p className="mt-1 text-sm text-slate-700">“{r.comment}”</p>}
                    <p className="mt-0.5 text-xs text-slate-500">{r.fromName}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

// Clickable name that opens the profile card.
export function ProfileLink({ userId, name, className = "" }) {
  const [open, setOpen] = useState(false);
  if (!userId) return <span className={className}>{name}</span>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`text-left hover:underline ${className}`}>
        {name}
      </button>
      {open && <ProfileDialog userId={userId} onClose={() => setOpen(false)} />}
    </>
  );
}

const STAR_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

// Rate the other side after a delivery.
export function RatingDialog({ open, donationId, otherName, otherId, onClose, onRated }) {
  const t = useT();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The parent gives each pickup its own key, so this form starts fresh every time.

  const submit = async (e) => {
    e.preventDefault();
    if (!stars) {
      setError(t("Choose 1 to 5 stars"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post(`/ratings/${donationId}`, { stars, comment });
      if (otherId) forgetTrust(otherId);
      onRated?.(stars);
    } catch (err) {
      setError(t(err.response?.data?.message || "Couldn't save your rating. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const shown = hover || stars;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={t("Rate {name}", { name: otherName || t("this pickup") })}
      description={t("Your rating helps others know who they can rely on.")}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-col items-center gap-2">
          <div className="flex gap-1" role="radiogroup" aria-label={t("Stars")} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={stars === i}
                aria-label={t("{n} stars", { n: i })}
                onMouseEnter={() => setHover(i)}
                onClick={() => setStars(i)}
                className="rounded-md p-1 transition hover:scale-110"
              >
                <StarIcon className={`h-9 w-9 ${i <= shown ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
              </button>
            ))}
          </div>
          <p className="h-5 text-sm font-medium text-slate-600">{shown ? t(STAR_WORDS[shown]) : ""}</p>
        </div>
        <div>
          <label htmlFor="rating-comment" className="label">
            {t("Comment (optional)")}
          </label>
          <textarea
            id="rating-comment"
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("For example: on time, food was well packed")}
            className="input resize-none"
          />
        </div>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            {t("Later")}
          </button>
          <button type="submit" disabled={busy || !stars} className="btn btn-primary">
            {busy ? <Spinner /> : <StarIcon className="h-4 w-4" />} {t("Submit rating")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
