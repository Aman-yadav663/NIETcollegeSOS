import {
  AlertTriangle,
  Flame,
  HeartPulse,
  ShieldAlert,
  Siren,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import {
  startEmergencySiren,
  stopEmergencySiren,
  testEmergencySiren,
} from '../lib/campusSosAudio';
import type { CampusSosBroadcast, CampusSosType } from '../types';

const EMERGENCY_TYPES: {
  type: CampusSosType;
  label: string;
  emoji: string;
  guidance: string;
  colorClass: string;
  icon: typeof Flame;
}[] = [
  {
    type: 'Fire Emergency',
    label: 'FIRE EMERGENCY',
    emoji: '🔥',
    guidance:
      'Pull nearest fire alarm, do not use elevators, stay low under smoke, and proceed to Emergency Assembly Point A.',
    colorClass: 'border-orange-500 bg-orange-600 hover:bg-orange-700 text-white',
    icon: Flame,
  },
  {
    type: 'Earthquake Alert',
    label: 'EARTHQUAKE ALERT',
    emoji: '🌍',
    guidance:
      'DROP, COVER under sturdy furniture, and HOLD ON. Move to open campus lawns only after shaking stops.',
    colorClass: 'border-amber-500 bg-amber-600 hover:bg-amber-700 text-white',
    icon: AlertTriangle,
  },
  {
    type: 'Medical Emergency',
    label: 'MEDICAL EMERGENCY',
    emoji: '🏥',
    guidance:
      'Do not crowd the patient. Alert NIET Medical Room or dial 108 / 112 immediately for ambulance dispatch.',
    colorClass: 'border-emerald-500 bg-emerald-600 hover:bg-emerald-700 text-white',
    icon: HeartPulse,
  },
  {
    type: 'Security Emergency',
    label: 'SECURITY EMERGENCY',
    emoji: '🚨',
    guidance:
      'Move to a secure staffed room, lock entry doors if needed, and contact NIET Main Security or 112.',
    colorClass: 'border-red-500 bg-red-600 hover:bg-red-700 text-white',
    icon: ShieldAlert,
  },
];

export function CampusSosSystem() {
  const { user, overview } = useApp();
  const [selectedType, setSelectedType] = useState<CampusSosType | null>(null);
  const [alarmActive, setAlarmActive] = useState(false);
  const [testingSiren, setTestingSiren] = useState(false);
  const [activatedAt, setActivatedAt] = useState<string | null>(null);
  const [broadcasts, setBroadcasts] = useState<CampusSosBroadcast[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: CampusSosBroadcast[] }>('/api/campus-sos/status')
      .then((res) => setBroadcasts(res.items))
      .catch(() => {});

    return () => {
      stopEmergencySiren();
    };
  }, []);

  const activateEmergency = async (type: CampusSosType) => {
    setSelectedType(type);
    setAlarmActive(true);
    setTestingSiren(false);
    setActivatedAt(new Date().toLocaleTimeString());
    setStatusMsg(null);
    await startEmergencySiren();

    if (user?.role === 'admin') {
      try {
        const res = await apiFetch<{ item: CampusSosBroadcast }>('/api/campus-sos/broadcast', {
          method: 'POST',
          body: JSON.stringify({
            emergencyType: type,
            buildingId: overview?.buildings[0]?.id || 'campus-wide',
            reportedLocation: 'NIET Greater Noida Campus',
            note: 'Triggered from Campus SOS Emergency Panel',
            confirmed: true,
          }),
        });
        setBroadcasts((prev) => [res.item, ...prev]);
        setStatusMsg(`Official broadcast ${res.item.alertCode} sent to campus channels.`);
      } catch {
        // Siren still active locally
      }
    }
  };

  const handleStopSiren = () => {
    stopEmergencySiren();
    setAlarmActive(false);
    setTestingSiren(false);
    setActivatedAt(null);
  };

  const handleTestSiren = async () => {
    setTestingSiren(true);
    await testEmergencySiren(2500);
    window.setTimeout(() => {
      setTestingSiren(false);
    }, 2600);
  };

  const activeInfo = EMERGENCY_TYPES.find((t) => t.type === selectedType) || EMERGENCY_TYPES[0];

  return (
    <section id="campus-sos-system" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
      {/* Flashing Red Emergency Screen Overlay when Activated */}
      {alarmActive && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-red-700/95 p-6 text-center text-white backdrop-blur-md"
          role="alertdialog"
          aria-modal="true"
          aria-label="Emergency Alert Activated"
        >
          <div className="animate-pulse rounded-full bg-white/20 p-6">
            <Siren className="h-16 w-16 text-white" />
          </div>
          <p className="mt-5 font-mono text-sm font-bold uppercase tracking-widest text-red-100">
            NIET GREATER NOIDA · SIREN ACTIVE
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
            EMERGENCY ALERT ACTIVATED
          </h2>
          <p className="mt-3 text-xl font-bold text-yellow-200">
            {activeInfo.emoji} {activeInfo.label}
          </p>
          {activatedAt && (
            <p className="mt-1 font-mono text-xs text-red-100">
              Activated at {activatedAt}
            </p>
          )}
          <p className="mt-4 max-w-xl rounded-xl border border-white/25 bg-black/25 p-4 text-sm leading-relaxed text-white">
            {activeInfo.guidance}
          </p>
          {statusMsg && (
            <p className="mt-3 text-xs font-semibold text-emerald-200">{statusMsg}</p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleStopSiren}
              className="inline-flex items-center gap-2.5 rounded-xl bg-white px-8 py-4 font-display text-lg font-extrabold text-red-700 shadow-2xl hover:bg-red-50"
            >
              <VolumeX className="h-6 w-6" />
              STOP SIREN
            </button>
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white bg-red-900 px-6 py-4 font-display text-base font-extrabold text-white hover:bg-red-950"
            >
              CALL 112 NOW
            </a>
          </div>
        </div>
      )}

      {/* Main Campus Emergency SOS Panel */}
      <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8 dark:border-red-900/40 dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
              <Siren className="h-4 w-4" />
              NIET Greater Noida · Your Safety, Our Priority
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-[#0B192C] sm:text-3xl dark:text-white">
              Campus Emergency SOS &amp; Siren System
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Press the main SOS button or select an emergency category below to trigger the emergency siren and alert screen immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => activateEmergency(selectedType || 'Security Emergency')}
              className="relative inline-flex items-center gap-3 rounded-2xl bg-red-600 px-8 py-5 font-display text-xl font-extrabold tracking-wider text-white shadow-xl shadow-red-600/30 transition-transform hover:scale-105 hover:bg-red-700"
            >
              <span className="relative flex h-3.5 w-3.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-white" />
              </span>
              <Siren className="h-6 w-6" />
              SOS EMERGENCY
            </button>

            <button
              type="button"
              onClick={testingSiren ? handleStopSiren : handleTestSiren}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-xs font-bold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {testingSiren ? (
                <>
                  <VolumeX className="h-4 w-4 text-red-600" />
                  STOP TEST SIREN
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-blue-600" />
                  TEST SIREN
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4 Emergency Type Buttons */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EMERGENCY_TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => activateEmergency(item.type)}
                className={`flex flex-col items-start justify-between rounded-xl border p-5 text-left shadow-sm transition-transform hover:-translate-y-0.5 ${item.colorClass}`}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon className="h-6 w-6" />
                  <span className="text-xl" aria-hidden="true">
                    {item.emoji}
                  </span>
                </div>
                <div className="mt-4">
                  <p className="font-display text-base font-extrabold tracking-wide">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs opacity-90">
                    Tap to activate alert &amp; siren
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {broadcasts.length > 0 && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Official Campus Broadcasts
            </p>
            <div className="mt-2 space-y-2">
              {broadcasts.slice(0, 3).map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[#0B192C] dark:text-white">
                    {b.alertCode} · {b.emergencyType} ({b.reportedLocation})
                  </span>
                  <span className="font-mono text-slate-500">{b.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
