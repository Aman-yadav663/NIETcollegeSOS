import {
  AlertCircle,
  Ambulance,
  Building2,
  CheckCircle2,
  HeartPulse,
  PackageSearch,
  PhoneCall,
  Search,
  Siren,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile } from '../lib/api';
import type { LostFoundItem, MedicalRequest, VisitorRecord } from '../types';

const FIRST_AID_GUIDES = [
  {
    title: 'Fainting / Heat Exhaustion',
    steps: 'Move person to shade, loosen tight clothing, elevate legs slightly, offer sips of water only if fully conscious, and request Medical Bay support.',
  },
  {
    title: 'Minor Burns / Lab Chemical Splash',
    steps: 'Flush continuously with cool clean running water for 15–20 minutes. Do not apply ice or ointments. Alert Lab In-charge and Medical Team.',
  },
  {
    title: 'Bleeding / Fracture / Fall Injury',
    steps: 'Apply firm sterile pressure over bleeding wounds. Do not move suspected spinal/fracture injuries; call Campus Ambulance / 108 immediately.',
  },
  {
    title: 'Choking / Breathing Distress',
    steps: 'Check airway, perform abdominal thrusts if trained, loosen collar, and dispatch Urgent Medical / Ambulance immediately.',
  },
];

const GREATER_NOIDA_HOSPITALS = [
  {
    name: 'Sharda Hospital (Knowledge Park III)',
    distance: 'Approx. 2.5 km from Knowledge Park II',
    note: '24/7 Trauma & Multi-Specialty Emergency',
  },
  {
    name: 'Kailash Hospital Greater Noida (Knowledge Park I)',
    distance: 'Approx. 3.2 km from Knowledge Park II',
    note: '24/7 Emergency & Cardiac Care',
  },
  {
    name: 'Yatharth Super Speciality Hospital (Omega I)',
    distance: 'Approx. 4.8 km from Knowledge Park II',
    note: '24/7 ICU & Ambulance Support',
  },
];

export function MedicalModule() {
  const { overview, medicalList, refreshWorkspaceData, user } = useApp();
  const buildings = overview?.buildings ?? [];
  const medicalContacts = (overview?.contacts ?? []).filter(
    (c) => c.unit === 'Medical Team' || c.unit === 'External Emergency'
  );

  const [urgency, setUrgency] = useState<'Routine First-Aid' | 'Urgent Medical' | 'Ambulance Needed'>(
    'Urgent Medical'
  );
  const [buildingId, setBuildingId] = useState(buildings[0]?.id || '');
  const [floorLabel, setFloorLabel] = useState('Ground Floor');
  const [symptoms, setSymptoms] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submitMedical = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ item: MedicalRequest }>('/api/medical', {
        method: 'POST',
        body: JSON.stringify({
          urgency,
          buildingId: buildingId || buildings[0]?.id,
          floorLabel,
          symptoms,
        }),
      });
      setSuccess(`Medical request ${res.item.requestCode} submitted (${res.item.urgency}).`);
      setSymptoms('');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit medical request.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateMedStatus = async (id: string, status: MedicalRequest['status']) => {
    try {
      await apiFetch(`/api/medical/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const canManage = user && ['medical', 'security', 'admin'].includes(user.role);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Request Form */}
        <form
          onSubmit={submitMedical}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#0F172A]"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Campus Medical Bay &amp; Ambulance
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#0B192C] dark:text-white">
                Request Medical Assistance
              </h2>
            </div>
            <Ambulance className="h-6 w-6 text-red-600" />
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Urgency Level
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['Routine First-Aid', 'Urgent Medical', 'Ambulance Needed'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUrgency(u)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      urgency === u
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Campus Building
                </label>
                <select
                  value={buildingId || buildings[0]?.id || ''}
                  onChange={(e) => setBuildingId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Floor / Room
                </label>
                <input
                  type="text"
                  value={floorLabel}
                  onChange={(e) => setFloorLabel(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Symptoms / Injury Details
              </label>
              <textarea
                required
                minLength={4}
                rows={3}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Describe symptoms, consciousness state, or first-aid needed..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60 dark:bg-blue-600"
            >
              {submitting ? 'Dispatching...' : 'Send Medical Request'}
            </button>
          </div>
        </form>

        {/* Medical Contacts & Nearby Hospital Directory */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#0B192C] dark:text-white">
              <HeartPulse className="h-4 w-4 text-emerald-600" />
              Medical Room &amp; Duty Contacts
            </h3>
            <div className="mt-3 space-y-2.5">
              {medicalContacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div className="text-xs">
                    <p className="font-bold text-[#0B192C] dark:text-white">{c.name}</p>
                    <p className="font-mono text-slate-700 dark:text-slate-300">{c.phone}</p>
                    <p className="text-slate-500">
                      {c.location} · {c.availability}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Greater Noida Hospital Directory (Near Knowledge Park II)
            </h3>
            <div className="mt-3 divide-y divide-slate-200 text-xs dark:divide-slate-800">
              {GREATER_NOIDA_HOSPITALS.map((h) => (
                <div key={h.name} className="py-2.5">
                  <p className="font-semibold text-[#0B192C] dark:text-white">{h.name}</p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {h.distance} · {h.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* First Aid Guides */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
          Immediate First-Aid Reference Protocols
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {FIRST_AID_GUIDES.map((g) => (
            <div
              key={g.title}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <h4 className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
                {g.title}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {g.steps}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Live Medical Queue */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
          Medical Assistance Requests ({medicalList.length})
        </h3>
        {medicalList.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No active or past medical requests.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {medicalList.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                      {m.requestCode}
                    </span>
                    <span className="font-semibold text-red-600 dark:text-red-400">
                      {m.urgency}
                    </span>
                    <span className="text-slate-500">· {m.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                    {m.symptoms}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {m.userName} · {m.buildingName} ({m.floorLabel})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canManage && m.status !== 'Completed' && m.status !== 'Cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateMedStatus(m.id, 'Dispatched')}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Dispatch Team
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMedStatus(m.id, 'Completed')}
                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Mark Completed
                      </button>
                    </>
                  )}
                  {m.userId === user?.id && m.status === 'Requested' && (
                    <button
                      type="button"
                      onClick={() => updateMedStatus(m.id, 'Cancelled')}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function LostFoundModule() {
  const { lostFoundList, refreshWorkspaceData, user } = useApp();
  const [type, setType] = useState<'Lost' | 'Found'>('Lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LostFoundItem['category']>('ID Card / Documents');
  const [locationName, setLocationName] = useState('');
  const [dateObserved, setDateObserved] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [search, setSearch] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPhotoDataUrl(await compressImageFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/lost-found', {
        method: 'POST',
        body: JSON.stringify({
          type,
          title,
          category,
          locationName,
          dateObserved,
          description,
          photoDataUrl: photoDataUrl || undefined,
        }),
      });
      setTitle('');
      setLocationName('');
      setDescription('');
      setPhotoDataUrl('');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAction = async (
    id: string,
    action: 'request_claim' | 'verify_claim' | 'mark_returned'
  ) => {
    try {
      await apiFetch(`/api/lost-found/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, claimVerificationNote: claimNote }),
      });
      setClaimingId(null);
      setClaimNote('');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update item.');
    }
  };

  const filtered = lostFoundList.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.locationName.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  const isStaff = user && ['security', 'warden', 'admin'].includes(user.role);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F172A]"
      >
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B192C] dark:text-white">
          <PackageSearch className="h-5 w-5 text-blue-600" />
          Report Lost or Found Item
        </h2>
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
        <div className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(['Lost', 'Found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg border py-2 text-xs font-semibold ${
                  type === t
                    ? 'border-[#0B192C] bg-[#0B192C] text-white dark:border-blue-600 dark:bg-blue-600'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {t} Item
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Item name (e.g. NIET Student ID Card, Dell Charger)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as LostFoundItem['category'])}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option>ID Card / Documents</option>
              <option>Electronics</option>
              <option>Books / Bags</option>
              <option>Keys / Wallet</option>
              <option>Other</option>
            </select>
            <input
              type="date"
              value={dateObserved}
              onChange={(e) => setDateObserved(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <input
            type="text"
            required
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            placeholder="Campus location (e.g. Central Library, Block B)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Color, distinguishing marks, or handover desk..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <Upload className="h-4 w-4" />
            {photoDataUrl ? 'Photo uploaded' : 'Attach item photo (optional)'}
            <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
          >
            {submitting ? 'Publishing...' : 'Publish Listing'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
            Campus Lost &amp; Found Registry ({filtered.length})
          </h3>
          <div className="relative w-60">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No lost or found items posted yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                    {item.itemCode} · {item.type}
                  </span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {item.status}
                  </span>
                </div>
                <h4 className="mt-1 font-display text-sm font-bold text-[#0B192C] dark:text-white">
                  {item.title}
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.category} · {item.locationName} · {item.dateObserved} · Posted by{' '}
                  {item.reporterName}
                </p>
                {item.description && (
                  <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {item.description}
                  </p>
                )}
                {item.photoDataUrl && (
                  <img
                    src={item.photoDataUrl}
                    alt={item.title}
                    className="mt-2 max-h-28 rounded border border-slate-200 object-cover"
                  />
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {item.status === 'Open' && (
                    <button
                      type="button"
                      onClick={() => setClaimingId(item.id)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Submit Ownership Claim
                    </button>
                  )}
                  {item.status === 'Claim Pending' && (isStaff || item.reporterId === user?.id) && (
                    <button
                      type="button"
                      onClick={() => handleClaimAction(item.id, 'verify_claim')}
                      className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Verify Claim ({item.claimantName})
                    </button>
                  )}
                  {item.status === 'Claimed & Verified' &&
                    (isStaff || item.reporterId === user?.id) && (
                      <button
                        type="button"
                        onClick={() => handleClaimAction(item.id, 'mark_returned')}
                        className="rounded-md bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white dark:bg-blue-600"
                      >
                        Mark Returned
                      </button>
                    )}
                </div>

                {claimingId === item.id && (
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={claimNote}
                      onChange={(e) => setClaimNote(e.target.value)}
                      placeholder="Describe proof of ownership (serial no / ID detail)"
                      className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleClaimAction(item.id, 'request_claim')}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Confirm Claim
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function HostelVisitorModule() {
  const { overview, visitors, refreshWorkspaceData, user, setRoute } = useApp();
  const wardenContacts = (overview?.contacts ?? []).filter(
    (c) => c.unit === 'Hostel Warden' || c.unit === 'Security Control'
  );
  const isStaff = user && ['warden', 'security', 'admin'].includes(user.role);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [hostName, setHostName] = useState(user?.name || '');
  const [hostelOrBuilding, setHostelOrBuilding] = useState('Campus Hostel Wing');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submitVisitor = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/visitors', {
        method: 'POST',
        body: JSON.stringify({
          visitorName,
          visitorPhone,
          purpose,
          hostName,
          hostelOrBuilding,
        }),
      });
      setVisitorName('');
      setVisitorPhone('');
      setPurpose('');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log visitor request.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateVisitor = async (id: string, status: VisitorRecord['status']) => {
    try {
      await apiFetch(`/api/visitors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Residential Safety &amp; Gate Control
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
              Hostel Safety &amp; Visitor Entry Management
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRoute('sos')}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              <Siren className="h-4 w-4" />
              Hostel Emergency SOS
            </button>
            <button
              type="button"
              onClick={() => setRoute('incidents')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Report Hostel Incident
            </button>
            <button
              type="button"
              onClick={() => setRoute('medical')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
            >
              <HeartPulse className="h-4 w-4" />
              Medical Assistance
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {wardenContacts.map((c) => (
            <div
              key={c.id}
              className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div className="text-xs">
                <p className="font-bold text-[#0B192C] dark:text-white">{c.name}</p>
                <p className="font-mono text-slate-700 dark:text-slate-300">{c.phone}</p>
                <p className="text-slate-500">
                  {c.location} · {c.availability}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={submitVisitor}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F172A]"
        >
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B192C] dark:text-white">
            <UserCheck className="h-5 w-5 text-blue-600" />
            Request / Register Visitor Pass
          </h3>
          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
          <div className="mt-4 space-y-3.5">
            <input
              type="text"
              required
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="Visitor Full Name"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="tel"
              value={visitorPhone}
              onChange={(e) => setVisitorPhone(e.target.value)}
              placeholder="Visitor Phone Number"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Visit Purpose (e.g. Parent Visit, Maintenance)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Host Name"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={hostelOrBuilding}
                onChange={(e) => setHostelOrBuilding(e.target.value)}
                placeholder="Hostel / Building"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
            >
              {submitting ? 'Registering...' : 'Create Visitor Entry Pass'}
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
            Authorized Entry &amp; Visitor Log ({visitors.length})
          </h3>
          {visitors.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No visitor entry records logged yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {visitors.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#0B192C] dark:text-white">
                      {v.passCode} · {v.visitorName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {v.purpose} · Host: {v.hostName} · {v.hostelOrBuilding}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Status: <span className="font-semibold">{v.status}</span>
                      {v.approvedBy ? ` · Approved by ${v.approvedBy}` : ''}
                    </p>
                  </div>
                  {isStaff && (
                    <div className="flex gap-2">
                      {v.status === 'Pending Approval' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateVisitor(v.id, 'Checked In')}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Approve &amp; Check In
                          </button>
                          <button
                            type="button"
                            onClick={() => updateVisitor(v.id, 'Denied')}
                            className="rounded bg-red-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Deny
                          </button>
                        </>
                      )}
                      {v.status === 'Checked In' && (
                        <button
                          type="button"
                          onClick={() => updateVisitor(v.id, 'Checked Out')}
                          className="rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Check Out
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
