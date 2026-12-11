import { Link } from "react-router-dom";
import { LeafIcon } from "./Icons";

export default function Logo({ to = "/", light = false, className = "" }) {
  return (
    <Link to={to} className={`group inline-flex items-center gap-2.5 ${className}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-700/30 transition group-hover:scale-105">
        <LeafIcon className="h-5 w-5" />
      </span>
      <span className={`text-lg font-bold tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
        Food<span className={light ? "text-brand-300" : "text-brand-600"}>Bridge</span>
      </span>
    </Link>
  );
}
