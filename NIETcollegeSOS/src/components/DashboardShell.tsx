import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  FileWarning,
  HeartPulse,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  PackageSearch,
  PhoneCall,
  QrCode,
  Radio,
  Settings,
  ShieldAlert,
  Siren,
  Sun,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp, type AppRoute } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import { AdminDashboard } from './AdminDashboard';
import { AiAssistantModule } from './AiAssistantModule';
import { AnalyticsModule } from './AnalyticsModule';
import { CampusMapModule } from './CampusMapModule';
import { EmergencyReportPortal } from './EmergencyReportPortal';
import { IncidentModule } from './IncidentModule';
import {
  HostelVisitorModule,
  LostFoundModule,
  MedicalModule,
} from './MedicalHostelLostModule';
import { ContactsPage } from './PublicPages';
import { QrSafetyModule } from './QrSafetyModule';
import { SecurityControlRoom } from './SecurityControlRoom';
import { SosModule } from './SosModule';

export function DashboardShell() {
  const {
    user,
    route,
    setRoute,
    logout,
    darkMode,
    toggleDarkMode,
    notifications,
    sosList,
    incidents,
    emergencyReports,
    medicalList,
    visitors,
    overview,
    verificationHint,
    setVerificationHint,
    refreshUser,
    refreshWorkspaceData,
    setQuickCallOpen,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileDept, setProfileDept] = useState(user?.department || '');
  const [profileHostel, setProfileHostel] = useState(user?.hostelName || '');
  const [profileRoom, setProfileRoom] = useState(user?.roomNumber || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.readBy.includes(user.id)).length;
  const isResponder = ['security', 'medical', 'warden', 'admin'].includes(user.role);
  const isAnalyticsViewer = ['security', 'medical', 'warden', 'faculty', 'admin'].includes(user.role);

  const markNotificationRead = async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await refreshWorkspaceData();
    } catch {
      // ignore
    }
  };

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyMsg(null);
    try {
      await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setVerificationHint(null);
      await refreshUser();
      setVerifyMsg('Email verified successfully.');
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await apiFetch<{ verificationCodePreview: string }>(
        '/api/auth/resend-verification',
        { method: 'POST' }
      );
      setVerificationHint(res.verificationCodePreview);
    } catch {
      // ignore
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          department: profileDept,
          hostelName: profileHostel,
          roomNumber: profileRoom,
        }),
      });
      await refreshUser();
      setProfileMsg('Profile saved.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const navLinks: { id: AppRoute; label: string; icon: typeof LayoutDashboard; show: boolean }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, show: true },
    {
      id: 'security-room',
      label: 'Security Control Room',
      icon: Radio,
      show: isResponder,
    },
    {
      id: 'admin',
      label: 'Admin Control Panel',
      icon: Settings,
      show: user.role === 'admin',
    },
    { id: 'sos', label: 'Emergency SOS', icon: Siren, show: true },
    { id: 'report-emergency', label: 'Report Emergency', icon: FileWarning, show: true },
    { id: 'map', label: 'Campus Map', icon: MapPin, show: true },
    { id: 'incidents', label: 'Incident Reports', icon: AlertTriangle, show: true },
    { id: 'women-safety', label: 'Women Safety', icon: ShieldAlert, show: true },
    { id: 'anti-ragging', label: 'Anti-Ragging', icon: AlertTriangle, show: true },
    { id: 'medical', label: 'Medical Assistance', icon: HeartPulse, show: true },
    { id: 'hostel', label: 'Hostel & Visitors', icon: Building2, show: true },
    { id: 'lost-found', label: 'Lost & Found', icon: PackageSearch, show: true },
    {
      id: 'analytics',
      label: 'Safety Analytics',
      icon: BarChart3,
      show: isAnalyticsViewer,
    },
    { id: 'ai', label: 'AI Safety Assistant', icon: Bot, show: true },
    { id: 'qr', label: 'QR Safety Scan', icon: QrCode, show: true },
    { id: 'contacts', label: 'Campus Directory', icon: PhoneCall, show: true },
    { id: 'profile', label: 'Profile & Security', icon: User, show: true },
  ];

  const activeTitle = navLinks.find((n) => n.id === route)?.label || 'Dashboard Overview';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070D19] dark:text-slate-100">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r dark:border-slate-800 dark:bg-[#0B1324]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setRoute('home')}
              className="font-display text-base font-extrabold tracking-tight text-[#0B192C] dark:text-white"
            >
              Campus Emergency
            </button>
            <button
              type="button"
              onClick={() => setRoute('home')}
              title="Back to Public Home"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Home className="h-4 w-4" />
            </button>
          </div>

          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <p className="truncate text-sm font-bold text-[#0B192C] dark:text-white">{user.name}</p>
            <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
              {user.role} · {user.department}
            </p>
          </div>

          <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:overflow-x-visible">
            {navLinks
              .filter((n) => n.show)
              .map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRoute(item.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0B192C] text-white dark:bg-blue-600'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B192C] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </nav>

          <div className="hidden border-t border-slate-200 p-3 lg:block dark:border-slate-800">
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              Secure Sign Out
            </button>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1">
          {/* Workspace Top Bar */}
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 py-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1324]/95">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400">NIET Portal</span>
              <span className="text-slate-400">/</span>
              <span className="font-display font-bold text-[#0B192C] dark:text-white">
                {activeTitle}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setQuickCallOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">QUICK EMERGENCY CALL</span>
                <span className="sm:hidden">Quick Call</span>
              </button>

              <button
                type="button"
                onClick={() => setRoute('sos')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                <Siren className="h-3.5 w-3.5" />
                Emergency SOS
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle color theme"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Bell className="h-4 w-4" />
                  <span className="font-mono tabular-nums">{unreadCount}</span>
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-[#0F172A]">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                      <span className="text-xs font-bold text-[#0B192C] dark:text-white">
                        Live Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Close
                      </button>
                    </div>
                    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.slice(0, 12).map((n) => {
                          const isRead = n.readBy.includes(user.id);
                          return (
                            <div
                              key={n.id}
                              onClick={() => markNotificationRead(n.id)}
                              className={`cursor-pointer rounded-lg border p-2.5 text-xs ${
                                isRead
                                  ? 'border-slate-200 bg-slate-50 opacity-75 dark:border-slate-800 dark:bg-slate-900'
                                  : 'border-blue-200 bg-blue-50/70 dark:border-blue-900/50 dark:bg-blue-950/30'
                              }`}
                            >
                              <p className="font-semibold text-[#0B192C] dark:text-white">
                                {n.title}
                              </p>
                              <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                                {n.message}
                              </p>
                              <p className="mt-1 font-mono text-[10px] text-slate-400">
                                {n.deliveryState} · {new Date(n.createdAt).toLocaleTimeString()}
                              </p>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Email Verification Banner */}
          {!user.emailVerified && (
            <div className="border-b border-amber-200 bg-amber-50 px-6 py-3 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-amber-950 dark:text-amber-200">
                  <strong>Verify your institutional email ({user.email})</strong>
                  {verificationHint && (
                    <span className="ml-2 font-mono font-semibold">
                      Code: {verificationHint}
                    </span>
                  )}
                </div>
                <form onSubmit={handleVerifyEmail} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-28 rounded border border-amber-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    className="rounded bg-[#0B192C] px-3 py-1 font-semibold text-white"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="text-amber-900 underline dark:text-amber-300"
                  >
                    New Code
                  </button>
                </form>
                {verifyMsg && <span className="font-semibold text-red-700">{verifyMsg}</span>}
              </div>
            </div>
          )}

          {/* Active Workspace View */}
          <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
            {route === 'dashboard' && (
              <div className="space-y-6">
                {/* Personalized Welcome Banner */}
                <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        NIET Greater Noida · {user.role.toUpperCase()} WORKSPACE
                      </p>
                      <h1 className="mt-1 font-display text-2xl font-bold text-[#0B192C] dark:text-white">
                        Welcome back, {user.name}
                      </h1>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {user.rollOrEmployeeId ? `ID: ${user.rollOrEmployeeId} · ` : ''}
                        {user.department}
                        {user.hostelName ? ` · Hostel: ${user.hostelName}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRoute('sos')}
                        className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                      >
                        <Siren className="h-4 w-4" />
                        Emergency SOS
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoute('report-emergency')}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <FileWarning className="h-4 w-4 text-amber-600" />
                        Report Incident
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoute('map')}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
                      >
                        <MapPin className="h-4 w-4" />
                        Campus Map
                      </button>
                    </div>
                  </div>

                  {/* Quick KPIs */}
                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-4 dark:border-slate-800">
                    <div>
                      <p className="text-xs text-slate-500">
                        {isResponder ? 'SOS Responder Queue' : 'My SOS Alerts'}
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600">
                        {sosList.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Emergency &amp; Incidents</p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0B192C] dark:text-white">
                        {incidents.length + emergencyReports.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Medical Requests</p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600">
                        {medicalList.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Unread Alerts</p>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600">
                        {unreadCount}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quick Module Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      route: 'sos' as AppRoute,
                      title: 'Emergency SOS Dispatch',
                      desc: 'Trigger live campus SOS with verified responder receipt',
                      icon: Siren,
                    },
                    {
                      route: 'report-emergency' as AppRoute,
                      title: 'Report Emergency',
                      desc: 'Submit structured emergency reports & track PIN status',
                      icon: FileWarning,
                    },
                    {
                      route: 'map' as AppRoute,
                      title: 'Campus Navigation',
                      desc: 'Explore NIET sample blocks, exits, medical bay & labs',
                      icon: MapPin,
                    },
                    {
                      route: 'women-safety' as AppRoute,
                      title: 'Women Safety & ICC',
                      desc: 'Confidential Women Grievance Cell reporting desk',
                      icon: ShieldAlert,
                    },
                    {
                      route: 'anti-ragging' as AppRoute,
                      title: 'Anti-Ragging Cell',
                      desc: 'Anonymous or identified anti-ragging incident filing',
                      icon: AlertTriangle,
                    },
                    {
                      route: 'medical' as AppRoute,
                      title: 'Medical Help',
                      desc: 'First-aid protocols, campus medical bay & ambulance',
                      icon: HeartPulse,
                    },
                    {
                      route: 'hostel' as AppRoute,
                      title: 'Hostel Assistance',
                      desc: 'Warden contacts, hostel support & visitor passes',
                      icon: Building2,
                    },
                    {
                      route: 'lost-found' as AppRoute,
                      title: 'Lost & Found',
                      desc: 'Post missing items or verify ownership claims',
                      icon: PackageSearch,
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.route}
                        type="button"
                        onClick={() => setRoute(card.route)}
                        className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-600 dark:border-slate-800 dark:bg-[#0F172A] dark:hover:border-blue-500"
                      >
                        <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        <h2 className="mt-3 font-display text-sm font-bold text-[#0B192C] dark:text-white">
                          {card.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {card.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Recent Activity & Announcements */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
                    <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                      Recent Safety &amp; Campus Activity
                    </h3>
                    {sosList.length === 0 &&
                    incidents.length === 0 &&
                    medicalList.length === 0 &&
                    visitors.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-500">
                        No recent SOS dispatches, incident reports, or medical requests.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2.5 text-xs">
                        {sosList.slice(0, 2).map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50/70 p-3 dark:border-red-900/40 dark:bg-red-950/20"
                          >
                            <div>
                              <span className="font-mono font-bold text-red-700 dark:text-red-400">
                                {s.emergencyCode}
                              </span>{' '}
                              · {s.category}
                              <p className="text-slate-600 dark:text-slate-300">
                                {s.buildingName} · {s.floorLabel}
                              </p>
                            </div>
                            <span className="font-semibold">{s.status}</span>
                          </div>
                        ))}
                        {incidents.slice(0, 2).map((inc) => (
                          <div
                            key={inc.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div>
                              <span className="font-mono font-bold text-blue-600">
                                {inc.reportCode}
                              </span>{' '}
                              · {inc.title}
                              <p className="text-slate-500">
                                {inc.category} · {inc.buildingName}
                              </p>
                            </div>
                            <span className="font-semibold">{inc.status}</span>
                          </div>
                        ))}
                        {medicalList.slice(0, 2).map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div>
                              <span className="font-mono font-bold text-emerald-600">
                                {m.requestCode}
                              </span>{' '}
                              · {m.urgency}
                              <p className="text-slate-500">
                                {m.buildingName} · {m.floorLabel}
                              </p>
                            </div>
                            <span className="font-semibold">{m.status}</span>
                          </div>
                        ))}
                        {visitors.slice(0, 2).map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                                {v.passCode}
                              </span>{' '}
                              · {v.visitorName}
                              <p className="text-slate-500">{v.hostelOrBuilding}</p>
                            </div>
                            <span className="font-semibold text-blue-600">{v.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
                    <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
                      Campus Safety Announcements
                    </h3>
                    <div className="mt-3 space-y-3">
                      {(overview?.announcements ?? []).slice(0, 3).map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                          <p className="font-semibold text-[#0B192C] dark:text-white">{a.title}</p>
                          <p className="mt-1 text-slate-600 dark:text-slate-300">{a.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {route === 'sos' && <SosModule />}
            {route === 'report-emergency' && <EmergencyReportPortal />}
            {route === 'security-room' && <SecurityControlRoom />}
            {route === 'map' && <CampusMapModule />}
            {route === 'incidents' && <IncidentModule variant="general" />}
            {route === 'women-safety' && <IncidentModule variant="women-safety" />}
            {route === 'anti-ragging' && <IncidentModule variant="anti-ragging" />}
            {route === 'medical' && <MedicalModule />}
            {route === 'lost-found' && <LostFoundModule />}
            {route === 'hostel' && <HostelVisitorModule />}
            {route === 'analytics' && <AnalyticsModule />}
            {route === 'ai' && <AiAssistantModule />}
            {route === 'qr' && <QrSafetyModule />}
            {route === 'admin' && <AdminDashboard />}
            {route === 'contacts' && <ContactsPage />}

            {route === 'profile' && (
              <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
                <h2 className="font-display text-xl font-bold text-[#0B192C] dark:text-white">
                  Account Profile &amp; Contact Settings
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Role: <span className="font-semibold uppercase">{user.role}</span> · Email:{' '}
                  {user.email}
                </p>

                {profileMsg && (
                  <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {profileMsg}
                  </p>
                )}

                <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold">Full Name</label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">Contact Phone</label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">Department</label>
                    <input
                      type="text"
                      value={profileDept}
                      onChange={(e) => setProfileDept(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold">Hostel Wing</label>
                      <input
                        type="text"
                        value={profileHostel}
                        onChange={(e) => setProfileHostel(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">Room Number</label>
                      <input
                        type="text"
                        value={profileRoom}
                        onChange={(e) => setProfileRoom(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0B192C] px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
                    >
                      Save Profile
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Sign Out
                    </button>
                  </div>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
