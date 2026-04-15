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
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stroke bg-raised pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid h-14 max-w-screen-sm grid-cols-3">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'relative flex min-h-10 flex-col items-center justify-center gap-1 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-teal',
                isActive ? 'text-teal' : 'text-t3 hover:text-t2',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 h-[2px] w-8 -translate-x-1/2 rounded-full bg-teal"
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className="h-5 w-5"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
