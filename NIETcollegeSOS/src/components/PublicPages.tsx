import {
  Building2,
  Clock,
  FileWarning,
  Mail,
  MapPin,
  PhoneCall,
  Search,
  Shield,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { OneTapEmergencyDirectory } from './OneTapEmergencyDirectory';

export function ContactsPage() {
  const { overview, setRoute, setFloatingSosOpen, setQuickCallOpen } = useApp();
  const authorities = useMemo(
    () => (overview?.authorities ?? []).filter((a) => a.active),
    [overview?.authorities]
  );

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(authorities.map((a) => a.category)))],
    [authorities]
  );

  const filteredAuthorities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return authorities.filter((a) => {
      if (selectedCategory !== 'ALL' && a.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.officialName.toLowerCase().includes(q) ||
        a.designation.toLowerCase().includes(q) ||
        a.department.toLowerCase().includes(q) ||
        a.officeLocation.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [authorities, query, selectedCategory]);

  const categoryCards = [
    {
      title: 'STUDENT SAFETY & WELFARE',
      subtitle:
        'Anti-Ragging Committee, Anti-Ragging Squad, Student Grievance Cell, Discipline Committee & Student Welfare Office',
      icon: ShieldCheck,
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      title: 'WOMEN GRIEVANCE & SUPPORT',
      subtitle:
        'Women Grievance Cell, Internal Complaints Committee (ICC) & Women Security Support',
      icon: Shield,
      accent: 'text-rose-600 dark:text-rose-400',
    },
    {
      title: 'CAMPUS MEDICAL & OPERATIONS',
      subtitle:
        'NIET Main Security Office, Emergency Response Team, Fire & Safety, Campus Medical Room & Residential Wardens',
      icon: Users,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'COLLEGE ADMINISTRATION',
      subtitle:
        'Director Office, Deans (Academics & Student Welfare), Department HODs, Registrar & Examination Department',
      icon: Building2,
      accent: 'text-[#0B192C] dark:text-slate-200',
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              NIET Greater Noida · Campus Support &amp; One-Tap Emergency Calling
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#0B192C] dark:text-white">
              Campus Directory &amp; Emergency Helplines
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Browse verified NIET Greater Noida academic departments, statutory national emergency helplines, and open the slide-out Quick Emergency Call drawer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRoute('report-emergency')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <FileWarning className="h-4 w-4 text-amber-600" />
              Report Incident
            </button>
            <button
              type="button"
              onClick={() => setFloatingSosOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
            >
              <Siren className="h-4 w-4" />
              SOS Quick Calling
            </button>
            <button
              type="button"
              onClick={() => setQuickCallOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
            >
              <PhoneCall className="h-4 w-4" />
              Slide Drawer
            </button>
          </div>
        </div>
      </div>

      {/* One-Tap Emergency Calling System */}
      <OneTapEmergencyDirectory />

      {/* Campus Authorities Search & Listing */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
                Verified Campus Officials &amp; Committees ({filteredAuthorities.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Updated and verified by the NIET Campus Administration console.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search department, role, office..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#0B192C] text-white dark:bg-blue-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredAuthorities.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No campus office entries match your search.
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredAuthorities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                        {item.category}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          item.verified
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {item.verified ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                      {item.officialName}
                    </h3>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {item.designation} · {item.department}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    {item.officeLocation && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{item.officeLocation}</span>
                      </p>
                    )}
                    {item.availability && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{item.availability}</span>
                      </p>
                    )}
                    {item.phone && !item.phone.toLowerCase().includes('pending') && (
                      <p className="flex items-center gap-1.5 font-mono">
                        <PhoneCall className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <a
                          href={`tel:${item.phone.replace(/[^0-9+]/g, '')}`}
                          className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          {item.phone}
                        </a>
                      </p>
                    )}
                    {item.email && !item.email.includes('pending.') && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <a
                          href={`mailto:${item.email}`}
                          className="truncate font-medium text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {item.email}
                        </a>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4 NIET Category Overview Cards */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {categoryCards.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left dark:border-slate-800 dark:bg-[#0F172A]"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-5 w-5 ${cat.accent}`} />
                    <h3 className="font-display text-base font-extrabold tracking-wide text-[#0B192C] dark:text-white">
                      {cat.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {cat.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickCallOpen(true)}
                  className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Open in Quick Emergency Call Drawer
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AboutPage() {
  const { setRoute, user } = useApp();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
        NIET Greater Noida · Smart Campus Safety Portal
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B192C] dark:text-white sm:text-4xl">
        A smarter, safer and more connected campus for everyone.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        Built for the Noida Institute of Engineering and Technology (NIET), Knowledge Park II, Greater Noida. It unifies emergency SOS dispatch with Verified Delivery Receipts, one-tap statutory &amp; campus calling, interactive indoor/outdoor campus mapping, Women Safety &amp; Anti-Ragging reporting, medical assistance, hostel visitor management, lost &amp; found tracking, QR safety checkpoints, and AI safety guidance inside one role-secured platform.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white sm:col-span-2 dark:border-slate-800 dark:bg-[#0F172A]">
          <img
            src="/assets/aistudio/niet-college-2_46fe96f8.webp"
            alt="NIET Greater Noida academic buildings and central campus lawn"
            className="h-64 w-full object-cover"
          />
          <div className="p-4">
            <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
              NIET Greater Noida Campus Quadrangle
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Plot 19, Knowledge Park II, Greater Noida · Main Academic Complex
            </p>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
          <img
            src="/assets/niet/niet-college-1.webp"
            alt="NIET Greater Noida main entry gate and front facade"
            loading="lazy"
            className="h-64 w-full object-cover"
          />
          <div className="p-4">
            <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
              Main Gate &amp; Front Facade
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Est. 2001 · 24/7 Gate Security Checkpoint
            </p>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
          <img
            src="/assets/niet/classroom.webp"
            alt="NIET Greater Noida classroom"
            loading="lazy"
            className="h-44 w-full object-cover"
          />
          <div className="p-3.5">
            <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
              Academic Classrooms
            </p>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
          <img
            src="/assets/niet/library.webp"
            alt="NIET Greater Noida library"
            loading="lazy"
            className="h-44 w-full object-cover"
          />
          <div className="p-3.5">
            <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
              Central Library
            </p>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
          <img
            src="/assets/niet/lab.webp"
            alt="NIET Greater Noida engineering laboratory"
            loading="lazy"
            className="h-44 w-full object-cover"
          />
          <div className="p-3.5">
            <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
              Engineering &amp; Technical Labs
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <ShieldCheck className="h-5 w-5 text-blue-600" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0B192C] dark:text-white">
            Zero-Trust Role Enforcement
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Public registration issues standard Student accounts only. Security, Medical, Warden, Faculty, and Admin permissions are provisioned exclusively by authorized Campus Administrators.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <Building2 className="h-5 w-5 text-blue-600" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0B192C] dark:text-white">
            Honest Blueprint Governance
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Campus maps and contact directories clearly label sample entries until verified NIET Greater Noida floor plans and official extensions are uploaded in the Admin Console.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <MapPin className="h-5 w-5 text-blue-600" />
          <h2 className="mt-3 font-display text-base font-bold text-[#0B192C] dark:text-white">
            Verified Delivery Receipts
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Every SOS broadcast, incident submission, and emergency notification records exact responder delivery counts and audit timestamps.
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setRoute(user ? 'dashboard' : 'auth')}
          className="rounded-lg bg-[#0B192C] px-5 py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
        >
          {user ? 'Open Role Dashboard' : 'Sign In / Get Started'}
        </button>
        <button
          type="button"
          onClick={() => setRoute('map')}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B192C] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          Explore Interactive Campus Map
        </button>
      </div>
    </div>
  );
}
