import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  getAuthToken,
  setAuthToken,
  type HealthResponse,
  type OverviewResponse,
} from '../lib/api';
import type {
  EmergencyIncidentReport,
  EmergencyRequest,
  IncidentReport,
  LostFoundItem,
  MedicalRequest,
  NotificationRecord,
  PublicUser,
  VisitorRecord,
} from '../types';

export type AppRoute =
  | 'home'
  | 'map'
  | 'contacts'
  | 'about'
  | 'auth'
  | 'qr'
  | 'ai'
  | 'dashboard'
  | 'sos'
  | 'report-emergency'
  | 'security-room'
  | 'incidents'
  | 'women-safety'
  | 'anti-ragging'
  | 'medical'
  | 'lost-found'
  | 'hostel'
  | 'admin'
  | 'analytics'
  | 'profile';

interface AppContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  user: PublicUser | null;
  setSession: (token: string, user: PublicUser, verificationHint?: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  verificationHint: string | null;
  setVerificationHint: (v: string | null) => void;
  health: HealthResponse | null;
  overview: OverviewResponse | null;
  refreshOverview: () => Promise<void>;
  sosList: EmergencyRequest[];
  incidents: IncidentReport[];
  emergencyReports: EmergencyIncidentReport[];
  medicalList: MedicalRequest[];
  lostFoundList: LostFoundItem[];
  visitors: VisitorRecord[];
  notifications: NotificationRecord[];
  refreshWorkspaceData: () => Promise<void>;
  prefilledBuildingId: string | null;
  setPrefilledBuildingId: (id: string | null) => void;
  activeQrCode: string | null;
  setActiveQrCode: (code: string | null) => void;
  floatingSosOpen: boolean;
  setFloatingSosOpen: (open: boolean) => void;
  quickCallOpen: boolean;
  setQuickCallOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>('home');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [verificationHint, setVerificationHint] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [sosList, setSosList] = useState<EmergencyRequest[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [emergencyReports, setEmergencyReports] = useState<EmergencyIncidentReport[]>([]);
  const [medicalList, setMedicalList] = useState<MedicalRequest[]>([]);
  const [lostFoundList, setLostFoundList] = useState<LostFoundItem[]>([]);
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [prefilledBuildingId, setPrefilledBuildingId] = useState<string | null>(null);
  const [activeQrCode, setActiveQrCode] = useState<string | null>(null);
  const [floatingSosOpen, setFloatingSosOpen] = useState<boolean>(false);
  const [quickCallOpen, setQuickCallOpen] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const refreshOverview = useCallback(async () => {
    try {
      const [h, ov] = await Promise.all([
        apiFetch<HealthResponse>('/api/health'),
        apiFetch<OverviewResponse>('/api/public/overview'),
      ]);
      setHealth(h);
      setOverview(ov);
    } catch (err) {
      console.error('Failed to load overview:', err);
    }
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const [sosRes, incRes, repRes, medRes, lfRes, visRes, ntfRes] = await Promise.all([
        apiFetch<{ items: EmergencyRequest[] }>('/api/sos'),
        apiFetch<{ items: IncidentReport[] }>('/api/incidents'),
        apiFetch<{ items: EmergencyIncidentReport[] }>('/api/emergency-reports'),
        apiFetch<{ items: MedicalRequest[] }>('/api/medical'),
        apiFetch<{ items: LostFoundItem[] }>('/api/lost-found'),
        apiFetch<{ items: VisitorRecord[] }>('/api/visitors'),
        apiFetch<{ items: NotificationRecord[] }>('/api/notifications'),
      ]);
      setSosList(sosRes.items);
      setIncidents(incRes.items);
      setEmergencyReports(repRes.items);
      setMedicalList(medRes.items);
      setLostFoundList(lfRes.items);
      setVisitors(visRes.items);
      setNotifications(ntfRes.items);
    } catch (err) {
      console.error('Workspace sync failed:', err);
    }
  }, []);

  useEffect(() => {
    refreshOverview();
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get('qr');
    if (qrParam) {
      setActiveQrCode(qrParam);
      setRoute('qr');
    }
  }, [refreshOverview]);

  useEffect(() => {
    if (!user) {
      setSosList([]);
      setIncidents([]);
      setEmergencyReports([]);
      setMedicalList([]);
      setLostFoundList([]);
      setVisitors([]);
      setNotifications([]);
      return;
    }
    refreshWorkspaceData();

    const token = getAuthToken();
    if (!token) return;
    const es = new EventSource(`/api/stream?token=${encodeURIComponent(token)}`);
    const handleLive = () => {
      refreshWorkspaceData();
      refreshOverview();
    };
    es.addEventListener('sos_update', handleLive);
    es.addEventListener('incident_update', handleLive);
    es.addEventListener('emergency_report_update', handleLive);
    es.addEventListener('directory_update', handleLive);
    es.addEventListener('medical_update', handleLive);
    es.addEventListener('notification', handleLive);
    es.addEventListener('announcement', handleLive);
    es.addEventListener('map_update', handleLive);
    es.addEventListener('visitor_update', handleLive);
    es.addEventListener('lost_found_update', handleLive);

    return () => {
      es.close();
    };
  }, [user, refreshWorkspaceData, refreshOverview]);

  const setSession = useCallback(
    (token: string, nextUser: PublicUser, hint?: string) => {
      setAuthToken(token);
      setUser(nextUser);
      if (hint) setVerificationHint(hint);
      refreshOverview();
    },
    [refreshOverview]
  );

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) return;
    const res = await apiFetch<{ user: PublicUser }>('/api/auth/me');
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      setAuthToken('');
      setUser(null);
      setVerificationHint(null);
      setRoute('home');
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        route,
        setRoute,
        darkMode,
        toggleDarkMode,
        user,
        setSession,
        logout,
        refreshUser,
        verificationHint,
        setVerificationHint,
        health,
        overview,
        refreshOverview,
        sosList,
        incidents,
        emergencyReports,
        medicalList,
        lostFoundList,
        visitors,
        notifications,
        refreshWorkspaceData,
        prefilledBuildingId,
        setPrefilledBuildingId,
        activeQrCode,
        setActiveQrCode,
        floatingSosOpen,
        setFloatingSosOpen,
        quickCallOpen,
        setQuickCallOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
