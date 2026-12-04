import {
  AlertCircle,
  CheckCircle2,
  FileWarning,
  Lock,
  Search,
  Upload,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile } from '../lib/api';
import type { EmergencyIncidentReport, EmergencyReportCategory } from '../types';

const REPORT_CATEGORIES: EmergencyReportCategory[] = [
  'Medical Emergency',
  'Fire & Hazard',
  'Security Threat',
  'Harassment / Women Safety',
  'Anti-Ragging',
  'Accident / Injury',
  'Hostel Emergency',
  'Other Emergency',
];

export function EmergencyReportPortal() {
  const { user, overview, emergencyReports, refreshWorkspaceData } = useApp();
  const buildings = overview?.buildings ?? [];

  const [studentName, setStudentName] = useState(user?.name || '');
  const [enrollmentNumber, setEnrollmentNumber] = useState(user?.rollOrEmployeeId || '');
  const [department, setDepartment] = useState(user?.department || 'Computer Science & Engineering');
  const [emergencyCategory, setEmergencyCategory] =
    useState<EmergencyReportCategory>('Medical Emergency');
  const [buildingId, setBuildingId] = useState(buildings[0]?.id || '');
  const [incidentLocation, setIncidentLocation] = useState('');
  const [description, setDescription] = useState('');
  const [contactNumber, setContactNumber] = useState(user?.phone || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    item: EmergencyIncidentReport;
    trackingPin: string;
  } | null>(null);

  // Tracking form state
  const [trackCode, setTrackCode] = useState('');
  const [trackPin, setTrackPin] = useState('');
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedReport, setTrackedReport] = useState<Partial<EmergencyIncidentReport> | null>(null);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process photo.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ item: EmergencyIncidentReport; trackingPin: string }>(
        '/api/emergency-reports',
        {
          method: 'POST',
          body: JSON.stringify({
            studentName,
            enrollmentNumber,
            department,
            emergencyCategory,
            buildingId: buildingId || undefined,
            incidentLocation,
            description,
            contactNumber,
            photoDataUrl,
            consentAccepted,
          }),
        }
      );
      setCreatedResult(res);
      setDescription('');
      setIncidentLocation('');
      setPhotoDataUrl(undefined);
      setConsentAccepted(false);
      if (user) {
        await refreshWorkspaceData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit emergency report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackedReport(null);
    try {
      const params = new URLSearchParams({ reportCode: trackCode });
      if (trackPin.trim()) params.set('pin', trackPin.trim());
      const res = await apiFetch<{ item: Partial<EmergencyIncidentReport> }>(
        `/api/emergency-reports/track?${params.toString()}`
      );
      setTrackedReport(res.item);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Unable to find report.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <p className="text-xs font-semibold text-red-600 dark:text-red-400">
          NIET Greater Noida · Official Incident &amp; Emergency Intake
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
          Report Campus Emergency or Safety Incident
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
          Submit a documented emergency report with optional photo evidence. A unique Report ID and private Tracking PIN are generated immediately for confidential status lookup.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Intake Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B192C] dark:text-white">
            <FileWarning className="h-5 w-5 text-red-600" />
            Submit Verified Emergency Report
          </h2>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {createdResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    Report Logged: {createdResult.item.reportCode}
                  </p>
                  <p className="mt-1 text-emerald-800 dark:text-emerald-300">
                    Save your Tracking PIN:{' '}
                    <span className="rounded bg-white px-2 py-0.5 font-mono font-extrabold text-[#0B192C]">
                      {createdResult.trackingPin}
                    </span>
                  </p>
                  <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                    Authorized teams notified: {createdResult.item.notifiedTeamCount}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Student / Reporter Name</label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Roll / Employee ID (optional)
              </label>
              <input
                type="text"
                value={enrollmentNumber}
                onChange={(e) => setEnrollmentNumber(e.target.value)}
                placeholder="e.g. 2201330100XXX"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Department</label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="CSE, IT, MBA..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Contact Phone Number</label>
              <input
                type="tel"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Emergency Category</label>
              <select
                value={emergencyCategory}
                onChange={(e) => setEmergencyCategory(e.target.value as EmergencyReportCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Campus Block (optional)</label>
              <select
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Select Block...</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Exact Incident Location</label>
            <input
              type="text"
              required
              value={incidentLocation}
              onChange={(e) => setIncidentLocation(e.target.value)}
              placeholder="e.g. Block B Second Floor Corridor near Lab 4"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Incident Details</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, people involved, and immediate risks..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <Upload className="h-4 w-4" />
              {photoDataUrl ? 'Evidence Photo Attached (Click to Replace)' : 'Attach Photo Evidence (Optional, JPG/PNG)'}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I confirm this report is truthful and consent to share contact details privately with authorized NIET safety staff.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {submitting ? 'Submitting Report...' : 'Submit Emergency Report'}
          </button>
        </form>

        {/* Track Status & Recent Reports */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleTrack}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B192C] dark:text-white">
              <Lock className="h-4 w-4 text-blue-600" />
              Track Submitted Report
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your Report Code and 6-character Tracking PIN to check responder status.
            </p>
            <input
              type="text"
              required
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Report Code (e.g. NIET-REP-2026-XXXX)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={trackPin}
              onChange={(e) => setTrackPin(e.target.value)}
              placeholder="Tracking PIN (required for public lookup)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B192C] py-2.5 text-xs font-semibold text-white dark:bg-blue-600"
            >
              <Search className="h-4 w-4" />
              Lookup Status
            </button>

            {trackError && <p className="text-xs text-red-600">{trackError}</p>}

            {trackedReport && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="font-mono font-bold text-[#0B192C] dark:text-white">
                  {trackedReport.reportCode} · {trackedReport.status}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  {trackedReport.emergencyCategory} · {trackedReport.incidentLocation}
                </p>
                {trackedReport.assignedStaffName && (
                  <p className="mt-1 text-blue-600 dark:text-blue-400">
                    Assigned: {trackedReport.assignedStaffName}
                  </p>
                )}
              </div>
            )}
          </form>

          {user && emergencyReports.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Your Recent Emergency Reports ({emergencyReports.length})
              </h3>
              <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto">
                {emergencyReports.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                        {r.reportCode}
                      </span>
                      <span className="font-semibold text-blue-600">{r.status}</span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      {r.emergencyCategory} · {r.incidentLocation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
