// Date and time helpers for donation cards.
import { locale, t } from "../i18n/core";
export const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(locale(), {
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
  return d.toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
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
  if (mins < 60) span = t("{n}m", { n: Math.max(mins, 1) });
  else if (hours < 24) span = mins % 60 ? t("{h}h {m}m", { h: hours, m: mins % 60 }) : t("{n}h", { n: hours });
  else span = days === 1 ? t("1 day") : t("{n} days", { n: days });

  return {
    label: expired ? t("Expired {span} ago", { span }) : t("{span} left", { span }),
    expired,
    hours: diff / 3600000,
  };
};

export const timeAgo = (value, now = Date.now()) => {
  if (!value) return "";
  const mins = Math.round((now - new Date(value).getTime()) / 60000);
  if (mins < 1) return t("just now");
  if (mins < 60) return t("{n}m ago", { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("{n}h ago", { n: hours });
  const days = Math.floor(hours / 24);
  return t("{n}d ago", { n: days });
};
