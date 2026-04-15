import { NavLink, useLocation } from 'react-router-dom';
import { Dumbbell, History, Home } from 'lucide-react';

const tabs = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell },
  { to: '/history', label: 'History', icon: History },
];

// Routes where the bottom nav is hidden (linear flows)
const HIDDEN_ROUTES = ['/onboarding'];

export function BottomTabs() {
  const { pathname } = useLocation();
  if (HIDDEN_ROUTES.some((r) => pathname.startsWith(r))) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid h-14 max-w-screen-sm grid-cols-3">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'flex min-h-10 flex-col items-center justify-center gap-1 text-xs focus:outline-none focus:ring-2 focus:ring-ring',
                isActive ? 'text-primary' : 'text-muted-foreground',
              ].join(' ')
            }
          >
            <Icon aria-hidden="true" className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
