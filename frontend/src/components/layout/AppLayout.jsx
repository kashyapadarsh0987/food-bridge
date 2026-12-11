import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import Logo from "../ui/Logo";
import Avatar from "../ui/Avatar";
import { RoleBadge } from "../ui/Badges";
import { ChevronDownIcon, InboxIcon, LogOutIcon, MenuIcon, PackageIcon, ShieldIcon, XIcon } from "../ui/Icons";
import { clearSession, getUser } from "../../lib/session";

const navItems = [
  { to: "/donations", label: "Donations", icon: PackageIcon, roles: ["donor", "receiver", "admin"] },
  { to: "/my-requests", label: "My requests", icon: InboxIcon, roles: ["receiver"] },
  { to: "/admin", label: "Admin console", icon: ShieldIcon, roles: ["admin"] },
];

export default function AppLayout() {
  const user = getUser();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const items = navItems.filter((i) => i.roles.includes(user?.role));

  const linkCls = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Logo to="/donations" />

          <nav className="hidden items-center gap-1 md:flex">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkCls}>
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="relative hidden md:block" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-3 rounded-xl py-1.5 pl-1.5 pr-3 transition hover:bg-slate-100"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar name={user?.name} size="sm" />
                <span className="text-left leading-tight">
                  <span className="block text-sm font-semibold text-slate-900">{user?.name}</span>
                  <span className="block text-xs capitalize text-slate-500">{user?.role}</span>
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
                  <button
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700"
                  >
                    <LogOutIcon className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => setMobileOpen((o) => !o)}
              className="btn btn-ghost p-2 md:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
            >
              {mobileOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="animate-fade-in border-t border-slate-200 bg-white px-4 pb-4 pt-3 md:hidden">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <Avatar name={user?.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <RoleBadge role={user?.role} />
            </div>
            <nav className="mt-3 flex flex-col gap-1">
              {items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={linkCls} onClick={() => setMobileOpen(false)}>
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <button onClick={handleLogout} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                <LogOutIcon className="h-4 w-4" />
                Log out
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} FoodBridge. Rescue surplus food, feed communities.</p>
          <p>AI insights are estimates. Always check food before serving.</p>
        </div>
      </footer>
    </div>
  );
}
