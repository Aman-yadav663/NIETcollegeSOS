import {
  BellRing,
  CheckCircle2,
  Radio,
  ShieldAlert,
  Siren,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type {
  CampusSosBroadcast,
  EmergencyStatus,
  RegisteredSecurityDevice,
} from '../types';

export function SecurityControlRoom() {
  const { user, sosList, emergencyReports, refreshWorkspaceData } = useApp();
  const [broadcasts, setBroadcasts] = useState<CampusSosBroadcast[]>([]);
  const [devices, setDevices] = useState<RegisteredSecurityDevice[]>([]);
  const [liveClients, setLiveClients] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const loadControlData = async () => {
    try {
      const [statusRes, devRes] = await Promise.all([
        apiFetch<{
          items: CampusSosBroadcast[];
          liveConnectedClients: number;
        }>('/api/campus-sos/status'),
        apiFetch<{ items: RegisteredSecurityDevice[] }>('/api/campus-sos/devices'),
      ]);
      setBroadcasts(statusRes.items);
      setLiveClients(statusRes.liveConnectedClients);
      setDevices(devRes.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user && ['security', 'medical', 'warden', 'admin'].includes(user.role)) {
      loadControlData();
    }
  }, [user]);

  if (!user || !['security', 'medical', 'warden', 'admin'].includes(user.role)) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
        <p className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
          Security Control Room Access Restricted
        </p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Only Security, Medical, Warden, and Administrator roles can operate the dispatch control room.
        </p>
      </div>
    );
  }

  const registerDevice = async () => {
    let permissionState: 'granted' | 'default' | 'denied' = 'default';
    if ('Notification' in window) {
      const perm = await Notification.requestPermission().catch(() => 'default' as const);
      permissionState = perm as 'granted' | 'default' | 'denied';
    }
    try {
      const res = await apiFetch<{ items: RegisteredSecurityDevice[] }>('/api/campus-sos/devices', {
        method: 'POST',
        body: JSON.stringify({
          deviceLabel: `${user.name} (${navigator.platform || 'Browser'})`,
          permissionState,
        }),
      });
      setDevices(res.items);
      setMsg('Control room browser alert channel registered.');
    } catch {
      // ignore
    }
  };

  const handleBroadcastAction = async (id: string, action: 'acknowledge' | 'resolve') => {
    try {
      await apiFetch(`/api/campus-sos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await loadControlData();
    } catch {
      // ignore
    }
  };

  const handleSosStatus = async (id: string, status: EmergencyStatus) => {
    try {
      await apiFetch(`/api/sos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshWorkspaceData();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
            <Radio className="h-4 w-4" />
            NIET Greater Noida · Live Dispatch Console
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Security Control Room
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Live Connected Terminals: <span className="font-mono font-bold">{liveClients}</span> · Registered Devices:{' '}
            <span className="font-mono font-bold">{devices.length}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={registerDevice}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
        >
          <BellRing className="h-4 w-4" />
          Enable Browser Alert Receiver
        </button>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Live SOS Alerts */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#0B192C] dark:text-white">
            <ShieldAlert className="h-4 w-4 text-red-600" />
            Active SOS Requests ({sosList.length})
          </h3>
          {sosList.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No SOS alerts in queue.</p>
          ) : (
            <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto">
              {sosList.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-red-600">
                      {s.emergencyCode} · {s.category}
                    </span>
                    <span className="font-semibold text-blue-600">{s.status}</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {s.buildingName} ({s.floorLabel}) · {s.userName} ({s.userPhone})
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {s.status !== 'Resolved' && s.status !== 'Cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSosStatus(s.id, 'Acknowledged')}
                          className="rounded bg-[#0B192C] px-2.5 py-1 font-semibold text-white dark:bg-blue-600"
                        >
                          Acknowledge
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSosStatus(s.id, 'Responding')}
                          className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Dispatch Team
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSosStatus(s.id, 'Resolved')}
                          className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Resolve
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Campus Broadcasts & Reports */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#0B192C] dark:text-white">
            <Siren className="h-4 w-4 text-red-600" />
            Campus Broadcast Alerts ({broadcasts.length}) &amp; Reports ({emergencyReports.length})
          </h3>
          {broadcasts.length === 0 && emergencyReports.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No active campus-wide broadcasts or reports.</p>
          ) : (
            <div className="mt-3 max-h-96 space-y-2.5 overflow-y-auto">
              {broadcasts.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs dark:border-red-900/50 dark:bg-red-950/30"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-red-700 dark:text-red-300">
                      {b.alertCode} · {b.emergencyType}
                    </span>
                    <span className="font-semibold">{b.status}</span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {b.reportedLocation} · {new Date(b.alertTime).toLocaleString()}
                  </p>
                  {b.status !== 'Resolved' && (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleBroadcastAction(b.id, 'acknowledge')}
                        className="rounded bg-[#0B192C] px-2.5 py-1 font-semibold text-white"
                      >
                        Acknowledge
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBroadcastAction(b.id, 'resolve')}
                        className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {emergencyReports.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold">
                      {r.reportCode} · {r.emergencyCategory}
                    </span>
                    <span className="font-semibold text-blue-600">{r.status}</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {r.incidentLocation} · {r.studentName}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
