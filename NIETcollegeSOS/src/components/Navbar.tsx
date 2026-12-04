import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useApp, type AppRoute } from '../context/AppContext';

export function Navbar() {
  const { route, setRoute, user } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; target: AppRoute; scrollTo?: string }[] = [
    { label: 'Home', target: 'home' },
    { label: 'Campus Map', target: 'map' },
    { label: 'Directory', target: 'contacts' },
    { label: 'Report Emergency', target: 'report-emergency' },
    { label: 'About', target: 'about' },
  ];

  const handleNav = (item: { target: AppRoute; scrollTo?: string }) => {
    setMobileOpen(false);
    setRoute(item.target);
    if (item.scrollTo) {
      setTimeout(() => {
        document.getElementById(item.scrollTo!)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1324]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single clean text wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ target: 'home' })}
          className="font-display text-lg font-extrabold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Campus Emergency
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navItems.map((item) => {
            const isActive =
              item.scrollTo === undefined && route === item.target;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0B192C] dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5 ${
                  isActive
                    ? 'text-[#0B192C] underline decoration-2 underline-offset-8 decoration-blue-600 dark:text-white'
                    : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRoute(user ? 'dashboard' : 'auth')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0B192C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#142B4A] whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {user ? 'Open Dashboard' : 'Get Started'}
          </button>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-[#0B1324]">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item)}
                className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setRoute(user ? 'dashboard' : 'auth');
              }}
              className="mt-2 w-full rounded-lg bg-[#0B192C] px-4 py-2.5 text-center text-sm font-semibold text-white dark:bg-blue-600"
            >
              {user ? 'Open Dashboard' : 'Login / Get Started'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
