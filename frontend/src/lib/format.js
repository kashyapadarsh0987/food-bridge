// Date and time helpers for donation cards.
export const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
};

export const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

// "in 3h 20m", "in 2 days", "expired 4h ago"
export const timeUntil = (value, now = Date.now()) => {
  if (!value) return { label: "", expired: false, hours: Infinity };
  const diff = new Date(value).getTime() - now;
  const expired = diff <= 0;
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  let span;
  if (mins < 60) span = `${Math.max(mins, 1)}m`;
  else if (hours < 24) span = `${hours}h${mins % 60 ? ` ${mins % 60}m` : ""}`;
  else span = `${days} day${days === 1 ? "" : "s"}`;

  return {
    label: expired ? `Expired ${span} ago` : `${span} left`,
    expired,
    hours: diff / 3600000,
  };
};

export const timeAgo = (value, now = Date.now()) => {
  if (!value) return "";
  const mins = Math.round((now - new Date(value).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};
