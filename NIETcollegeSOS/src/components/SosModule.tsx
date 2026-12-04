import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { EmergencyCategory, EmergencyStatus } from '../types';

const SOS_CATEGORIES: EmergencyCategory[] = [
  'Medical Emergency',
  'Personal Safety',
  'Accident',
  'Fire Emergency',
  'Security Assistance',
  'Other Emergency',
];

export function SosModule() {
  const {
    user,
    overview,
    sosList,
    prefilledBuildingId,
    refreshWorkspaceData,
    refreshOverview,
  } = useApp();

  const buildings = overview?.buildings ?? [];
  const [category, setCategory] = useState<EmergencyCategory>('Medical Emergency');
  const [buildingId, setBuildingId] = useState(prefilledBuildingId || buildings[0]?.id || '');
  const [floorLabel, setFloorLabel] = useState('Ground Floor');
  const [locationNote, setLocationNote] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy?: number } | undefined>(
    undefined
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isResponder = Boolean(
    user && ['security', 'medical', 'warden', 'admin'].includes(user.role)
  );

  const captureCoords = () => {
    setGpsStatus(null);
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsStatus(`GPS attached (±${Math.round(pos.coords.accuracy)}m)`);
      },
      () => {
        setGpsStatus('Location access denied; building selection will be used.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleTriggerSos = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ item: { emergencyCode: string; deliveryReceipt: { detail: string } } }>(
        '/api/sos',
        {
          method: 'POST',
          body: JSON.stringify({
            category,
            buildingId,
            floorLabel,
            locationNote,
            coordinates: coords,
          }),
        }
      );
      setLocationNote('');
      setSuccessMsg(`${res.item.emergencyCode}: ${res.item.deliveryReceipt.detail}`);
      await Promise.all([refreshWorkspaceData(), refreshOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to trigger SOS alert.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateSos = async (
    id: string,
    payload: { action?: 'accept' | 'cancel'; status?: EmergencyStatus; escalated?: boolean }
  ) => {
    setError(null);
    try {
      await apiFetch(`/api/sos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await Promise.all([refreshWorkspaceData(), refreshOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update SOS status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Trigger Form */}
        <form
          onSubmit={handleTriggerSos}
          className="space-y-4 rounded-xl border border-red-200 bg-white p-6 lg:col-span-5 dark:border-red-900/50 dark:bg-[#0F172A]"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                Real-Time Campus Dispatch
              </p>
              <h2 className="mt-0.5 font-display text-xl font-bold text-[#0B192C] dark:text-white">
                Trigger Emergency SOS
              </h2>
            </div>
            <a
              href="tel:112"
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Call 112
            </a>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold">Emergency Type</label>
            <div className="grid grid-cols-2 gap-2">
              {SOS_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold ${
                    category === cat
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Campus Building</label>
            <select
              required
              value={buildingId}
              onChange={(e) => setBuildingId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Floor / Wing</label>
              <input
                type="text"
                value={floorLabel}
                onChange={(e) => setFloorLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={captureCoords}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <Crosshair className="h-3.5 w-3.5 text-blue-600" />
                Attach Device GPS
              </button>
            </div>
          </div>
          {gpsStatus && <p className="text-[11px] text-slate-500">{gpsStatus}</p>}

          <div>
            <label className="mb-1 block text-xs font-semibold">Location Note (optional)</label>
            <textarea
              rows={2}
              value={locationNote}
              onChange={(e) => setLocationNote(e.target.value)}
              placeholder="Room number, landmark, or urgency details..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-3 text-sm font-extrabold text-white hover:bg-red-700 disabled:opacity-50"
          >
            <ShieldAlert className="h-4 w-4" />
            {submitting ? 'Dispatching SOS...' : 'SEND LIVE SOS ALERT'}
          </button>
        </form>

        {/* Live SOS Queue */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
            {isResponder ? 'Active Campus SOS Queue' : 'My SOS History & Delivery Receipts'} (
            {sosList.length})
          </h3>

          {sosList.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No SOS alerts recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {sosList.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-red-600">{s.emergencyCode}</span>
                      <span>·</span>
                      <span className="font-bold text-[#0B192C] dark:text-white">
                        {s.category}
                      </span>
                      {s.escalated && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          ESCALATED
                        </span>
                      )}
                    </div>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {s.status}
                    </span>
                  </div>

                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {s.buildingName} ({s.floorLabel}) · By {s.userName} ({s.userPhone})
                  </p>
                  {s.locationNote && (
                    <p className="mt-1 text-slate-500">Note: {s.locationNote}</p>
                  )}
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Receipt: {s.deliveryReceipt.detail}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {isResponder && s.status !== 'Resolved' && s.status !== 'Cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateSos(s.id, { action: 'accept' })}
                          className="rounded bg-[#0B192C] px-2.5 py-1 font-semibold text-white dark:bg-blue-600"
                        >
                          Acknowledge
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSos(s.id, { status: 'Responding' })}
                          className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Responding
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSos(s.id, { status: 'Resolved' })}
                          className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Mark Resolved
                        </button>
                      </>
                    )}
                    {!['Resolved', 'Cancelled'].includes(s.status) && (
                      <button
                        type="button"
                        onClick={() => updateSos(s.id, { action: 'cancel' })}
                        className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel Alert
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
