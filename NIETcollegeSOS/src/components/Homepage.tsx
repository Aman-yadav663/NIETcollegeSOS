import {
  AlertTriangle,
  ArrowRight,
  Bot,
  ChevronDown,
  FileWarning,
  MapPin,
  Moon,
  PackageSearch,
  PhoneCall,
  QrCode,
  ShieldAlert,
  Siren,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { useApp, type AppRoute } from '../context/AppContext';
import { CampusSosSystem } from './CampusSosSystem';
import { OneTapEmergencyDirectory } from './OneTapEmergencyDirectory';

const FAQS = [
  {
    q: 'Does pressing Emergency SOS automatically place a phone call to 112 or external police?',
    a: 'No browser application can place an automatic carrier phone call without user action. Inside the portal, SOS creates a verified digital alert in the Campus Security Control Room with real-time delivery proof, while Quick Call provides direct tel: links to trigger your device phone dialer.',
  },
  {
    q: 'Are the room numbers and floor maps currently official NIET blueprints?',
    a: 'Until your Campus Administrator uploads verified NIET Greater Noida floor plans and approves locations, all building coordinates and floor markers are clearly labeled as Sample Layouts pending verification.',
  },
  {
    q: 'How are privileged Security, Medical, Warden, and Admin roles assigned?',
    a: 'Public registration creates Student accounts only. Privileged staff roles are provisioned exclusively by an authorized Campus Administrator inside the Administrator Control Panel.',
  },
  {
    q: 'What does a Verified Delivery Receipt mean?',
    a: 'Every SOS alert displays the exact number of authorized campus responders notified and tracks acknowledgement, dispatch, and resolution timestamps—never faked confirmations.',
  },
];

export function Homepage() {
  const {
    setRoute,
    user,
    overview,
    darkMode,
    toggleDarkMode,
    setQuickCallOpen,
  } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const goProtected = (target: AppRoute) => {
    if (user) {
      setRoute(target);
    } else {
      setRoute('auth');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goPublic = (target: AppRoute) => {
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stats = overview?.stats;
  const announcements = overview?.announcements ?? [];

  return (
    <div className="bg-slate-50 text-slate-900 dark:bg-[#070D19] dark:text-slate-100">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-[#0B192C] dark:border-slate-800">
        {/* Authentic NIET Greater Noida Campus Photograph Background */}
        <img
          src="/assets/aistudio/niet-college-2_46fe96f8.webp"
          alt="Noida Institute of Engineering and Technology (NIET) Greater Noida Campus Exterior"
          className="absolute inset-0 h-full w-full object-cover object-center"
          fetchPriority="high"
        />
        {/* Subtle dark overlay so white heading remains crisp while preserving full campus visibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071120]/88 via-[#071120]/62 to-[#071120]/30"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-blue-300">
              Noida Institute of Engineering &amp; Technology · Knowledge Park II, Greater Noida
            </p>
            <h1
              className="mt-3 font-display font-extrabold tracking-tight text-white"
              style={{ fontSize: 'clamp(2.35rem, 4.4vw, 3.85rem)', lineHeight: 1.06 }}
            >
              CAMPUS EMERGENCY
            </h1>
            <p className="mt-2 font-display text-lg font-bold tracking-wide text-blue-200 sm:text-xl">
              YOUR SAFETY, OUR PRIORITY.
            </p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-100">
              Making NIET Greater Noida a safer and smarter campus through connected emergency assistance and intelligent safety technology.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => {
                  document.getElementById('campus-sos-system')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3.5 text-sm font-bold tracking-wide text-white shadow-lg shadow-red-900/30 transition-colors hover:bg-red-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Siren className="h-4 w-4" />
                EMERGENCY SOS
              </button>
              <button
                type="button"
                onClick={() => goPublic('map')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/95 px-6 py-3.5 text-sm font-bold tracking-wide text-[#0B192C] transition-colors hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MapPin className="h-4 w-4 text-blue-700" />
                EXPLORE CAMPUS
              </button>
              <button
                type="button"
                onClick={() => goPublic('report-emergency')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-[#0B192C]/75 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-[#0B192C]/95 whitespace-nowrap shrink-0"
              >
                <FileWarning className="h-4 w-4 text-amber-300" />
                Report an Emergency
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column Campus Readiness Row below Hero */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1324]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Campus Zones</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B192C] dark:text-white">
                {stats ? stats.totalBuildings : '8'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Sample &amp; verified blocks</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active SOS Queue</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
                {stats ? stats.activeSosCount : '0'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live responder feed</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cases Resolved</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B192C] dark:text-white">
                {stats ? stats.resolvedCasesCount : '0'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Audited closures</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">QR Checkpoints</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {overview ? overview.qr_locations.length : '7'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Instant location scan</p>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE CAMPUS EMERGENCY SOS SYSTEM */}
      <div id="campus-sos-system">
        <CampusSosSystem />
      </div>

      {/* ONE-TAP INSTANT EMERGENCY CALLING DIRECTORY */}
      <OneTapEmergencyDirectory />

      {/* CORE CAMPUS MODULES */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Integrated Campus Safety Architecture
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B192C] dark:text-white">
            Coordinated emergency modules built for NIET Greater Noida.
          </h2>
        </div>

        {/* Smart Campus Map */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-12 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                01. Smart Campus Map
              </p>
              <h3 className="mt-2 font-display text-xl font-bold text-[#0B192C] dark:text-white">
                Interactive NIET Blocks, Indoor Floors &amp; Emergency Exits
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Filter Academic Wings, Business School, Computer Labs, Library, Hostels, Medical Bay, Security Office, Drinking Water, Fire Equipment, and Assembly Points. Supports custom admin floor-plan uploads.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                {(overview?.buildings ?? []).slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <p className="font-mono font-semibold text-[#0B192C] dark:text-white">{b.code}</p>
                    <p className="mt-0.5 truncate text-slate-600 dark:text-slate-400">{b.category}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Sample layouts shown until verified by Campus Admin
              </span>
              <button
                type="button"
                onClick={() => goPublic('map')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142B4A] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Launch Interactive Map <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 02. Medical Assistance + 03. Hostel & Visitor Management */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <img
                  src="/assets/niet/niet-college-1.webp"
                  alt="NIET Greater Noida main entrance gate and campus facade"
                  loading="lazy"
                  className="h-48 w-full object-cover sm:h-full"
                />
              </div>
              <div className="flex flex-col justify-between p-6 sm:col-span-7">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    02. Medical Assistance
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[#0B192C] dark:text-white">
                    First-Aid Bay &amp; Ambulance Support
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Request on-campus medical response, review step-by-step first-aid protocols, and view nearby Greater Noida hospitals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goProtected('medical')}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  Open Medical Assistance <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <img
                  src="/assets/niet/entry-gate.webp"
                  alt="NIET Greater Noida campus entry road and academic building"
                  loading="lazy"
                  className="h-48 w-full object-cover sm:h-full"
                />
              </div>
              <div className="flex flex-col justify-between p-6 sm:col-span-7">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    03. Hostel &amp; Visitors
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[#0B192C] dark:text-white">
                    Campus Entry &amp; Hostel Pass Registry
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Manage hostel visitor passes, check-in records, and 24/7 warden emergency support across NIET Greater Noida.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goProtected('hostel')}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  Open Hostel &amp; Visitors <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Authentic NIET Greater Noida Campus & Infrastructure Gallery */}
        <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                NIET Greater Noida · Knowledge Park II Campus
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0B192C] dark:text-white">
                Campus Buildings, Classrooms, Library &amp; Laboratories
              </h3>
            </div>
            <button
              type="button"
              onClick={() => goPublic('about')}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              View Full Campus Overview
            </button>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                src: '/assets/niet/classroom.webp',
                title: 'Academic Lecture Halls',
                caption: 'NIET Greater Noida Classroom',
              },
              {
                src: '/assets/niet/library.webp',
                title: 'Central Library',
                caption: 'NIET Study & Reference Wing',
              },
              {
                src: '/assets/niet/lab.webp',
                title: 'Engineering & Innovation Labs',
                caption: 'NIET Technical Laboratory',
              },
              {
                src: '/assets/niet/campus-facilities.webp',
                title: 'Residential Hostels',
                caption: 'NIET Student Hostel Facilities',
              },
            ].map((photo) => (
              <div
                key={photo.src}
                className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
              >
                <img
                  src={photo.src}
                  alt={photo.caption}
                  loading="lazy"
                  className="h-40 w-full object-cover"
                />
                <div className="p-3">
                  <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
                    {photo.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{photo.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 04. Lost & Found, 05. QR Checkpoints, 06. Women Safety, 07. Anti-Ragging, 08. AI Safety Assistant */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <PackageSearch className="h-5 w-5 text-[#0B192C] dark:text-blue-400" />
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                04. Lost and Found
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                Verified Item Recovery
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Report missing ID cards, laptops, or belongings and verify ownership claims across campus.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goProtected('lost-found')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"
            >
              Browse Lost &amp; Found <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <QrCode className="h-5 w-5 text-[#0B192C] dark:text-blue-400" />
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                05. QR Checkpoints
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                Instant Zone Verification
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Scan NIET building QR markers to inspect verified campus zones, trigger SOS, and view nearest exits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goPublic('qr')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"
            >
              Open QR Scanner <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                06. Women Safety
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                Confidential ICC &amp; Women Cell
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                File confidential safety or harassment reports directly to the Women Grievance Cell &amp; Campus Security.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goProtected('women-safety')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 dark:text-rose-400"
            >
              Open Women Safety <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
              <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
                07. Anti-Ragging Portal
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                Zero-Tolerance Ragging Reporting
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Submit anonymous or identified reports directly to the NIET Anti-Ragging Squad and Proctorial Board.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goProtected('anti-ragging')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400"
            >
              Open Anti-Ragging <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <Bot className="h-5 w-5 text-[#0B192C] dark:text-blue-400" />
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                08. AI Safety Assistant
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                24/7 Campus Safety Guidance
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Ask Gemini-grounded questions on campus navigation, medical room access, and emergency procedures.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goPublic('ai')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"
            >
              Ask Safety Assistant <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <div>
              <FileWarning className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                Instant Incident Intake
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-[#0B192C] dark:text-white">
                Report Emergency &amp; Track PIN
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Submit structured incident details with photo evidence and receive an encrypted tracking code and PIN.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goPublic('report-emergency')}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"
            >
              Report Emergency <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 9. CAMPUS ANNOUNCEMENTS + 10. SAFETY STATISTICS */}
      <section className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#0B1324]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                09. Campus Announcements
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
                Official Safety Advisories &amp; Notices
              </h2>
              <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
                {announcements.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">No announcements published yet.</p>
                ) : (
                  announcements.slice(0, 4).map((ann) => (
                    <div key={ann.id} className="p-5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {ann.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ann.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(ann.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#0B192C] dark:text-white">
                        {ann.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {ann.body}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                10. Live Safety Statistics
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
                Transparent Operational Metrics
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Computed directly from live server records—never hardcoded placeholder figures.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Incidents Logged</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B192C] dark:text-white">
                    {stats ? stats.totalIncidentsCount : 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Pending Review</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {stats ? stats.pendingIncidentsCount : 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Avg SOS Resolution</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B192C] dark:text-white">
                    {stats?.averageResponseMinutes != null ? `${stats.averageResponseMinutes}m` : 'N/A'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Verified QR Zones</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {stats ? stats.verifiedQrZones : 0}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => goPublic('qr')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                >
                  <QrCode className="h-4 w-4 text-blue-600" />
                  QR Safety Scanner
                </button>
                <button
                  type="button"
                  onClick={() => goPublic('contacts')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                >
                  <PhoneCall className="h-4 w-4 text-red-600" />
                  Emergency Helplines
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            11. How It Works
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B192C] dark:text-white">
            From alert trigger to verified campus resolution.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-4">
          {[
            {
              step: '01. Trigger or Scan',
              desc: 'Activate Emergency SOS, scan a campus QR marker, or open an incident form from any device.',
            },
            {
              step: '02. Location & Category',
              desc: 'Confirm building, floor, and emergency type so responders know exact access routes.',
            },
            {
              step: '03. Verified Dispatch',
              desc: 'Real-time alerts notify Security Control, Medical Bay, or Hostel Wardens with delivery proof.',
            },
            {
              step: '04. Track & Close',
              desc: 'Follow live responder acknowledgement, timeline notes, and final resolution audit.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                {item.step}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 12. FREQUENTLY ASKED QUESTIONS */}
      <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#0B1324]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            12. Frequently Asked Questions
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0B192C] dark:text-white">
            Campus Safety Governance &amp; Privacy
          </h2>

          <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="bg-white dark:bg-[#0F172A]">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-semibold text-[#0B192C] hover:bg-slate-50 dark:text-white dark:hover:bg-slate-900/50"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. PROFESSIONAL FOOTER */}
      <footer className="border-t border-slate-200 bg-[#0B192C] text-slate-300 dark:border-slate-800 dark:bg-[#050A14]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div>
              <p className="font-display text-lg font-bold text-white">Campus Emergency</p>
              <p className="mt-2 text-sm text-slate-400">
                Your Safety, Our Priority. Smart campus safety, security, and emergency response platform for NIET Greater Noida.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setQuickCallOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  QUICK EMERGENCY CALL
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {darkMode ? 'Light Mode' : 'Dark Mode'}
                </button>
              </div>
            </div>

            <div>
              <p className="font-display text-sm font-semibold text-white">Campus Modules</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <button type="button" onClick={() => goProtected('sos')} className="hover:text-white">
                    Emergency SOS
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goPublic('report-emergency')}
                    className="hover:text-white"
                  >
                    Report Emergency
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goPublic('map')} className="hover:text-white">
                    Smart Campus Map
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goProtected('hostel')} className="hover:text-white">
                    Hostel &amp; Visitors
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goPublic('contacts')} className="hover:text-white">
                    Emergency Helplines
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-display text-sm font-semibold text-white">Campus Services</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <button type="button" onClick={() => goProtected('medical')} className="hover:text-white">
                    Medical Assistance
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goProtected('women-safety')} className="hover:text-white">
                    Women Safety &amp; ICC
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goProtected('anti-ragging')} className="hover:text-white">
                    Anti-Ragging Cell
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goProtected('lost-found')} className="hover:text-white">
                    Lost &amp; Found
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goPublic('qr')} className="hover:text-white">
                    QR Safety Checkpoints
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => goPublic('ai')} className="hover:text-white">
                    AI Safety Assistant
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-display text-sm font-semibold text-white">Institution</p>
              <p className="mt-3 text-sm text-slate-400">
                Noida Institute of Engineering and Technology (NIET), Plot 19, Knowledge Park II, Greater Noida, UP 201306
              </p>
              <p className="mt-3 text-xs text-slate-400">
                National Emergency:{' '}
                <a href="tel:112" className="font-mono font-bold text-red-400 hover:underline">
                  112
                </a>
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} Campus Emergency — NIET Greater Noida. Designed for Campus Safety Operations.</p>
            <button
              type="button"
              onClick={() => goPublic('about')}
              className="hover:text-white"
            >
              About &amp; Architecture
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
