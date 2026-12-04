import { PhoneCall, Search, ShieldAlert, Siren } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  HELPLINE_CATEGORIES,
  STATUTORY_HELPLINES,
  type HelplineCategory,
} from '../data/emergencyHelplines';

type FilterTab = 'All Helplines' | HelplineCategory;

export function OneTapEmergencyDirectory() {
  const { setFloatingSosOpen, setQuickCallOpen } = useApp();
  const [activeTab, setActiveTab] = useState<FilterTab>('All Helplines');
  const [search, setSearch] = useState('');

  const tabs: FilterTab[] = ['All Helplines', ...HELPLINE_CATEGORIES];

  const filteredHelplines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STATUTORY_HELPLINES.filter((h) => {
      if (activeTab !== 'All Helplines' && h.category !== activeTab) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.number.toLowerCase().includes(q) ||
        h.category.toLowerCase().includes(q) ||
        h.description.toLowerCase().includes(q)
      );
    });
  }, [activeTab, search]);

  return (
    <section className="border-y border-slate-800 bg-[#0B192C] py-14 text-white dark:bg-[#050A14]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-red-400">
              NIET Greater Noida · Direct Native Dialer Integration
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white">
              One-Tap Instant Emergency Calling
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Tap any verified statutory emergency helpline below to open your phone&apos;s native dialer immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="tel:112"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-extrabold tracking-wide text-white shadow-lg shadow-red-600/30 hover:bg-red-700 whitespace-nowrap"
            >
              <PhoneCall className="h-4 w-4" />
              CALL 112 NOW
            </a>
            <button
              type="button"
              onClick={() => setFloatingSosOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-red-400/50 bg-red-950/50 px-4 py-2.5 text-xs font-bold tracking-wide text-red-100 hover:bg-red-900/70 whitespace-nowrap"
            >
              <ShieldAlert className="h-4 w-4 text-red-400" />
              SOS QUICK PANEL
            </button>
            <button
              type="button"
              onClick={() => setQuickCallOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold tracking-wide text-white hover:bg-white/20 whitespace-nowrap"
            >
              <Siren className="h-4 w-4 text-blue-300" />
              QUICK CALL DRAWER
            </button>
          </div>
        </div>

        {/* Category Tabs & Search */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab
                    ? 'bg-red-600 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emergency helpline..."
              className="w-full rounded-lg border border-white/15 bg-white/10 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Statutory Emergency Helplines Grid */}
        {filteredHelplines.length > 0 && (
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredHelplines.map((hl) => (
              <div
                key={hl.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/5 p-5 transition-colors hover:border-red-500/50 hover:bg-white/10"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                      {hl.category}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                      {hl.badge}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-white">
                    {hl.name}
                  </h3>
                  <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-red-400">
                    {hl.number}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {hl.description}
                  </p>
                </div>

                <a
                  href={hl.telUri}
                  className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-extrabold tracking-wide text-white hover:bg-red-700"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  CALL NOW
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
