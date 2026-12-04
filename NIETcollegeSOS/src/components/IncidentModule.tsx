import { AlertCircle, CheckCircle2, FileWarning, Upload } from 'lucide-react';
import { useMemo, useState, type FormEvent, type ChangeEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile } from '../lib/api';
import type { IncidentCategory, IncidentReport } from '../types';

type IncidentVariant = 'general' | 'women-safety' | 'anti-ragging';

const CATEGORIES: IncidentCategory[] = [
  'Ragging', 'Harassment', 'Theft', 'Accidents', 'Fire hazards',
  'Electrical problems', 'Water problems', 'Laboratory safety',
  'Cleanliness', 'Other safety issues',
];

const VARIANT_LABELS: Record<IncidentVariant, string> = {
  general: 'Campus Incident Reports',
  'women-safety': 'Women Safety & Confidential Reporting',
  'anti-ragging': 'Anti-Ragging Incident Reporting',
};

export function IncidentModule({ variant = 'general' }: { variant?: IncidentVariant }) {
  const { user, overview, incidents, refreshWorkspaceData } = useApp();
  const buildings = overview?.buildings ?? [];
  const scoped = useMemo(() => incidents.filter((item) => {
    if (variant === 'women-safety') return item.isWomenSafety;
    if (variant === 'anti-ragging') return item.isAntiRagging;
    return !item.isWomenSafety && !item.isAntiRagging;
  }), [incidents, variant]);

  const [category, setCategory] = useState<IncidentCategory>(variant === 'anti-ragging' ? 'Ragging' : variant === 'women-safety' ? 'Harassment' : 'Other safety issues');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [floorLabel, setFloorLabel] = useState('Ground Floor');
  const [locationNote, setLocationNote] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try { setPhotoDataUrl(await compressImageFile(file, 800)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to process image.'); }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!buildingId) { setError('Please select a campus building.'); return; }
    setSubmitting(true);
    try {
      const result = await apiFetch<{ item: IncidentReport }>('/api/incidents', {
        method: 'POST',
        body: JSON.stringify({
          category, title, description, buildingId, floorLabel, locationNote,
          photoDataUrl, isAnonymous: anonymous,
          isConfidential: variant !== 'general',
          isWomenSafety: variant === 'women-safety',
          isAntiRagging: variant === 'anti-ragging',
          isHostelRelated: false,
        }),
      });
      setSuccess(`Report submitted: ${result.item.reportCode}`);
      setTitle(''); setDescription(''); setLocationNote(''); setPhotoDataUrl(undefined); setAnonymous(false);
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit incident report.');
    } finally { setSubmitting(false); }
  };

  const isStaff = Boolean(user && ['security', 'warden', 'admin'].includes(user.role));

  return <div className="space-y-6">
    <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
      <p className="text-xs font-bold uppercase tracking-wide text-blue-600">NIET Greater Noida · Campus Safety</p>
      <h1 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">{VARIANT_LABELS[variant]}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Submit a safety concern to the authorized campus response team. Women safety and anti-ragging reports are marked confidential.</p>
    </div>
    <div className="grid gap-6 lg:grid-cols-5">
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-[#0F172A]">
        <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"><FileWarning className="h-5 w-5 text-blue-600" /> Submit a report</h2>
        {error && <p role="alert" className="flex gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}
        {success && <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4 shrink-0" />{success}</p>}
        <div><label className="mb-1 block text-xs font-semibold">Category</label><select value={category} onChange={(e) => setCategory(e.target.value as IncidentCategory)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div>
        <div><label className="mb-1 block text-xs font-semibold">Report title</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short summary" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></div>
        <div><label className="mb-1 block text-xs font-semibold">Campus building</label><select required value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Select building</option>{buildings.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-2"><div><label className="mb-1 block text-xs font-semibold">Floor / Wing</label><input value={floorLabel} onChange={(e) => setFloorLabel(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></div><div><label className="mb-1 block text-xs font-semibold">Location detail</label><input value={locationNote} onChange={(e) => setLocationNote(e.target.value)} placeholder="Room / landmark" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></div></div>
        <div><label className="mb-1 block text-xs font-semibold">Description (at least 10 characters)</label><textarea required minLength={10} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" /></div>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs dark:border-slate-700"><Upload className="h-4 w-4" />Attach optional photo<input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" /></label>
        {variant === 'general' && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />Submit anonymously</label>}
        {variant !== 'general' && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">This report will be flagged as confidential for authorized review.</p>}
        <button disabled={submitting} className="w-full rounded-lg bg-blue-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{submitting ? 'Submitting…' : 'Submit incident report'}</button>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-center justify-between gap-2"><h2 className="font-bold text-slate-900 dark:text-white">Reports ({scoped.length})</h2><span className="text-xs text-slate-500">{isStaff ? 'Authorized staff view' : 'Your reports'}</span></div>
        <div className="mt-4 space-y-3">{scoped.length === 0 ? <p className="text-sm text-slate-500">No reports in this section yet.</p> : scoped.map((item) => <article key={item.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-xs font-bold text-blue-600">{item.reportCode}</p><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold dark:bg-slate-800">{item.status}</span></div><h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-1 text-xs text-slate-500">{item.category} · {item.buildingName} · {item.floorLabel}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{item.description}</p>{item.isAnonymous && <p className="mt-2 text-[11px] text-slate-500">Reporter identity is hidden.</p>}</article>)}</div>
      </section>
    </div>
  </div>;
}
