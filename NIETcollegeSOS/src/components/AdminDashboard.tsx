import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileWarning,
  Megaphone,
  PhoneCall,
  QrCode,
  ScrollText,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, compressImageFile } from '../lib/api';
import type {
  AuditLog,
  AuthorityCategory,
  AuthorityProfile,
  EmergencyReportStatus,
  LocationCategory,
  PublicUser,
  QuickCallCategoryGroup,
  QuickEmergencyContact,
  UserRole,
} from '../types';

type AdminTab =
  | 'reports'
  | 'contacts'
  | 'users'
  | 'campus'
  | 'announcements'
  | 'qr'
  | 'audit';

const AUTHORITY_CATEGORIES: AuthorityCategory[] = [
  'Director',
  'Dean Academics',
  'Dean Student Welfare',
  'Registrar',
  'Department HOD',
  'Campus Security',
  'Medical Room',
  'Anti-Ragging Committee',
  "Women's Grievance Cell",
];

const REPORT_STATUSES: EmergencyReportStatus[] = [
  'New',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
];

const QUICK_CALL_CATEGORIES: QuickCallCategoryGroup[] = [
  'STUDENT SAFETY',
  'WOMEN SAFETY',
  'CAMPUS EMERGENCY',
  'COLLEGE ADMINISTRATION',
];

const QUICK_DEPARTMENT_PRESETS: Record<QuickCallCategoryGroup, string[]> = {
  'STUDENT SAFETY': [
    'Anti-Ragging Committee',
    'Anti-Ragging Squad',
    'Student Grievance Cell',
    'Discipline Committee',
    'Student Welfare Department',
  ],
  'WOMEN SAFETY': [
    'Women Grievance Cell',
    'Internal Complaints Committee (ICC)',
    'Women Safety Committee',
    'Women Security Support',
  ],
  'CAMPUS EMERGENCY': [
    'Campus Security',
    'Main Security Office',
    'Emergency Response Team',
    'Fire & Safety Department',
    'Medical Emergency / Campus Health Centre',
    'Ambulance Support',
  ],
  'COLLEGE ADMINISTRATION': [
    'Dean',
    'Dean Student Welfare',
    'Dean Academics',
    'Head of Department (HOD)',
    'Registrar',
    'Director Office',
    'Examination Department',
  ],
};

export function AdminDashboard() {
  const {
    user,
    overview,
    incidents,
    emergencyReports,
    sosList,
    refreshOverview,
    refreshWorkspaceData,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('reports');
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [adminAuthorities, setAdminAuthorities] = useState<AuthorityProfile[]>([]);
  const [quickContacts, setQuickContacts] = useState<QuickEmergencyContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Quick Emergency Call Drawer Governance
  const [qcFilterGroup, setQcFilterGroup] = useState<'ALL' | QuickCallCategoryGroup>('ALL');
  const [qcEditingId, setQcEditingId] = useState<string | null>(null);
  const [qcCategoryGroup, setQcCategoryGroup] =
    useState<QuickCallCategoryGroup>('CAMPUS EMERGENCY');
  const [qcDeptName, setQcDeptName] = useState('Campus Security');
  const [qcAcademicDept, setQcAcademicDept] = useState('');
  const [qcOfficialName, setQcOfficialName] = useState('');
  const [qcDesignation, setQcDesignation] = useState('');
  const [qcPhone, setQcPhone] = useState('');
  const [qcEmail, setQcEmail] = useState('');
  const [qcLocation, setQcLocation] = useState('');
  const [qcAvailability, setQcAvailability] = useState('24/7 Campus Duty');
  const [qcVerified, setQcVerified] = useState(false);
  const [qcBusy, setQcBusy] = useState(false);

  // Reports Filter & Update Notes
  const [reportFilterStatus, setReportFilterStatus] = useState<string>('ALL');
  const [reportSearch, setReportSearch] = useState<string>('');
  const [reportNoteById, setReportNoteById] = useState<Record<string, string>>({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  // Authorities Directory Management Form
  const [authEditingId, setAuthEditingId] = useState<string | null>(null);
  const [authName, setAuthName] = useState('');
  const [authDesignation, setAuthDesignation] = useState('');
  const [authCategory, setAuthCategory] = useState<AuthorityCategory>('Department HOD');
  const [authDept, setAuthDept] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authLocation, setAuthLocation] = useState('');
  const [authAvailability, setAuthAvailability] = useState('Mon–Sat · 09:00 AM – 05:00 PM');
  const [authVerified, setAuthVerified] = useState(true);

  // Provision staff form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('security');
  const [newPhone, setNewPhone] = useState('');
  const [newDept, setNewDept] = useState('Campus Security');

  // Building / Floor Plan / Room / Location forms
  const [bldCode, setBldCode] = useState('');
  const [bldName, setBldName] = useState('');
  const [bldCat, setBldCat] = useState('Academic');
  const [selectedFloorId, setSelectedFloorId] = useState(overview?.floors[0]?.id || '');
  const [roomBldId, setRoomBldId] = useState(overview?.buildings[0]?.id || '');
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState('Classroom');
  const [locName, setLocName] = useState('');
  const [locCat, setLocCat] = useState<LocationCategory>('emergency_exit');
  const [locBldId, setLocBldId] = useState(overview?.buildings[0]?.id || '');
  const [locEmergency, setLocEmergency] = useState(true);

  // Legacy Operational Contact form
  const [cntName, setCntName] = useState('');
  const [cntUnit, setCntUnit] = useState('Security Control');
  const [cntPhone, setCntPhone] = useState('');
  const [cntLoc, setCntLoc] = useState('NIET Main Gate');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCat, setAnnCat] = useState('Safety Advisory');
  const [annPriority, setAnnPriority] = useState('Important');

  // QR generator
  const [qrLabel, setQrLabel] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [qrBldId, setQrBldId] = useState(overview?.buildings[0]?.id || '');
  const [qrFloor, setQrFloor] = useState('Ground Floor');
  const [qrVerified, setQrVerified] = useState(true);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');

  const loadAdminData = async () => {
    try {
      const [uRes, aRes, authRes, qcRes] = await Promise.all([
        apiFetch<{ items: PublicUser[] }>('/api/admin/users'),
        apiFetch<{ items: AuditLog[] }>('/api/admin/audit-logs'),
        apiFetch<{ items: AuthorityProfile[] }>('/api/admin/authorities'),
        apiFetch<{ items: QuickEmergencyContact[] }>('/api/admin/quick-contacts'),
      ]);
      setUsers(uRes.items);
      setAuditLogs(aRes.items);
      setAdminAuthorities(authRes.items);
      setQuickContacts(qcRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin records.');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  // Real Admin Emergency Metrics
  const reportStats = useMemo(() => {
    const totalReports = emergencyReports.length;
    const newEmergencies = emergencyReports.filter((r) => r.status === 'New').length;
    const pendingReports = emergencyReports.filter(
      (r) => !['Resolved', 'Closed'].includes(r.status)
    ).length;
    const resolvedReports = emergencyReports.filter((r) =>
      ['Resolved', 'Closed'].includes(r.status)
    ).length;

    const categoryMap = new Map<string, number>();
    for (const r of emergencyReports) {
      categoryMap.set(r.emergencyCategory, (categoryMap.get(r.emergencyCategory) || 0) + 1);
    }
    const categories = Array.from(categoryMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return { totalReports, newEmergencies, pendingReports, resolvedReports, categories };
  }, [emergencyReports]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return emergencyReports.filter((r) => {
      const statusOk = reportFilterStatus === 'ALL' || r.status === reportFilterStatus;
      if (!statusOk) return false;
      if (!q) return true;
      return (
        r.reportCode.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.emergencyCategory.toLowerCase().includes(q) ||
        r.incidentLocation.toLowerCase().includes(q)
      );
    });
  }, [emergencyReports, reportFilterStatus, reportSearch]);

  if (user?.role !== 'admin') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
        <p className="font-display text-lg font-bold text-[#0B192C] dark:text-white">
          Administrator Access Required
        </p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Only verified Campus Administrators can manage roles, reports, directories, campus blueprints, QR registries, and audit logs.
        </p>
      </div>
    );
  }

  const notifyOk = (msg: string) => {
    setError(null);
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 5000);
  };

  const handleUpdateEmergencyReport = async (
    id: string,
    payload: { status?: EmergencyReportStatus; assignedStaffId?: string; note?: string }
  ) => {
    setBusyReportId(id);
    setError(null);
    try {
      await apiFetch(`/api/admin/emergency-reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...payload,
          note: payload.note ?? reportNoteById[id],
        }),
      });
      setReportNoteById((prev) => ({ ...prev, [id]: '' }));
      await refreshWorkspaceData();
      await loadAdminData();
      notifyOk('Emergency report updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update report.');
    } finally {
      setBusyReportId(null);
    }
  };

  const startEditAuthority = (item: AuthorityProfile) => {
    setAuthEditingId(item.id);
    setAuthName(item.officialName);
    setAuthDesignation(item.designation);
    setAuthCategory(item.category);
    setAuthDept(item.department);
    setAuthPhone(item.phone.includes('Pending') ? '' : item.phone);
    setAuthEmail(item.email.includes('pending.') ? '' : item.email);
    setAuthLocation(item.officeLocation);
    setAuthAvailability(item.availability);
    setAuthVerified(true);
  };

  const resetAuthorityForm = () => {
    setAuthEditingId(null);
    setAuthName('');
    setAuthDesignation('');
    setAuthCategory('Department HOD');
    setAuthDept('');
    setAuthPhone('');
    setAuthEmail('');
    setAuthLocation('');
    setAuthAvailability('Mon–Sat · 09:00 AM – 05:00 PM');
    setAuthVerified(true);
  };

  const saveAuthorityProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        officialName: authName,
        designation: authDesignation,
        category: authCategory,
        department: authDept,
        phone: authPhone,
        email: authEmail,
        officeLocation: authLocation,
        availability: authAvailability,
        verified: authVerified,
      };
      if (authEditingId) {
        await apiFetch(`/api/admin/authorities/${authEditingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notifyOk('Authority profile updated.');
      } else {
        await apiFetch('/api/admin/authorities', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifyOk('New NIET authority profile added.');
      }
      resetAuthorityForm();
      await Promise.all([loadAdminData(), refreshOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save authority profile.');
    }
  };

  const toggleAuthorityFlag = async (
    id: string,
    patch: { verified?: boolean; active?: boolean }
  ) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/authorities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await Promise.all([loadAdminData(), refreshOverview()]);
      notifyOk('Directory verification/status updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update directory entry.');
    }
  };

  const resetQuickContactForm = () => {
    setQcEditingId(null);
    setQcCategoryGroup('CAMPUS EMERGENCY');
    setQcDeptName('Campus Security');
    setQcAcademicDept('');
    setQcOfficialName('');
    setQcDesignation('');
    setQcPhone('');
    setQcEmail('');
    setQcLocation('');
    setQcAvailability('24/7 Campus Duty');
    setQcVerified(false);
  };

  const startEditQuickContact = (item: QuickEmergencyContact) => {
    setQcEditingId(item.id);
    setQcCategoryGroup(item.categoryGroup);
    setQcDeptName(item.departmentName);
    setQcAcademicDept(item.academicDepartment || '');
    setQcOfficialName(item.officialName || '');
    setQcDesignation(item.designation || '');
    setQcPhone(item.phone || '');
    setQcEmail(item.email || '');
    setQcLocation(item.officeLocation || '');
    setQcAvailability(item.availability || 'Mon–Sat · 09:00 AM – 05:00 PM');
    setQcVerified(item.verified);
  };

  const saveQuickContact = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setQcBusy(true);
    try {
      const payload = {
        categoryGroup: qcCategoryGroup,
        departmentName: qcDeptName,
        academicDepartment: qcAcademicDept,
        officialName: qcOfficialName,
        designation: qcDesignation,
        phone: qcPhone,
        email: qcEmail,
        officeLocation: qcLocation,
        availability: qcAvailability,
        verified: qcVerified,
      };
      if (qcEditingId) {
        await apiFetch(`/api/admin/quick-contacts/${qcEditingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notifyOk('Quick Emergency contact updated.');
      } else {
        await apiFetch('/api/admin/quick-contacts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifyOk('Quick Emergency contact added.');
      }
      resetQuickContactForm();
      await Promise.all([loadAdminData(), refreshOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save quick emergency contact.');
    } finally {
      setQcBusy(false);
    }
  };

  const toggleQuickContactFlag = async (
    id: string,
    patch: { verified?: boolean; active?: boolean }
  ) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/quick-contacts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await Promise.all([loadAdminData(), refreshOverview()]);
      notifyOk('Quick Call drawer contact status updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update quick emergency contact.');
    }
  };

  const deleteQuickContact = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/quick-contacts/${id}`, {
        method: 'DELETE',
      });
      if (qcEditingId === id) resetQuickContactForm();
      await Promise.all([loadAdminData(), refreshOverview()]);
      notifyOk('Quick Emergency contact removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove quick emergency contact.');
    }
  };

  const createStaffUser = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          phone: newPhone,
          department: newDept,
        }),
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      await loadAdminData();
      notifyOk(`Provisioned ${newRole} account successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user.');
    }
  };

  const updateUserRole = async (id: string, role: UserRole) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await loadAdminData();
      notifyOk('User role updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const toggleUserActive = async (id: string, active: boolean) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      });
      await loadAdminData();
      notifyOk(active ? 'Account reactivated.' : 'Account deactivated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const addBuilding = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/buildings', {
        method: 'POST',
        body: JSON.stringify({
          code: bldCode,
          name: bldName,
          category: bldCat,
          verifiedByAdmin: true,
        }),
      });
      setBldCode('');
      setBldName('');
      await refreshOverview();
      notifyOk('Campus building added and marked verified.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add building.');
    }
  };

  const verifyBuilding = async (id: string, verified: boolean) => {
    try {
      await apiFetch(`/api/admin/buildings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verifiedByAdmin: verified }),
      });
      await refreshOverview();
      notifyOk('Building verification status updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const uploadFloorPlan = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedFloorId) return;
    try {
      const dataUrl = await compressImageFile(file, 1200);
      await apiFetch(`/api/admin/floors/${selectedFloorId}`, {
        method: 'PATCH',
        body: JSON.stringify({ floorPlanImageUrl: dataUrl }),
      });
      await refreshOverview();
      notifyOk('Floor plan image uploaded to campus map.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Floor plan upload failed.');
    }
  };

  const addRoom = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const flr = overview?.floors.find((f) => f.buildingId === roomBldId);
      await apiFetch('/api/admin/rooms', {
        method: 'POST',
        body: JSON.stringify({
          buildingId: roomBldId,
          floorId: flr?.id || '',
          name: roomName,
          roomType,
        }),
      });
      setRoomName('');
      await refreshOverview();
      notifyOk('Indoor room marker added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add room.');
    }
  };

  const addLocation = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/locations', {
        method: 'POST',
        body: JSON.stringify({
          name: locName,
          category: locCat,
          buildingId: locBldId,
          isEmergencyPoint: locEmergency,
        }),
      });
      setLocName('');
      await refreshOverview();
      notifyOk('Campus location marker added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add location.');
    }
  };

  const addContact = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/contacts', {
        method: 'POST',
        body: JSON.stringify({
          name: cntName,
          unit: cntUnit,
          phone: cntPhone,
          location: cntLoc,
        }),
      });
      setCntName('');
      setCntPhone('');
      await refreshOverview();
      notifyOk('Operational duty contact added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add contact.');
    }
  };

  const publishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: annTitle,
          body: annBody,
          category: annCat,
          priority: annPriority,
        }),
      });
      setAnnTitle('');
      setAnnBody('');
      await Promise.all([refreshOverview(), refreshWorkspaceData()]);
      notifyOk('Safety announcement published and broadcast.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish announcement.');
    }
  };

  const createQr = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ item: { code: string } }>('/api/qr', {
        method: 'POST',
        body: JSON.stringify({
          code: qrCode || undefined,
          label: qrLabel,
          buildingId: qrBldId,
          floorLabel: qrFloor,
          isVerified: qrVerified,
        }),
      });
      const img = await apiFetch<{ dataUrl: string }>(
        `/api/qr/${encodeURIComponent(res.item.code)}/image`
      );
      setQrPreviewUrl(img.dataUrl);
      setQrLabel('');
      setQrCode('');
      await refreshOverview();
      notifyOk(`QR checkpoint ${res.item.code} generated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create QR checkpoint.');
    }
  };

  const assignIncidentStaff = async (incidentId: string, staffId: string) => {
    if (!staffId) return;
    try {
      await apiFetch(`/api/incidents/${incidentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedStaffId: staffId }),
      });
      await refreshWorkspaceData();
      notifyOk('Incident assigned to staff member.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    }
  };

  const exportReports = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/admin/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `niet-campus-emergency-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notifyOk('Authorized report archive downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const staffUsers = users.filter((u) =>
    ['security', 'medical', 'warden', 'faculty', 'admin'].includes(u.role)
  );

  return (
    <div className="space-y-6">
      {/* Header + Export */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            NIET Governance &amp; Emergency Command
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Administrator Control Panel
          </h2>
        </div>
        <button
          type="button"
          onClick={exportReports}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <Download className="h-4 w-4 text-blue-600" />
          Export Authorized Reports (JSON)
        </button>
      </div>

      {/* Live Emergency KPIs & Category Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <p className="text-xs font-medium text-slate-500">Total Reports</p>
            <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-[#0B192C] dark:text-white">
              {reportStats.totalReports}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              +{sosList.length} SOS · +{incidents.length} Hazards
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-white p-5 dark:border-red-900/50 dark:bg-[#0F172A]">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">New Emergencies</p>
            <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-red-600">
              {reportStats.newEmergencies}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Awaiting triage</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-white p-5 dark:border-amber-900/50 dark:bg-[#0F172A]">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Pending Reports</p>
            <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-amber-600">
              {reportStats.pendingReports}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Active / In Progress</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-white p-5 dark:border-emerald-900/50 dark:bg-[#0F172A]">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Resolved Reports
            </p>
            <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-emerald-600">
              {reportStats.resolvedReports}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Resolved or Closed</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F172A]">
          <p className="font-display text-sm font-bold text-[#0B192C] dark:text-white">
            Emergency Categories
          </p>
          {reportStats.categories.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No emergency reports submitted yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {reportStats.categories.slice(0, 4).map((cat) => {
                const pct = Math.round(
                  (cat.count / Math.max(1, reportStats.totalReports)) * 100
                );
                return (
                  <div key={cat.name} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="truncate text-slate-700 dark:text-slate-300">
                        {cat.name}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#0B192C] dark:text-white">
                        {cat.count}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#0B192C] dark:bg-blue-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Admin Sub-Nav */}
      <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
        {[
          { id: 'reports', label: `Emergency Reports (${emergencyReports.length})`, icon: FileWarning },
          { id: 'contacts', label: `Quick Call & Authorities (${quickContacts.length})`, icon: PhoneCall },
          { id: 'users', label: 'Users & Roles', icon: Users },
          { id: 'campus', label: 'Buildings & Floor Plans', icon: Building2 },
          { id: 'announcements', label: 'Announcements & Hazards', icon: Megaphone },
          { id: 'qr', label: 'QR Generator', icon: QrCode },
          { id: 'audit', label: 'Audit Logs', icon: ScrollText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-[#0B192C] shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-[#0B192C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EMERGENCY REPORTS HISTORY, ASSIGNMENT & STATUS UPDATES */}
      {tab === 'reports' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Emergency Report History &amp; Dispatch Assignment
              </h3>
              <p className="text-xs text-slate-500">
                Assign reports to authorized campus staff, update resolution statuses, and log response updates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search ID, student, location..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={reportFilterStatus}
                onChange={(e) => setReportFilterStatus(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="ALL">All Statuses</option>
                {REPORT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No emergency reports match the current filter.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                          {rep.reportCode}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-red-600 dark:text-red-400">
                          {rep.emergencyCategory}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {rep.status}
                        </span>
                        <span>·</span>
                        <span className="text-slate-500">{rep.priority} Priority</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#0B192C] dark:text-white">
                        {rep.studentName}
                        {rep.enrollmentNumber ? ` (${rep.enrollmentNumber})` : ''} · {rep.department}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        Location: {rep.incidentLocation} · Private Contact:{' '}
                        <span className="font-mono font-semibold">
                          {rep.contactNumber || 'On file'}
                        </span>
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {rep.description}
                      </p>
                      {rep.photoDataUrl && (
                        <img
                          src={rep.photoDataUrl}
                          alt={`Evidence for ${rep.reportCode}`}
                          className="mt-2 h-24 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                        />
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(rep.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-3 sm:grid-cols-12 dark:border-slate-800">
                    <div className="sm:col-span-3">
                      <select
                        disabled={busyReportId === rep.id}
                        value={rep.assignedStaffId || ''}
                        onChange={(e) =>
                          handleUpdateEmergencyReport(rep.id, {
                            assignedStaffId: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="">Assign Authorized Staff...</option>
                        {staffUsers.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.role})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <select
                        disabled={busyReportId === rep.id}
                        value={rep.status}
                        onChange={(e) =>
                          handleUpdateEmergencyReport(rep.id, {
                            status: e.target.value as EmergencyReportStatus,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                      >
                        {REPORT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            Status: {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex gap-2 sm:col-span-6">
                      <input
                        type="text"
                        value={reportNoteById[rep.id] || ''}
                        onChange={(e) =>
                          setReportNoteById((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                        placeholder="Add investigation or resolution update note..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        disabled={busyReportId === rep.id || !(reportNoteById[rep.id] || '').trim()}
                        onClick={() =>
                          handleUpdateEmergencyReport(rep.id, { status: rep.status })
                        }
                        className="rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-blue-600"
                      >
                        Log Note
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUICK CALL DRAWER, AUTHORITIES DIRECTORY & DUTY DESKS */}
      {tab === 'contacts' && (
        <div className="space-y-6">
          {/* Quick Emergency Call Drawer Governance */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={saveQuickContact}
              className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                  {qcEditingId ? 'Edit Quick Call Contact' : 'Add Quick Call Contact'}
                </h3>
                {qcEditingId && (
                  <button
                    type="button"
                    onClick={resetQuickContactForm}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Verified contacts appear in the slide-out Quick Emergency Call drawer. Unverified entries show &quot;Contact information will be updated soon.&quot;
              </p>

              <div className="mt-3 space-y-2.5">
                <select
                  value={qcCategoryGroup}
                  onChange={(e) => {
                    const grp = e.target.value as QuickCallCategoryGroup;
                    setQcCategoryGroup(grp);
                    if (!qcEditingId) {
                      setQcDeptName(QUICK_DEPARTMENT_PRESETS[grp][0] || '');
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  {QUICK_CALL_CATEGORIES.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  list="quick-dept-presets"
                  value={qcDeptName}
                  onChange={(e) => setQcDeptName(e.target.value)}
                  placeholder="Department / Committee Name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <datalist id="quick-dept-presets">
                  {QUICK_DEPARTMENT_PRESETS[qcCategoryGroup].map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>

                <input
                  type="text"
                  value={qcAcademicDept}
                  onChange={(e) => setQcAcademicDept(e.target.value)}
                  placeholder="Academic Department (optional, e.g. CSE / IT)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={qcOfficialName}
                    onChange={(e) => setQcOfficialName(e.target.value)}
                    placeholder="Official Name (optional)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    value={qcDesignation}
                    onChange={(e) => setQcDesignation(e.target.value)}
                    placeholder="Designation (optional)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <input
                  type="text"
                  value={qcPhone}
                  onChange={(e) => setQcPhone(e.target.value)}
                  placeholder="Verified Phone (leave blank if pending)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="email"
                  value={qcEmail}
                  onChange={(e) => setQcEmail(e.target.value)}
                  placeholder="Official Email (optional)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={qcLocation}
                  onChange={(e) => setQcLocation(e.target.value)}
                  placeholder="Office Location"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={qcAvailability}
                  onChange={(e) => setQcAvailability(e.target.value)}
                  placeholder="Availability Hours"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={qcVerified}
                    onChange={(e) => setQcVerified(e.target.checked)}
                  />
                  Mark as Administrator-Verified Phone Number
                </label>
                <button
                  type="submit"
                  disabled={qcBusy}
                  className="w-full rounded-lg bg-[#0B192C] py-2.5 text-xs font-semibold text-white disabled:opacity-60 dark:bg-blue-600"
                >
                  {qcBusy
                    ? 'Saving...'
                    : qcEditingId
                      ? 'Save Quick Call Changes'
                      : 'Add Quick Call Entry'}
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                    Quick Emergency Call Drawer Directory ({quickContacts.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Manage categories, verify official phone numbers, or deactivate entries.
                  </p>
                </div>
                <select
                  value={qcFilterGroup}
                  onChange={(e) =>
                    setQcFilterGroup(e.target.value as 'ALL' | QuickCallCategoryGroup)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="ALL">All Categories</option>
                  {QUICK_CALL_CATEGORIES.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
                {quickContacts
                  .filter((c) => qcFilterGroup === 'ALL' || c.categoryGroup === qcFilterGroup)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0B192C] dark:text-white">
                            {c.departmentName}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {c.categoryGroup}
                          </span>
                          <span>·</span>
                          <span
                            className={
                              c.verified
                                ? 'font-semibold text-emerald-600'
                                : 'font-semibold text-amber-600'
                            }
                          >
                            {c.verified ? 'Verified' : 'Pending Verification'}
                          </span>
                          {!c.active && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-red-600">Inactive</span>
                            </>
                          )}
                        </div>
                        {(c.officialName || c.academicDepartment) && (
                          <p className="text-slate-600 dark:text-slate-300">
                            {[c.officialName, c.designation, c.academicDepartment]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {c.phone || 'Phone not set'} {c.officeLocation ? `· ${c.officeLocation}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditQuickContact(c)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleQuickContactFlag(c.id, { verified: !c.verified })}
                          className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold ${
                            c.verified
                              ? 'border border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-300'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {c.verified ? 'Unverify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleQuickContactFlag(c.id, { active: !c.active })}
                          className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        >
                          {c.active ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteQuickContact(c.id)}
                          aria-label={`Delete ${c.departmentName}`}
                          className="inline-flex items-center rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={saveAuthorityProfile}
              className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                  {authEditingId ? 'Edit Authority Profile' : 'Add NIET Official Contact'}
                </h3>
                {authEditingId && (
                  <button
                    type="button"
                    onClick={resetAuthorityForm}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Only profiles marked Verified &amp; Active are shown in the public NIET Campus Authorities Directory.
              </p>

              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Official Name (e.g. Dr. R. Sharma)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  required
                  value={authDesignation}
                  onChange={(e) => setAuthDesignation(e.target.value)}
                  placeholder="Designation (e.g. HOD - CSE)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={authCategory}
                  onChange={(e) => setAuthCategory(e.target.value as AuthorityCategory)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {AUTHORITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={authDept}
                  onChange={(e) => setAuthDept(e.target.value)}
                  placeholder="Department / Unit"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  required
                  value={authPhone}
                  onChange={(e) => setAuthPhone(e.target.value)}
                  placeholder="Official Phone (e.g. +91-120-XXXXXXX)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Official Email (e.g. hod.cse@niet.co.in)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={authLocation}
                  onChange={(e) => setAuthLocation(e.target.value)}
                  placeholder="Campus Office Location"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={authAvailability}
                  onChange={(e) => setAuthAvailability(e.target.value)}
                  placeholder="Availability Hours"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={authVerified}
                    onChange={(e) => setAuthVerified(e.target.checked)}
                  />
                  Mark as Administrator-Verified Official Contact
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0B192C] py-2.5 text-xs font-semibold text-white dark:bg-blue-600"
                >
                  {authEditingId ? 'Save Authority Changes' : 'Add Authority Profile'}
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                NIET Authorities Directory Governance ({adminAuthorities.length})
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Edit placeholder entries with official NIET numbers/emails, then click Verify to publish them to students and faculty.
              </p>

              <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                {adminAuthorities.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0B192C] dark:text-white">
                          {a.officialName}
                        </span>
                        <span>·</span>
                        <span className="text-blue-600 dark:text-blue-400">{a.category}</span>
                        <span>·</span>
                        <span
                          className={
                            a.verified
                              ? 'font-semibold text-emerald-600'
                              : 'font-semibold text-amber-600'
                          }
                        >
                          {a.verified ? 'Verified' : 'Pending Verification'}
                        </span>
                        {!a.active && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-red-600">Deactivated</span>
                          </>
                        )}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        {a.designation} · {a.department}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {a.phone} · {a.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditAuthority(a)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAuthorityFlag(a.id, { verified: !a.verified })}
                        className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold ${
                          a.verified
                            ? 'border border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-300'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {a.verified ? 'Unverify' : 'Verify & Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAuthorityFlag(a.id, { active: !a.active })}
                        className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        {a.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Legacy Operational Desks */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={addContact}
              className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Add Quick Duty Desk
              </h3>
              <div className="mt-3 space-y-3">
                <input
                  type="text"
                  required
                  value={cntName}
                  onChange={(e) => setCntName(e.target.value)}
                  placeholder="Officer / Desk Name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={cntUnit}
                  onChange={(e) => setCntUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option>Security Control</option>
                  <option>Women Safety Cell</option>
                  <option>Anti-Ragging Squad</option>
                  <option>Medical Team</option>
                  <option>Hostel Warden</option>
                </select>
                <input
                  type="text"
                  required
                  value={cntPhone}
                  onChange={(e) => setCntPhone(e.target.value)}
                  placeholder="Official Helpline / Phone"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={cntLoc}
                  onChange={(e) => setCntLoc(e.target.value)}
                  placeholder="Campus Office Location"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0B192C] py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
                >
                  Save Duty Desk
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Operational Duty Desks ({overview?.contacts.length ?? 0})
              </h3>
              <div className="mt-3 space-y-2.5">
                {(overview?.contacts ?? []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <p className="font-bold text-[#0B192C] dark:text-white">
                      {c.unit} · {c.name}
                    </p>
                    <p className="font-mono text-slate-700 dark:text-slate-300">{c.phone}</p>
                    <p className="text-slate-500">
                      {c.location} · {c.isSampleContact ? 'Sample Entry' : 'Verified'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: USERS & ROLES */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={createStaffUser}
            className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Provision Staff / Faculty Account
            </h3>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@niet.co.in"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Initial Password (min 8 chars)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="security">Security Staff</option>
                <option value="medical">Medical Staff</option>
                <option value="warden">Hostel Warden</option>
                <option value="faculty">Faculty Member</option>
                <option value="student">Student</option>
                <option value="admin">Administrator</option>
              </select>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Contact Phone"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                placeholder="Department / Unit"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
              >
                Create Authorized Account
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-[#0F172A]">
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Registered Campus Accounts ({users.length})
            </h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Name &amp; Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[#0B192C] dark:text-white">{u.name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          value={u.role}
                          onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="student">student</option>
                          <option value="faculty">faculty</option>
                          <option value="security">security</option>
                          <option value="medical">medical</option>
                          <option value="warden">warden</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-3">
                        {u.active ? 'Active' : 'Disabled'} ·{' '}
                        {u.emailVerified ? 'Verified' : 'Unverified'}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u.id, !u.active)}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {u.active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CAMPUS BUILDINGS & FLOOR PLANS */}
      {tab === 'campus' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={addBuilding}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Add Verified Campus Building
              </h3>
              <div className="mt-3 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={bldCode}
                    onChange={(e) => setBldCode(e.target.value)}
                    placeholder="Code (e.g. BLK-C)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={bldCat}
                    onChange={(e) => setBldCat(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option>Academic</option>
                    <option>Business School</option>
                    <option>Computer Labs</option>
                    <option>Library</option>
                    <option>Hostel</option>
                    <option>Medical &amp; Security</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={bldName}
                  onChange={(e) => setBldName(e.target.value)}
                  placeholder="Official Building Name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0B192C] py-2 text-xs font-semibold text-white dark:bg-blue-600"
                >
                  Save Building
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Upload Indoor Floor Plan Image
              </h3>
              <div className="mt-3 space-y-3">
                <select
                  value={selectedFloorId}
                  onChange={(e) => setSelectedFloorId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(overview?.floors ?? []).map((f) => {
                    const b = overview?.buildings.find((x) => x.id === f.buildingId);
                    return (
                      <option key={f.id} value={f.id}>
                        {b?.code} — {f.label}
                      </option>
                    );
                  })}
                </select>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  <Upload className="h-4 w-4" />
                  Select Floor Plan Blueprint (PNG/JPG)
                  <input type="file" accept="image/*" onChange={uploadFloorPlan} className="hidden" />
                </label>
              </div>
            </div>

            <form
              onSubmit={addRoom}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Add Room / Safety Marker
              </h3>
              <div className="mt-3 space-y-2.5">
                <select
                  value={roomBldId}
                  onChange={(e) => setRoomBldId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(overview?.buildings ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Room Name / No."
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option>Classroom</option>
                    <option>Computer Lab</option>
                    <option>Emergency Exit</option>
                    <option>Fire Point</option>
                    <option>Medical Bay</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0B192C] py-2 text-xs font-semibold text-white dark:bg-blue-600"
                >
                  Add Room Marker
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Campus Buildings Verification Status
              </h3>
              <div className="mt-3 space-y-2">
                {(overview?.buildings ?? []).map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div>
                      <p className="font-semibold text-[#0B192C] dark:text-white">
                        {b.code} · {b.name}
                      </p>
                      <p className="text-slate-500">
                        {b.verifiedByAdmin ? 'Verified Official Layout' : 'Sample Layout'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => verifyBuilding(b.id, !b.verifiedByAdmin)}
                      className="rounded border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {b.verifiedByAdmin ? 'Mark Sample' : 'Mark Verified'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={addLocation}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                Add Map Location Pin
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="Location Title"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={locCat}
                  onChange={(e) => setLocCat(e.target.value as LocationCategory)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="emergency_exit">Emergency Exit</option>
                  <option value="fire_equipment">Fire Safety Equipment</option>
                  <option value="assembly_point">Assembly Point</option>
                  <option value="medical_room">Medical Room</option>
                  <option value="security_office">Security Office</option>
                  <option value="drinking_water">Drinking Water</option>
                  <option value="washroom">Washroom</option>
                </select>
                <select
                  value={locBldId}
                  onChange={(e) => setLocBldId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(overview?.buildings ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={locEmergency}
                    onChange={(e) => setLocEmergency(e.target.checked)}
                  />
                  Highlight as Emergency Point
                </label>
              </div>
              <button
                type="submit"
                className="mt-3 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white dark:bg-blue-600"
              >
                Add Campus Pin
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: ANNOUNCEMENTS & HAZARD INCIDENTS */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={publishAnnouncement}
            className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Publish Campus Safety Announcement
            </h3>
            <div className="mt-3 space-y-3">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Headline"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={annCat}
                  onChange={(e) => setAnnCat(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option>Safety Advisory</option>
                  <option>Drill Notice</option>
                  <option>Campus Alert</option>
                  <option>Hostel Notice</option>
                </select>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option>Normal</option>
                  <option>Important</option>
                  <option>Urgent</option>
                </select>
              </div>
              <textarea
                required
                rows={4}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Announcement details..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0B192C] py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
              >
                Broadcast Announcement
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F172A]">
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Assign Safety Hazard Reports to Staff ({incidents.length})
            </h3>
            {incidents.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No hazard incidents filed yet.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#0B192C] dark:text-white">
                        {inc.reportCode} · {inc.category}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        {inc.title} · {inc.status}
                      </p>
                    </div>
                    <select
                      value={inc.assignedStaffId || ''}
                      onChange={(e) => assignIncidentStaff(inc.id, e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Assign Staff...</option>
                      {staffUsers.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.role})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: QR CODE GENERATOR */}
      {tab === 'qr' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={createQr}
            className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
              Generate Verified Location QR Code
            </h3>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={qrLabel}
                onChange={(e) => setQrLabel(e.target.value)}
                placeholder="Checkpoint Label (e.g. Block B Ground Floor Corridor)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={qrCode}
                onChange={(e) => setQrCode(e.target.value)}
                placeholder="Custom Identifier (optional, e.g. NIET-QR-B2)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qrBldId}
                  onChange={(e) => setQrBldId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(overview?.buildings ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={qrFloor}
                  onChange={(e) => setQrFloor(e.target.value)}
                  placeholder="Floor Label"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={qrVerified}
                  onChange={(e) => setQrVerified(e.target.checked)}
                />
                Mark as Administrator-Verified Checkpoint
              </label>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0B192C] py-2.5 text-sm font-semibold text-white dark:bg-blue-600"
              >
                Generate QR Checkpoint
              </button>
            </div>
          </form>

          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#0F172A]">
            {qrPreviewUrl ? (
              <>
                <img src={qrPreviewUrl} alt="Generated Campus QR Code" className="h-48 w-48" />
                <a
                  href={qrPreviewUrl}
                  download="niet-campus-qr.png"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-4 w-4" />
                  Download Printable PNG
                </a>
              </>
            ) : (
              <p className="text-sm text-slate-500">
                Create a checkpoint on the left to preview and download its printable QR PNG.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
            Security &amp; Administrative Audit Logs ({auditLogs.length})
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">
                      {log.actorEmail} ({log.actorRole})
                    </td>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#0B192C] dark:text-white">
                      {log.action}
                    </td>
                    <td className="py-2 text-slate-600 dark:text-slate-300">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
