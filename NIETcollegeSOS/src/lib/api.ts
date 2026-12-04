import type {
  Announcement,
  AuditLog,
  AuthorityProfile,
  Building,
  CampusLocation,
  EmergencyContact,
  EmergencyIncidentReport,
  EmergencyRequest,
  Floor,
  IncidentReport,
  LostFoundItem,
  MedicalRequest,
  NotificationRecord,
  PublicStats,
  PublicUser,
  QrLocation,
  PublicQuickContact,
  QuickEmergencyContact,
  Room,
} from '../types';

let authTokenMemory = '';

export function setAuthToken(token: string) {
  authTokenMemory = token;
}

export function getAuthToken(): string {
  return authTokenMemory;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authTokenMemory) {
    headers.set('Authorization', `Bearer ${authTokenMemory}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function compressImageFile(file: File, maxDim = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 700_000) {
          reject(new Error('Compressed image still exceeds 500KB limit. Choose a smaller image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface OverviewResponse {
  buildings: Building[];
  floors: Floor[];
  rooms: Room[];
  campus_locations: CampusLocation[];
  announcements: Announcement[];
  contacts: EmergencyContact[];
  authorities: AuthorityProfile[];
  pendingAuthoritiesCount: number;
  quick_contacts: PublicQuickContact[];
  qr_locations: QrLocation[];
  stats: PublicStats;
}

export interface HealthResponse {
  ok: boolean;
  hasAdmin: boolean;
  hasBootstrapPasscode: boolean;
  geminiConfigured: boolean;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
  verificationCodePreview?: string;
  verificationNotice?: string;
}

export interface AnalyticsResponse {
  summary: {
    totalIncidents: number;
    totalSos: number;
    resolvedCases: number;
    pendingComplaints: number;
    averageResponseMinutes: number | null;
  };
  buildingCounts: { building: string; name: string; incidents: number; sos: number }[];
  byCategory: { category: string; count: number }[];
  monthlyTrends: { month: string; incidents: number; sos: number }[];
}

export type {
  Announcement,
  AuditLog,
  AuthorityProfile,
  Building,
  CampusLocation,
  EmergencyContact,
  EmergencyIncidentReport,
  EmergencyRequest,
  Floor,
  IncidentReport,
  LostFoundItem,
  MedicalRequest,
  NotificationRecord,
  PublicStats,
  PublicUser,
  QrLocation,
  PublicQuickContact,
  QuickEmergencyContact,
  Room,
};
