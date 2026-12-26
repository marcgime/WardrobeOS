import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Shirt, PlusSquare, Sparkles, Shield, LogOut } from "lucide-react";
import type { UserProfile } from "@/core/types/domain";

interface AppShellProps {
  profile: UserProfile;
  onSignOut: () => void;
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof Shirt;
  adminOnly?: boolean;
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: "/wardrobe", label: "Armario", icon: Shirt },
  { to: "/ingest", label: "Añadir", icon: PlusSquare },
  { to: "/stylist", label: "Looks", icon: Sparkles },
  { to: "/admin", label: "Admin", icon: Shield, adminOnly: true }
];

export function AppShell({ profile, onSignOut, children }: AppShellProps) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || profile.role === "admin");

  return (
    <div className="min-h-dvh bg-surface-canvas text-ink-primary flex flex-col lg:flex-row">
      <aside
        aria-label="Navegación principal"
        className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-border-subtle bg-surface-base px-4 py-6 justify-between"
      >
        <div className="space-y-8">
          <div className="px-2">
            <span className="text-lg font-semibold tracking-tight text-ink-primary">
              WardrobeOS
            </span>
          </div>

          <nav className="space-y-1">
            {visibleItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-accent text-accent-onAccent"
                      : "text-ink-secondary hover:bg-surface-inset hover:text-ink-primary"
                  ].join(" ")
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-border-subtle pt-4 space-y-3">
          <div className="px-2">
            <p className="text-sm font-medium text-ink-primary truncate">{profile.displayName}</p>
            <p className="text-xs text-ink-secondary truncate">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm text-ink-secondary hover:bg-surface-inset hover:text-ink-primary transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 w-full max-w-content mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 safe-top">
        {children}
      </main>

      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 border-t border-border-subtle bg-surface-elevated safe-bottom z-40"
      >
        <div className="grid grid-flow-col auto-cols-fr">
          {visibleItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  "flex flex-col items-center justify-center gap-1 py-3 text-xs font-medium transition-colors",
                  isActive ? "text-ink-primary" : "text-ink-secondary"
                ].join(" ")
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
