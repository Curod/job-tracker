import { NavLink, Outlet } from "react-router";
import { useLogout, useMe } from "../auth/hooks";

const links = [
  { to: "/", label: "Board", end: true },
  { to: "/reminders", label: "Reminders" },
  { to: "/companies", label: "Companies" },
  { to: "/stats", label: "Stats" },
  { to: "/profile", label: "Profile" },
];

export function Layout() {
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">Job Tracker</span>
          <nav aria-label="Main" className="flex flex-wrap gap-1 text-sm">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 ${isActive ? "bg-ink text-white" : "text-muted hover:bg-paper hover:text-ink"}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-muted sm:inline">{user?.email}</span>
            <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending} className="btn-quiet py-1.5">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
