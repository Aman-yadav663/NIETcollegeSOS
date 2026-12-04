import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  PhoneCall,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { EmergencyCategory } from '../types';

const CATEGORIES: EmergencyCategory[] = [
  'Medical Emergency',
  'Personal Safety',
  'Accident',
  'Fire Emergency',
  'Security Assistance',
  'Other Emergency',
];

interface QuickSosReceipt {
  id: string;
  emergencyCode: string;
  category: EmergencyCategory;
  buildingName: string;
  floorLabel: string;
  status: string;
  deliveryReceipt: {
    notifiedResponders: number;
    deliveryStatus: 'delivered' | 'pending' | 'failed';
    detail: string;
  };
  createdAt: string;
}

export function FloatingSosWidget() {
  const {
    user,
    overview,
    floatingSosOpen,
    setFloatingSosOpen,
    setQuickCallOpen,
    setRoute,
    refreshWorkspaceData,
    refreshOverview,
  } = useApp();

  const buildings = overview?.buildings ?? [];
  const [category, setCategory] = useState<EmergencyCategory>('Security Assistance');
  const [buildingId, setBuildingId] = useState<string>(buildings[0]?.id || 'campus-wide');
  const [floorLabel, setFloorLabel] = useState('Ground Floor');
  const [locationNote, setLocationNote] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy?: number } | undefined>(
    undefined
  );
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<QuickSosReceipt | null>(null);

  const captureGps = () => {
    setGpsNotice(null);
    if (!navigator.geolocation) {
      setGpsNotice('Browser geolocation unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsNotice('GPS location attached.');
      },
      () => {
        setGpsNotice('Location permission denied. Select campus block manually.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const selectedBld = buildings.find((b) => b.id === buildingId);
      const res = await apiFetch<{ item: QuickSosReceipt }>('/api/sos/quick', {
        method: 'POST',
        body: JSON.stringify({
          category,
          buildingId,
          locationText: selectedBld?.name || 'NIET Greater Noida Campus',
          floorLabel,
          locationNote,
          reporterName: user?.name || reporterName,
          contactNumber: user?.phone || contactNumber,
          coordinates: coords,
          consentAccepted,
        }),
      });
      setReceipt(res.item);
      await Promise.all([refreshOverview(), refreshWorkspaceData()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit SOS alert.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setReceipt(null);
    setError(null);
    setLocationNote('');
  };

  return (
    <>
      {/* Persistent Bottom-Right Floating Red SOS Button */}
      <button
        type="button"
        onClick={() => setFloatingSosOpen(true)}
        aria-label="Open Quick Emergency SOS Panel"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3.5 font-display text-sm font-extrabold tracking-wide text-white shadow-xl shadow-red-600/35 ring-4 ring-red-600/20 transition-transform hover:scale-105 hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
        </span>
        <Siren className="h-4 w-4" />
        <span>SOS</span>
      </button>

      {/* Quick SOS Modal */}
      {floatingSosOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Campus Emergency SOS Quick Panel"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                  <ShieldAlert className="h-4 w-4" />
                  NIET Greater Noida · Instant SOS Dispatch
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0B192C] dark:text-white">
                  Emergency SOS Quick Panel
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFloatingSosOpen(false)}
                aria-label="Close SOS Quick Panel"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Direct Emergency Dialing Bar */}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href="tel:112"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-red-700"
              >
                <PhoneCall className="h-4 w-4" />
                CALL 112 NOW
              </a>
              <button
                type="button"
                onClick={() => {
                  setFloatingSosOpen(false);
                  setQuickCallOpen(true);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-700 dark:bg-blue-600"
              >
                <PhoneCall className="h-4 w-4" />
                QUICK CALL DRAWER
              </button>
            </div>

            {receipt ? (
              <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-mono text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      {receipt.emergencyCode} · {receipt.category}
                    </p>
                    <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300">
                      Location: {receipt.buildingName} ({receipt.floorLabel})
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                      {receipt.deliveryReceipt.detail}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-emerald-400 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 dark:bg-slate-900 dark:text-emerald-200"
                  >
                    Submit Another SOS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFloatingSosOpen(false);
                      setRoute(user ? 'sos' : 'report-emergency');
                    }}
                    className="rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white dark:bg-blue-600"
                  >
                    {user ? 'Open SOS Queue' : 'Open Emergency Report'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Emergency Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                          category === cat
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Campus Block / Building
                    </label>
                    <select
                      value={buildingId}
                      onChange={(e) => setBuildingId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      {buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.code} — {b.name}
                        </option>
                      ))}
                      <option value="campus-wide">NIET Campus Grounds</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Floor / Area
                    </label>
                    <input
                      type="text"
                      value={floorLabel}
                      onChange={(e) => setFloorLabel(e.target.value)}
                      placeholder="e.g. Ground Floor, Lab 2"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>

                {!user && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Your Name (optional)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="Callback Phone (optional)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Exact Spot / Details (optional)
                    </label>
                    <button
                      type="button"
                      onClick={captureGps}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <Crosshair className="h-3 w-3" />
                      Attach GPS
                    </button>
                  </div>
                  <input
                    type="text"
                    value={locationNote}
                    onChange={(e) => setLocationNote(e.target.value)}
                    placeholder="Nearest room, staircase, or landmark..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  {gpsNotice && <p className="mt-1 text-[11px] text-slate-500">{gpsNotice}</p>}
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm this SOS alert is genuine and consent to share location details with NIET Campus Responders.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || !consentAccepted}
                  className="w-full rounded-lg bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {submitting ? 'Dispatching SOS Alert...' : 'SEND SOS TO CAMPUS CONTROL'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
