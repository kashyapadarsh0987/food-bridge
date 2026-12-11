import { initials } from "../../lib/session";

const palette = [
  "bg-brand-100 text-brand-800",
  "bg-sky-100 text-sky-800",
  "bg-amber-100 text-amber-800",
  "bg-violet-100 text-violet-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

export default function Avatar({ name = "", size = "md" }) {
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-12 w-12 text-base" };
  const idx = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % palette.length;
  return (
    <span className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${sizes[size]} ${palette[idx]}`}>
      {initials(name)}
    </span>
  );
}
