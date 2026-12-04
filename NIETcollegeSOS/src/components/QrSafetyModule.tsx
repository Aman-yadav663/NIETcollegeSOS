import {
  AlertCircle,
  AlertTriangle,
  Building2,
  HeartPulse,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { Building, CampusLocation, EmergencyContact, QrLocation } from '../types';

interface QrResolution {
  qr: QrLocation;
  building?: Building;
  location?: CampusLocation;
  contacts: EmergencyContact[];
}

export function QrSafetyModule() {
  const { overview, activeQrCode, setActiveQrCode, setPrefilledBuildingId, setRoute, user } =
    useApp();
  const qrRegistry = overview?.qr_locations ?? [];

  const [codeInput, setCodeInput] = useState(activeQrCode || qrRegistry[0]?.code || 'NIET-QR-SEC-01');
  const [resolved, setResolved] = useState<QrResolution | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolveCode = async (codeToLookup: string) => {
    const clean = codeToLookup.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const [resData, imgData] = await Promise.all([
        apiFetch<QrResolution>(`/api/qr/resolve/${encodeURIComponent(clean)}`),
        apiFetch<{ dataUrl: string }>(`/api/qr/${encodeURIComponent(clean)}/image`),
      ]);
      setResolved(resData);
      setQrImageUrl(imgData.dataUrl);
      setActiveQrCode(clean);
    } catch (err) {
      setResolved(null);
      setQrImageUrl('');
      setError(err instanceof Error ? err.message : 'QR location not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeQrCode) {
      setCodeInput(activeQrCode);
      resolveCode(activeQrCode);
    } else if (qrRegistry.length > 0 && !resolved) {
      resolveCode(qrRegistry[0].code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQrCode]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    resolveCode(codeInput);
  };

  const triggerAtLocation = (target: 'sos' | 'incidents' | 'medical' | 'hostel' | 'map') => {
    if (resolved?.qr.buildingId) {
      setPrefilledBuildingId(resolved.qr.buildingId);
    }
    if (target === 'map') {
      setRoute('map');
    } else {
      setRoute(user ? target : 'auth');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scanner / Lookup */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-blue-600" />
            <h2 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
              QR Code Safety Checkpoint Lookup
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            Enter a scanned campus QR identifier or select a registered checkpoint below to verify building, floor, and immediate response options.
          </p>

          <form onSubmit={handleSearch} className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="NIET-QR-SEC-01"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white dark:bg-blue-600"
            >
              {loading ? 'Verifying...' : 'Verify QR'}
            </button>
          </form>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Registered Campus QR Identifiers ({qrRegistry.length})
            </p>
            <div className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
              {qrRegistry.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCodeInput(q.code);
                    resolveCode(q.code);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-xs transition-colors ${
                    resolved?.qr.code === q.code
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/60'
                  }`}
                >
                  <div>
                    <p className="font-mono font-bold text-[#0B192C] dark:text-white">{q.code}</p>
                    <p className="text-slate-600 dark:text-slate-400">{q.label}</p>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {q.isVerified ? 'Verified' : 'Sample'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Resolved Checkpoint View */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]">
          {!resolved ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Select or enter a campus QR code to inspect location details.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {resolved.qr.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {resolved.qr.isVerified
                        ? 'Admin Verified Location'
                        : 'Sample Checkpoint (Pending Verification)'}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
                    {resolved.qr.label}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {resolved.qr.buildingName} · {resolved.qr.floorLabel}
                  </p>
                </div>

                {qrImageUrl && (
                  <div className="rounded-lg border border-slate-200 bg-white p-2 text-center dark:border-slate-700">
                    <img
                      src={qrImageUrl}
                      alt={`QR code for ${resolved.qr.code}`}
                      className="h-28 w-28"
                    />
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      Scans: {resolved.qr.scanCount}
                    </p>
                  </div>
                )}
              </div>

              {resolved.location && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {resolved.location.description}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <button
                  type="button"
                  onClick={() => triggerAtLocation('sos')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"
                >
                  <Siren className="h-4 w-4" />
                  Trigger SOS at This Location
                </button>
                <button
                  type="button"
                  onClick={() => triggerAtLocation('incidents')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Report Incident Here
                </button>
                <button
                  type="button"
                  onClick={() => triggerAtLocation('medical')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <HeartPulse className="h-4 w-4" />
                  Request Medical Help
                </button>
                <button
                  type="button"
                  onClick={() => triggerAtLocation('hostel')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Building2 className="h-4 w-4 text-blue-600" />
                  Hostel &amp; Visitors
                </button>
                <button
                  type="button"
                  onClick={() => triggerAtLocation('map')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <MapPin className="h-4 w-4 text-blue-600" />
                  Open on Campus Map
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
