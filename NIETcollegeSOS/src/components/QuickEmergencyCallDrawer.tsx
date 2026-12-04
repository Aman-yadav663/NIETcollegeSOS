import { PhoneCall, Search, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { PublicQuickContact, QuickCallCategoryGroup } from '../types';

const GROUPS: QuickCallCategoryGroup[] = [
  'STUDENT SAFETY',
  'WOMEN SAFETY',
  'CAMPUS EMERGENCY',
  'COLLEGE ADMINISTRATION',
];

export function QuickEmergencyCallDrawer() {
  const { quickCallOpen, setQuickCallOpen } = useApp();
  const [contacts, setContacts] = useState<PublicQuickContact[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!quickCallOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    apiFetch<{ items: PublicQuickContact[] }>('/api/quick-contacts')
      .then((res) => { if (active) setContacts(res.items ?? []); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Unable to load campus contacts.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quickCallOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) =>
      !q || [c.departmentName, c.academicDepartment, c.officialName, c.designation, c.categoryGroup]
        .some((v) => v?.toLowerCase().includes(q))
    );
  }, [contacts, query]);

  const revealAndCall = async (contact: PublicQuickContact) => {
    if (contact.telUri) {
      window.location.href = contact.telUri;
      return;
    }
    try {
      const result = await apiFetch<{ telUri: string }>(`/api/quick-contacts/${contact.id}/reveal`);
      setRevealed((prev) => ({ ...prev, [contact.id]: result.telUri }));
      window.location.href = result.telUri;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This contact has no verified phone number yet.');
    }
  };

  if (!quickCallOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-950/50" role="dialog" aria-modal="true" aria-label="Quick emergency calls">
      <button type="button" aria-label="Close emergency call drawer" className="absolute inset-0 cursor-default" onClick={() => setQuickCallOpen(false)} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#0B1324]">
        <header className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-red-600">NIET Campus Safety</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Quick Emergency Calls</h2>
          </div>
          <button type="button" onClick={() => setQuickCallOpen(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close"><X className="h-5 w-5" /></button>
        </header>
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <a href="tel:112" className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"><PhoneCall className="h-4 w-4" /> Call National Emergency Number 112</a>
          <div className="relative mt-3">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search campus departments..." className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </div>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
          {loading && <p className="text-sm text-slate-500">Loading verified campus contacts…</p>}
          {!loading && filtered.length === 0 && <p className="text-sm text-slate-500">No campus contacts found. Use 112 for national emergency assistance.</p>}
          {GROUPS.map((group) => {
            const items = filtered.filter((c) => c.categoryGroup === group);
            if (!items.length) return null;
            return <section key={group}>
              <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-500">{group}</h3>
              <div className="space-y-2">{items.map((contact) => <div key={contact.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{contact.departmentName}</p>
                  {contact.designation && <p className="text-xs text-slate-500">{contact.designation}</p>}
                  <p className="mt-1 text-xs text-slate-500">{contact.verified ? <span className="inline-flex items-center gap-1 text-emerald-600"><ShieldCheck className="h-3 w-3" /> Verified contact</span> : 'Contact awaiting verification'}</p>
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-300">{revealed[contact.id] ? 'Number revealed for calling' : contact.maskedPhone ?? 'Number not published'}</p>
                </div>
                <button type="button" disabled={!contact.hasVerifiedNumber} onClick={() => revealAndCall(contact)} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><PhoneCall className="h-3.5 w-3.5" /> Call</button>
              </div>)}</div>
            </section>;
          })}
        </div>
        <footer className="border-t border-slate-200 p-3 text-center text-[11px] text-slate-500 dark:border-slate-800">If someone is in immediate danger, call 112 directly.</footer>
      </aside>
    </div>
  );
}
