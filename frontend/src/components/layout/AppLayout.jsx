import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import Logo from "../ui/Logo";
import Avatar from "../ui/Avatar";
import { RoleBadge } from "../ui/Badges";
import {
  ChevronDownIcon,
  InboxIcon,
  LayoutIcon,
  LogOutIcon,
  MapIcon,
  MenuIcon,
  PackageIcon,
  ShieldIcon,
  StarIcon,
  TruckIcon,
  UsersIcon,
  XIcon,
} from "../ui/Icons";
import { clearSession, getUser } from "../../lib/session";
import LanguageSwitch from "../LanguageSwitch";
import { useT } from "../../i18n/core";

// Each item is active when the path matches and, if given, the query matches too.
const sections = [
  {
    title: "Administration",
    items: [
      { to: "/admin", label: "Overview", icon: LayoutIcon, roles: ["admin"] },
      { to: "/admin/verifications", label: "Verifications", icon: ShieldIcon, roles: ["admin"] },
      { to: "/admin/users", label: "Users", icon: UsersIcon, roles: ["admin"] },
      { to: "/admin/donations", label: "Donations", icon: PackageIcon, roles: ["admin"] },
      { to: "/admin/requests", label: "Requests and pickups", icon: TruckIcon, roles: ["admin"] },
      { to: "/admin/ratings", label: "Ratings and reports", icon: StarIcon, roles: ["admin"] },
    ],
  },
  {
    title: "Workspace",
    items: [
      { to: "/dashboard", label: "Overview", icon: LayoutIcon, roles: ["donor", "receiver"] },
      { to: "/donations", label: "Donations", icon: PackageIcon, roles: ["donor", "receiver"], match: (q) => q.get("view") !== "map" },
      { to: "/donations?view=map", label: "Live map", icon: MapIcon, roles: ["donor", "receiver", "admin"], match: (q) => q.get("view") === "map" },
      { to: "/my-requests", label: "My requests", icon: InboxIcon, roles: ["receiver"] },
    ],
  },
];

const titles = {
  "/dashboard": "Overview",
  "/donations": "Donations",
  "/my-requests": "My requests",
  "/admin": "Admin overview",
  "/admin/verifications": "NGO verifications",
  "/admin/users": "Users",
  "/admin/donations": "All donations",
  "/admin/requests": "Requests and pickups",
  "/admin/ratings": "Ratings and reports",
};

const roleSubtitle = { donor: "Donor workspace", receiver: "NGO workspace", admin: "Admin console" };

function SideNav({ user, onNavigate }) {
  const t = useT();
  const location = useLocation();
  const query = new URLSearchParams(location.search);

  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
      {sections.map((section) => {
        const items = section.items.filter((i) => i.roles.includes(user?.role));
        if (!items.length) return null;
        return (
          <div key={section.title}>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t(section.title)}</p>
            <ul className="mt-2 space-y-0.5">
              {items.map(({ to, label, icon: Icon, match }) => {
                const path = to.split("?")[0];
                const active = location.pathname === path && (!match || match(query));
                return (
                  <li key={to}>
                    <Link
                      to={to}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon className={`h-[18px] w-[18px] ${active ? "text-brand-400" : "text-slate-500 group-hover:text-slate-300"}`} />
                      {t(label)}
                      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarUser({ user, onLogout }) {
  const t = useT();
  return (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-lg p-2">
        <Avatar name={user?.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
        </div>
        <button onClick={onLogout} className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white" title={t("Log out")} aria-label={t("Log out")}>
          <LogOutIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const t = useT();
  const user = getUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const pageTitle = t(
    location.pathname === "/donations" && new URLSearchParams(location.search).get("view") === "map"
      ? "Live map"
      : titles[location.pathname] || "FoodBridge"
  );

  const brand = (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
      <Logo to={user?.role === "admin" ? "/admin" : "/dashboard"} light />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-950 lg:flex">
        {brand}
        <div className="px-5 pt-4">
          <p className="text-xs font-medium text-slate-500">{t(roleSubtitle[user?.role] || "Workspace")}</p>
        </div>
        <SideNav user={user} />
        <SidebarUser user={user} onLogout={handleLogout} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 animate-fade-in bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 animate-slide-up flex-col bg-slate-950 shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <Logo to={user?.role === "admin" ? "/admin" : "/dashboard"} light />
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={t("Close menu")}>
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <SideNav user={user} onNavigate={() => setMobileOpen(false)} />
            <SidebarUser user={user} onLogout={handleLogout} />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="btn btn-ghost -ml-2 p-2 lg:hidden" aria-label={t("Open menu")}>
              <MenuIcon className="h-6 w-6" />
            </button>
            <div className="min-w-0">
              <p className="hidden text-xs font-medium text-slate-400 sm:block">FoodBridge / {t(roleSubtitle[user?.role] || "Workspace")}</p>
              <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">{pageTitle}</p>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <LanguageSwitch />
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition hover:bg-slate-100"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <Avatar name={user?.name} size="sm" />
                  <span className="hidden text-left leading-tight sm:block">
                    <span className="block max-w-[10rem] truncate text-sm font-semibold text-slate-900">{user?.name}</span>
                    <span className="block text-xs capitalize text-slate-500">{t(user?.role === "receiver" ? "NGO / volunteer" : user?.role === "donor" ? "Donor" : user?.role === "admin" ? "Admin" : user?.role)}</span>
                  </span>
                  <ChevronDownIcon className={`h-4 w-4 text-slate-400 transition ${menuOpen ? "rotate-180" : ""}`} />
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-64 animate-slide-up rounded-xl border border-slate-200 bg-white p-2 shadow-lift">
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                      <div className="mt-2">
                        <RoleBadge role={user?.role} />
                      </div>
                    </div>
                    <div className="my-1 h-px bg-slate-100" />
                    <Link
                      to="/"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {t("Home page")}
                    </Link>
                    <button
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700"
                    >
                      <LogOutIcon className="h-4 w-4" />
                      {t("Log out")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200/80 bg-white">
          <div className="flex flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} FoodBridge. {t("Rescue surplus food, feed communities.")}</p>
            <p>{t("AI insights are estimates. Always check food before serving.")}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
