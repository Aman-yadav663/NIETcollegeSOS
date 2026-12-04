import 'dotenv/config';
import crypto from 'crypto';
import express, { type Response } from 'express';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import { askSafetyAssistant, type ChatTurn } from './server/ai.ts';
import {
  createSessionToken,
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRoles,
  revokeSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthedRequest,
} from './server/auth.ts';
import { getDb, recordAudit, sanitizeUser, saveDb } from './server/db.ts';
import type {
  AuthorityCategory,
  AuthorityProfile,
  CampusSosBroadcast,
  CampusSosType,
  EmergencyCategory,
  EmergencyIncidentReport,
  EmergencyReportCategory,
  EmergencyReportStatus,
  EmergencyRequest,
  EmergencyStatus,
  IncidentCategory,
  IncidentReport,
  IncidentStatus,
  LostFoundItem,
  MedicalRequest,
  MedicalStatus,
  NotificationRecord,
  PublicStats,
  PublicQuickContact,
  QuickCallCategoryGroup,
  QuickEmergencyContact,
  RegisteredSecurityDevice,
  UserRole,
} from './src/types.ts';

const PORT = 3000;

interface SseClient {
  id: string;
  userId: string;
  role: UserRole;
  res: Response;
}

const sseClients = new Set<SseClient>();
const campusSosClients = new Set<Response>();

function sanitizeCampusBroadcast(b: CampusSosBroadcast) {
  return {
    id: b.id,
    alertCode: b.alertCode,
    emergencyType: b.emergencyType,
    buildingId: b.buildingId,
    reportedLocation: b.reportedLocation,
    note: b.note,
    alertTime: b.alertTime,
    status: b.status,
    deliveryCount: b.deliveryCount,
    externalServicesNotified: b.externalServicesNotified,
    acknowledgedByName: b.acknowledgedByName,
    acknowledgedAt: b.acknowledgedAt,
    resolvedByName: b.resolvedByName,
    resolvedAt: b.resolvedAt,
  };
}

function broadcastCampusSosUpdate(eventName: string, b: CampusSosBroadcast) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(sanitizeCampusBroadcast(b))}\n\n`;
  for (const res of campusSosClients) {
    res.write(payload);
  }
  for (const client of sseClients) {
    client.res.write(payload);
  }
}

function broadcastEvent(
  eventName: string,
  payload: unknown,
  targetRoles?: UserRole[],
  targetUserId?: string
) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    if (
      !targetRoles &&
      !targetUserId
    ) {
      client.res.write(data);
      continue;
    }
    const roleMatch = targetRoles ? targetRoles.includes(client.role) : false;
    const userMatch = targetUserId ? client.userId === targetUserId : false;
    if (roleMatch || userMatch) {
      client.res.write(data);
    }
  }
}

function isValidImageDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (val.length > 750_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(pin.trim().toUpperCase()).digest('hex');
}

function sanitizeReportForAuthorized(r: EmergencyIncidentReport) {
  const { trackingPinHash: _omitted, ...safe } = r;
  return safe;
}

function sanitizeReportForTracking(r: EmergencyIncidentReport) {
  return {
    id: r.id,
    reportCode: r.reportCode,
    department: r.department,
    emergencyCategory: r.emergencyCategory,
    incidentLocation: r.incidentLocation,
    status: r.status,
    priority: r.priority,
    assignedStaffName: r.assignedStaffName,
    notifiedTeamCount: r.notifiedTeamCount,
    timeline: r.timeline,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function maskPhoneNumber(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 2)}XXXXXX${local.slice(-2)}`;
  }
  if (digits.length >= 6) {
    return `${digits.slice(0, 3)}${'X'.repeat(Math.max(3, digits.length - 5))}${digits.slice(-2)}`;
  }
  return `${'X'.repeat(Math.max(1, digits.length - 2))}${digits.slice(-2)}`;
}

function formatTelUri(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return `tel:${cleaned}`;
  if (/^\d{10}$/.test(cleaned)) return `tel:+91${cleaned}`;
  return `tel:${cleaned}`;
}

function toPublicQuickContact(c: QuickEmergencyContact): PublicQuickContact {
  const cleanPhone = c.phone.trim();
  const hasVerifiedNumber = Boolean(c.verified && c.active && cleanPhone.length >= 3);
  return {
    id: c.id,
    categoryGroup: c.categoryGroup,
    departmentName: c.departmentName,
    academicDepartment: c.academicDepartment,
    officialName: c.officialName,
    designation: c.designation,
    maskedPhone: hasVerifiedNumber ? maskPhoneNumber(cleanPhone) : null,
    verifiedPhone: hasVerifiedNumber ? cleanPhone : null,
    telUri: hasVerifiedNumber ? formatTelUri(cleanPhone) : null,
    hasVerifiedNumber,
    email: hasVerifiedNumber ? c.email : undefined,
    officeLocation: c.officeLocation,
    availability: c.availability,
    verified: hasVerifiedNumber,
  };
}

function createNotification(
  targetRoles: UserRole[],
  type: NotificationRecord['type'],
  title: string,
  message: string,
  relatedId?: string,
  targetUserId?: string
): NotificationRecord {
  const db = getDb();
  const eligibleUsers = db.users.filter(
    (u) =>
      u.active &&
      ((targetUserId && u.id === targetUserId) || targetRoles.includes(u.role))
  );
  const record: NotificationRecord = {
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    targetUserId,
    targetRoles,
    type,
    title: title.slice(0, 140),
    message: message.slice(0, 500),
    relatedId,
    deliveryChannel: 'in_app',
    deliveryState: eligibleUsers.length > 0 ? 'delivered' : 'pending',
    readBy: [],
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(record);
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
  broadcastEvent('notification', record, targetRoles, targetUserId);
  return record;
}

function computeStats(): PublicStats {
  const db = getDb();
  const activeSosCount = db.emergency_requests.filter(
    (r) => r.status !== 'Resolved' && r.status !== 'Cancelled'
  ).length;
  const resolvedSos = db.emergency_requests.filter((r) => r.status === 'Resolved' && r.resolvedAt);
  const resolvedIncidentsCount =
    db.incident_reports.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length +
    db.emergency_reports.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length;
  const pendingIncidentsCount =
    db.incident_reports.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length +
    db.emergency_reports.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length;

  let avgResponse: number | null = null;
  if (resolvedSos.length > 0) {
    const totalMins = resolvedSos.reduce((acc, item) => {
      const start = new Date(item.createdAt).getTime();
      const end = new Date(item.resolvedAt!).getTime();
      return acc + Math.max(0.5, (end - start) / 60000);
    }, 0);
    avgResponse = Number((totalMins / resolvedSos.length).toFixed(1));
  }

  return {
    totalBuildings: db.buildings.length,
    verifiedQrZones: db.qr_locations.filter((q) => q.isVerified).length,
    activeSosCount,
    resolvedCasesCount: resolvedSos.length + resolvedIncidentsCount,
    totalIncidentsCount: db.incident_reports.length + db.emergency_reports.length,
    pendingIncidentsCount,
    averageResponseMinutes: avgResponse,
    registeredUsersCount: db.users.filter((u) => u.active).length,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health & setup status
  app.get('/api/health', (_req, res) => {
    const db = getDb();
    const hasAdmin = db.users.some((u) => u.role === 'admin' && u.active);
    const hasBootstrapPasscode = Boolean(
      process.env.ADMIN_BOOTSTRAP_PASSCODE && process.env.ADMIN_BOOTSTRAP_PASSCODE.trim().length > 0
    );
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      hasAdmin,
      hasBootstrapPasscode,
      geminiConfigured,
    });
  });

  // Public overview (non-PII directory, map sample layouts, verified authorities only, announcements, aggregate stats)
  app.get('/api/public/overview', (_req, res) => {
    const db = getDb();
    const verifiedAuthorities = db.authorities_directory.filter((a) => a.verified && a.active);
    const pendingAuthoritiesCount = db.authorities_directory.filter((a) => !a.verified && a.active).length;
    const quickContacts = db.quick_emergency_contacts
      .filter((c) => c.active)
      .map(toPublicQuickContact);
    res.json({
      buildings: db.buildings,
      floors: db.floors,
      rooms: db.rooms,
      campus_locations: db.campus_locations,
      announcements: db.announcements.slice(0, 20),
      contacts: db.security_staff,
      authorities: verifiedAuthorities,
      pendingAuthoritiesCount,
      quick_contacts: quickContacts,
      qr_locations: db.qr_locations,
      stats: computeStats(),
    });
  });

  // Auth: Register (strictly student role only — never allow self-assigning privileged roles)
  app.post('/api/auth/register', async (req, res) => {
    const { name, email, password, department, phone, rollOrEmployeeId, hostelName, roomNumber } =
      req.body ?? {};
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      name.trim().length < 2 ||
      !email.includes('@') ||
      password.length < 8
    ) {
      res.status(400).json({
        error: 'Valid full name, email address, and password (minimum 8 characters) are required.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const db = getDb();
    if (db.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const verificationCode = crypto.randomInt(100000, 999999).toString();
    const newUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim().slice(0, 80),
      email: normalizedEmail,
      role: 'student' as UserRole,
      department: typeof department === 'string' ? department.trim().slice(0, 60) : 'Computer Science & Engineering',
      phone: typeof phone === 'string' ? phone.trim().slice(0, 20) : '',
      rollOrEmployeeId:
        typeof rollOrEmployeeId === 'string' ? rollOrEmployeeId.trim().slice(0, 32) : '',
      hostelName: typeof hostelName === 'string' ? hostelName.trim().slice(0, 60) : '',
      roomNumber: typeof roomNumber === 'string' ? roomNumber.trim().slice(0, 20) : '',
      emailVerified: false,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
      verificationCode,
    };

    db.users.push(newUser);
    recordAudit(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      'USER_REGISTERED',
      'users',
      newUser.id,
      'Student self-registration completed.'
    );
    await saveDb();

    const token = createSessionToken(newUser);
    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      verificationCodePreview: verificationCode,
      verificationNotice:
        'Email verification code generated. Enter this 6-digit code in your profile or verification modal to verify your campus email.',
    });
  });

  // Auth: First-Run Administrator Claim (locks permanently once an admin exists unless env passcode used)
  app.post('/api/auth/claim-admin', async (req, res) => {
    const { name, email, password, passcode } = req.body ?? {};
    const db = getDb();
    const existingAdmin = db.users.some((u) => u.role === 'admin' && u.active);
    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();

    if (existingAdmin) {
      res.status(403).json({
        error: 'Initial administrator setup has already been completed. Sign in with an existing administrator account.',
      });
      return;
    }

    if (envPasscode) {
      if (typeof passcode !== 'string' || passcode !== envPasscode) {
        res.status(403).json({ error: 'Invalid administrator bootstrap passcode.' });
        return;
      }
    }

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      name.trim().length < 2 ||
      !email.includes('@') ||
      password.length < 8
    ) {
      res.status(400).json({
        error: 'Administrator name, valid email, and password (min 8 chars) are required.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'Email is already registered.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const adminUser = {
      id: `usr-admin-${Date.now()}`,
      name: name.trim().slice(0, 80),
      email: normalizedEmail,
      role: 'admin' as UserRole,
      department: 'Campus Safety Administration',
      phone: '',
      rollOrEmployeeId: 'NIET-ADMIN-01',
      emailVerified: true,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    db.users.push(adminUser);
    recordAudit(
      { id: adminUser.id, email: adminUser.email, role: 'admin' },
      'ADMIN_CLAIMED',
      'users',
      adminUser.id,
      'Initial Campus Administrator account provisioned.'
    );
    await saveDb();

    const token = createSessionToken(adminUser);
    res.status(201).json({ token, user: sanitizeUser(adminUser) });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const db = getDb();
    const user = db.users.find((u) => u.email === normalizedEmail);
    if (!user || !user.active || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(user);
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Logout
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authToken) {
      revokeSessionToken(req.authToken);
    }
    res.json({ ok: true });
  });

  // Auth: Current user
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // Auth: Update own profile
  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { name, phone, department, rollOrEmployeeId, hostelName, roomNumber } = req.body ?? {};
    if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim().slice(0, 80);
    if (typeof phone === 'string') user.phone = phone.trim().slice(0, 20);
    if (typeof department === 'string') user.department = department.trim().slice(0, 60);
    if (typeof rollOrEmployeeId === 'string')
      user.rollOrEmployeeId = rollOrEmployeeId.trim().slice(0, 32);
    if (typeof hostelName === 'string') user.hostelName = hostelName.trim().slice(0, 60);
    if (typeof roomNumber === 'string') user.roomNumber = roomNumber.trim().slice(0, 20);
    await saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  // Auth: Verify email
  app.post('/api/auth/verify-email', requireAuth, async (req: AuthedRequest, res) => {
    const { code } = req.body ?? {};
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (user.emailVerified) {
      res.json({ user: sanitizeUser(user) });
      return;
    }
    if (typeof code !== 'string' || !user.verificationCode || code.trim() !== user.verificationCode) {
      res.status(400).json({ error: 'Invalid email verification code.' });
      return;
    }
    user.emailVerified = true;
    user.verificationCode = undefined;
    await saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/resend-verification', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const code = crypto.randomInt(100000, 999999).toString();
    user.verificationCode = code;
    await saveDb();
    res.json({ verificationCodePreview: code });
  });

  // Auth: Password recovery
  app.post('/api/auth/forgot-password', async (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email === email.trim().toLowerCase() && u.active);
    if (!user) {
      res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
      return;
    }
    const resetToken = crypto.randomBytes(4).toString('hex').toUpperCase();
    user.resetToken = resetToken;
    user.resetTokenExpiresAt = Date.now() + 1000 * 60 * 15;
    await saveDb();
    res.json({
      message: 'Password reset code generated (valid for 15 minutes).',
      resetTokenPreview: resetToken,
    });
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const { email, resetToken, newPassword } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof resetToken !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      res.status(400).json({ error: 'Email, reset token, and password (min 8 chars) are required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email === email.trim().toLowerCase() && u.active);
    if (
      !user ||
      !user.resetToken ||
      !user.resetTokenExpiresAt ||
      user.resetTokenExpiresAt < Date.now() ||
      user.resetToken !== resetToken.trim().toUpperCase()
    ) {
      res.status(400).json({ error: 'Invalid or expired reset token.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.resetToken = undefined;
    user.resetTokenExpiresAt = undefined;
    await saveDb();
    res.json({ ok: true });
  });

  // SSE Real-time event stream
  app.get('/api/stream', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const user = verifySessionToken(token);
    if (!user) {
      res.status(401).end();
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const client: SseClient = {
      id: `sse-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      role: user.role,
      res,
    };
    sseClients.add(client);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(client);
    });
  });

  // SOS Emergency System
  app.get('/api/sos', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isResponder = ['security', 'medical', 'warden', 'admin'].includes(req.user!.role);
    const items = isResponder
      ? db.emergency_requests
      : db.emergency_requests.filter((r) => r.userId === req.user!.id);
    res.json({ items });
  });

  app.post('/api/sos', requireAuth, async (req: AuthedRequest, res) => {
    const { category, buildingId, floorLabel, locationNote, coordinates } = req.body ?? {};
    const allowedCategories: EmergencyCategory[] = [
      'Medical Emergency',
      'Personal Safety',
      'Accident',
      'Fire Emergency',
      'Security Assistance',
      'Other Emergency',
    ];
    if (!allowedCategories.includes(category)) {
      res.status(400).json({ error: 'Valid emergency category is required.' });
      return;
    }
    const db = getDb();
    const building = db.buildings.find((b) => b.id === buildingId);
    if (!building) {
      res.status(400).json({ error: 'Please select a registered campus building.' });
      return;
    }

    const responderRoles: UserRole[] =
      category === 'Medical Emergency' ? ['security', 'medical', 'admin'] : ['security', 'admin', 'warden'];
    const registeredResponders = db.users.filter(
      (u) => u.active && responderRoles.includes(u.role)
    );

    const now = new Date().toISOString();
    const emergencyCode = `SOS-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const deliveryStatus: 'delivered' | 'pending' =
      registeredResponders.length > 0 ? 'delivered' : 'pending';

    const deliveryDetail =
      registeredResponders.length > 0
        ? `Dispatched to ${registeredResponders.length} registered responder account(s) in real time.`
        : 'Saved in server database, but 0 responder accounts are currently registered in the system. Please also dial Security Control or 112 immediately.';

    const sos: EmergencyRequest = {
      id: `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      emergencyCode,
      userId: req.user!.id,
      userName: req.user!.name,
      userRole: req.user!.role,
      userPhone: req.user!.phone || 'Not provided',
      category,
      buildingId: building.id,
      buildingName: building.name,
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Floor',
      locationNote: typeof locationNote === 'string' ? locationNote.trim().slice(0, 240) : '',
      coordinates:
        coordinates &&
        typeof coordinates.lat === 'number' &&
        typeof coordinates.lng === 'number'
          ? {
              lat: coordinates.lat,
              lng: coordinates.lng,
              accuracy: typeof coordinates.accuracy === 'number' ? coordinates.accuracy : undefined,
            }
          : undefined,
      status: registeredResponders.length > 0 ? 'Pending' : 'Submitted',
      escalated: false,
      deliveryReceipt: {
        notifiedResponders: registeredResponders.length,
        deliveryStatus,
        detail: deliveryDetail,
      },
      timeline: [
        {
          status: 'Submitted',
          actorName: req.user!.name,
          actorRole: req.user!.role,
          note: `SOS raised for ${category} at ${building.name}.`,
          timestamp: now,
        },
        {
          status: registeredResponders.length > 0 ? 'Pending' : 'Submitted',
          actorName: 'Dispatch Router',
          actorRole: 'system',
          note: deliveryDetail,
          timestamp: now,
        },
      ],
      notes: '',
      createdAt: now,
      updatedAt: now,
    };

    db.emergency_requests.unshift(sos);
    createNotification(
      responderRoles,
      'sos',
      `SOS Alert ${emergencyCode}: ${category}`,
      `${req.user!.name} triggered an SOS at ${building.name} (${sos.floorLabel}).`,
      sos.id
    );
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: req.user!.role },
      'SOS_CREATED',
      'emergency_requests',
      sos.id,
      `${emergencyCode} (${category}) at ${building.name}`
    );
    await saveDb();

    broadcastEvent('sos_update', sos, responderRoles, req.user!.id);
    res.status(201).json({ item: sos });
  });

  app.patch('/api/sos/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const sos = db.emergency_requests.find((r) => r.id === req.params.id);
    if (!sos) {
      res.status(404).json({ error: 'Emergency request not found.' });
      return;
    }

    const { action, status, note, assignedStaffId, escalated } = req.body ?? {};
    const isResponder = ['security', 'medical', 'warden', 'admin'].includes(req.user!.role);
    const isOwner = sos.userId === req.user!.id;

    if (!isResponder && !isOwner) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const now = new Date().toISOString();

    if (action === 'cancel') {
      if (!isOwner && !isResponder) {
        res.status(403).json({ error: 'Only the requester or responders can cancel.' });
        return;
      }
      if (sos.status === 'Resolved') {
        res.status(400).json({ error: 'Resolved emergencies cannot be cancelled.' });
        return;
      }
      sos.status = 'Cancelled';
      sos.updatedAt = now;
      sos.timeline.push({
        status: 'Cancelled',
        actorName: req.user!.name,
        actorRole: req.user!.role,
        note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 200) : 'Marked as accidental / cancelled by user.',
        timestamp: now,
      });
      await saveDb();
      broadcastEvent('sos_update', sos, ['security', 'medical', 'warden', 'admin'], sos.userId);
      res.json({ item: sos });
      return;
    }

    if (!isResponder) {
      res.status(403).json({ error: 'Only authorized responders can update emergency status.' });
      return;
    }

    const allowedStatuses: EmergencyStatus[] = [
      'Pending',
      'Acknowledged',
      'Responding',
      'Resolved',
      'Cancelled',
    ];
    if (status && allowedStatuses.includes(status)) {
      sos.status = status;
      if (status === 'Resolved') {
        sos.resolvedAt = now;
      }
    }

    if (action === 'accept') {
      sos.assignedStaffId = req.user!.id;
      sos.assignedStaffName = req.user!.name;
      if (sos.status === 'Submitted' || sos.status === 'Pending') {
        sos.status = 'Acknowledged';
      }
    } else if (typeof assignedStaffId === 'string' && assignedStaffId) {
      const targetStaff = db.users.find((u) => u.id === assignedStaffId);
      if (targetStaff) {
        sos.assignedStaffId = targetStaff.id;
        sos.assignedStaffName = targetStaff.name;
      }
    }

    if (typeof escalated === 'boolean') {
      sos.escalated = escalated;
    }

    if (typeof note === 'string' && note.trim()) {
      sos.notes = note.trim().slice(0, 400);
    }

    sos.updatedAt = now;
    sos.timeline.push({
      status: sos.status,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      note:
        typeof note === 'string' && note.trim()
          ? note.trim().slice(0, 240)
          : `Status updated to ${sos.status}${sos.escalated ? ' (Escalated)' : ''}.`,
      timestamp: now,
    });

    createNotification(
      ['admin'],
      'sos',
      `SOS ${sos.emergencyCode}: ${sos.status}`,
      `Updated by ${req.user!.name} (${req.user!.role}).`,
      sos.id,
      sos.userId
    );
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: req.user!.role },
      'SOS_UPDATED',
      'emergency_requests',
      sos.id,
      `${sos.emergencyCode} -> ${sos.status}`
    );
    await saveDb();

    broadcastEvent('sos_update', sos, ['security', 'medical', 'warden', 'admin'], sos.userId);
    res.json({ item: sos });
  });

  // Incident Reporting System
  app.get('/api/incidents', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isStaff = ['security', 'warden', 'admin'].includes(req.user!.role);
    const raw = isStaff
      ? db.incident_reports
      : db.incident_reports.filter((i) => i.userId === req.user!.id);

    const items = raw.map((item) => {
      if (item.isAnonymous && req.user!.id !== item.userId && req.user!.role !== 'admin') {
        return {
          ...item,
          userId: 'anonymous',
          reporterName: 'Anonymous Reporter',
        };
      }
      return item;
    });

    res.json({ items });
  });

  app.post('/api/incidents', requireAuth, async (req: AuthedRequest, res) => {
    const {
      category,
      title,
      description,
      buildingId,
      floorLabel,
      locationNote,
      photoDataUrl,
      isAnonymous,
      isConfidential,
      isWomenSafety,
      isAntiRagging,
      isHostelRelated,
    } = req.body ?? {};

    const allowedCategories: IncidentCategory[] = [
      'Ragging',
      'Harassment',
      'Theft',
      'Accidents',
      'Fire hazards',
      'Electrical problems',
      'Water problems',
      'Laboratory safety',
      'Cleanliness',
      'Other safety issues',
    ];
    if (!allowedCategories.includes(category)) {
      res.status(400).json({ error: 'Valid incident category is required.' });
      return;
    }
    if (typeof description !== 'string' || description.trim().length < 10) {
      res.status(400).json({ error: 'Please provide an incident description (at least 10 characters).' });
      return;
    }

    const db = getDb();
    const building = db.buildings.find((b) => b.id === buildingId);
    if (!building) {
      res.status(400).json({ error: 'Valid campus building is required.' });
      return;
    }

    let safePhoto: string | undefined;
    if (photoDataUrl) {
      if (!isValidImageDataUrl(photoDataUrl)) {
        res.status(400).json({ error: 'Invalid photo format or file exceeds 500KB limit.' });
        return;
      }
      safePhoto = photoDataUrl;
    }

    const now = new Date().toISOString();
    const reportCode = `INC-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const highPriorityCategories: IncidentCategory[] = ['Ragging', 'Harassment', 'Accidents', 'Fire hazards'];
    const priority = highPriorityCategories.includes(category) ? 'High' : 'Medium';

    const report: IncidentReport = {
      id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reportCode,
      userId: req.user!.id,
      reporterName: isAnonymous ? 'Anonymous Reporter' : req.user!.name,
      isAnonymous: Boolean(isAnonymous),
      isConfidential: Boolean(isConfidential || isWomenSafety || isAntiRagging),
      isWomenSafety: Boolean(isWomenSafety),
      isAntiRagging: Boolean(isAntiRagging || category === 'Ragging'),
      isHostelRelated: Boolean(isHostelRelated),
      category,
      title:
        typeof title === 'string' && title.trim()
          ? title.trim().slice(0, 120)
          : `${category} Report — ${building.code}`,
      description: description.trim().slice(0, 2000),
      buildingId: building.id,
      buildingName: building.name,
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Floor',
      locationNote: typeof locationNote === 'string' ? locationNote.trim().slice(0, 200) : '',
      photoDataUrl: safePhoto,
      status: 'Submitted',
      priority,
      resolutionUpdates: [
        {
          status: 'Submitted',
          actorName: isAnonymous ? 'Anonymous Reporter' : req.user!.name,
          actorRole: req.user!.role,
          note: `Incident report ${reportCode} logged.`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.incident_reports.unshift(report);
    const notifyRoles: UserRole[] = report.isHostelRelated
      ? ['security', 'warden', 'admin']
      : ['security', 'admin'];
    createNotification(
      notifyRoles,
      'incident',
      `New ${report.category} Report (${reportCode})`,
      `Reported at ${building.name}${report.isConfidential ? ' · Confidential' : ''}.`,
      report.id
    );
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: req.user!.role },
      'INCIDENT_CREATED',
      'incident_reports',
      report.id,
      `${reportCode} (${category})`
    );
    await saveDb();

    broadcastEvent('incident_update', report, notifyRoles, req.user!.id);
    res.status(201).json({ item: report });
  });

  app.patch(
    '/api/incidents/:id',
    requireAuth,
    requireRoles('security', 'warden', 'admin'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const report = db.incident_reports.find((r) => r.id === req.params.id);
      if (!report) {
        res.status(404).json({ error: 'Incident report not found.' });
        return;
      }
      const { status, priority, assignedStaffId, note } = req.body ?? {};
      const allowedStatuses: IncidentStatus[] = [
        'Submitted',
        'Under Review',
        'Assigned',
        'In Progress',
        'Resolved',
        'Closed',
      ];
      if (status && allowedStatuses.includes(status)) {
        report.status = status;
      }
      if (priority && ['Low', 'Medium', 'High', 'Critical'].includes(priority)) {
        report.priority = priority;
      }
      if (typeof assignedStaffId === 'string' && assignedStaffId) {
        const staff = db.users.find((u) => u.id === assignedStaffId);
        if (staff) {
          report.assignedStaffId = staff.id;
          report.assignedStaffName = staff.name;
          if (report.status === 'Submitted' || report.status === 'Under Review') {
            report.status = 'Assigned';
          }
        }
      }

      const now = new Date().toISOString();
      report.updatedAt = now;
      report.resolutionUpdates.push({
        status: report.status,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        note:
          typeof note === 'string' && note.trim()
            ? note.trim().slice(0, 300)
            : `Updated status to ${report.status}.`,
        timestamp: now,
      });

      createNotification(
        ['admin'],
        'incident',
        `Incident ${report.reportCode}: ${report.status}`,
        `Updated by ${req.user!.name}.`,
        report.id,
        report.userId
      );
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'INCIDENT_UPDATED',
        'incident_reports',
        report.id,
        `${report.reportCode} -> ${report.status}`
      );
      await saveDb();

      broadcastEvent('incident_update', report, ['security', 'warden', 'admin'], report.userId);
      res.json({ item: report });
    }
  );

  // Medical Assistance Requests
  app.get('/api/medical', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isStaff = ['medical', 'security', 'warden', 'admin'].includes(req.user!.role);
    const items = isStaff
      ? db.medical_requests
      : db.medical_requests.filter((m) => m.userId === req.user!.id);
    res.json({ items });
  });

  app.post('/api/medical', requireAuth, async (req: AuthedRequest, res) => {
    const { urgency, symptoms, buildingId, floorLabel } = req.body ?? {};
    if (!['Routine First-Aid', 'Urgent Medical', 'Ambulance Needed'].includes(urgency)) {
      res.status(400).json({ error: 'Valid medical urgency level is required.' });
      return;
    }
    if (typeof symptoms !== 'string' || symptoms.trim().length < 4) {
      res.status(400).json({ error: 'Please describe the medical symptoms or assistance needed.' });
      return;
    }
    const db = getDb();
    const building = db.buildings.find((b) => b.id === buildingId);
    if (!building) {
      res.status(400).json({ error: 'Valid building selection is required.' });
      return;
    }
    const now = new Date().toISOString();
    const requestCode = `MED-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const med: MedicalRequest = {
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestCode,
      userId: req.user!.id,
      userName: req.user!.name,
      userPhone: req.user!.phone || 'Not provided',
      urgency,
      symptoms: symptoms.trim().slice(0, 600),
      buildingId: building.id,
      buildingName: building.name,
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Floor',
      status: 'Requested',
      notes: '',
      createdAt: now,
      updatedAt: now,
    };
    db.medical_requests.unshift(med);
    createNotification(
      ['medical', 'security', 'admin'],
      'medical',
      `Medical Request ${requestCode}: ${urgency}`,
      `${req.user!.name} requested medical help at ${building.name}.`,
      med.id
    );
    await saveDb();
    broadcastEvent('medical_update', med, ['medical', 'security', 'admin'], req.user!.id);
    res.status(201).json({ item: med });
  });

  app.patch('/api/medical/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const med = db.medical_requests.find((m) => m.id === req.params.id);
    if (!med) {
      res.status(404).json({ error: 'Medical request not found.' });
      return;
    }
    const isStaff = ['medical', 'security', 'admin'].includes(req.user!.role);
    const isOwner = med.userId === req.user!.id;
    const { status, notes } = req.body ?? {};
    if (status === 'Cancelled' && (isOwner || isStaff)) {
      med.status = 'Cancelled';
    } else if (isStaff && ['Requested', 'Dispatched', 'Treating', 'Completed'].includes(status as MedicalStatus)) {
      med.status = status;
      med.assignedMedicalStaffName = req.user!.name;
    } else {
      res.status(403).json({ error: 'Insufficient permissions.' });
      return;
    }
    if (typeof notes === 'string') {
      med.notes = notes.trim().slice(0, 400);
    }
    med.updatedAt = new Date().toISOString();
    await saveDb();
    broadcastEvent('medical_update', med, ['medical', 'security', 'admin'], med.userId);
    res.json({ item: med });
  });

  // Lost and Found
  app.get('/api/lost-found', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({ items: db.lost_found });
  });

  app.post('/api/lost-found', requireAuth, async (req: AuthedRequest, res) => {
    const { type, title, category, description, locationName, dateObserved, photoDataUrl } = req.body ?? {};
    if (!['Lost', 'Found'].includes(type)) {
      res.status(400).json({ error: 'Item type must be Lost or Found.' });
      return;
    }
    if (typeof title !== 'string' || title.trim().length < 2) {
      res.status(400).json({ error: 'Item title is required.' });
      return;
    }
    let safePhoto: string | undefined;
    if (photoDataUrl) {
      if (!isValidImageDataUrl(photoDataUrl)) {
        res.status(400).json({ error: 'Invalid photo or exceeds 500KB.' });
        return;
      }
      safePhoto = photoDataUrl;
    }
    const db = getDb();
    const now = new Date().toISOString();
    const item: LostFoundItem = {
      id: `lf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemCode: `LF-${crypto.randomInt(1000, 9999)}`,
      type,
      title: title.trim().slice(0, 100),
      category: category || 'Other',
      description: typeof description === 'string' ? description.trim().slice(0, 600) : '',
      locationName: typeof locationName === 'string' ? locationName.trim().slice(0, 120) : 'Campus Grounds',
      dateObserved: typeof dateObserved === 'string' ? dateObserved.slice(0, 30) : now.slice(0, 10),
      photoDataUrl: safePhoto,
      reporterId: req.user!.id,
      reporterName: req.user!.name,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };
    db.lost_found.unshift(item);
    await saveDb();
    broadcastEvent('lost_found_update', item);
    res.status(201).json({ item });
  });

  app.patch('/api/lost-found/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const item = db.lost_found.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Lost & Found item not found.' });
      return;
    }
    const { action, claimVerificationNote } = req.body ?? {};
    const isStaff = ['security', 'warden', 'admin'].includes(req.user!.role);

    if (action === 'request_claim') {
      item.status = 'Claim Pending';
      item.claimantId = req.user!.id;
      item.claimantName = req.user!.name;
      item.claimVerificationNote =
        typeof claimVerificationNote === 'string' ? claimVerificationNote.trim().slice(0, 240) : '';
    } else if (action === 'verify_claim' && (isStaff || item.reporterId === req.user!.id)) {
      item.status = 'Claimed & Verified';
    } else if (action === 'mark_returned' && (isStaff || item.reporterId === req.user!.id)) {
      item.status = 'Returned';
    } else {
      res.status(403).json({ error: 'Action not permitted.' });
      return;
    }

    item.updatedAt = new Date().toISOString();
    await saveDb();
    broadcastEvent('lost_found_update', item);
    res.json({ item });
  });

  // Hostel Safety & Visitor Management
  app.get('/api/visitors', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isStaff = ['warden', 'security', 'admin'].includes(req.user!.role);
    const items = isStaff
      ? db.visitor_records
      : db.visitor_records.filter(
          (v) => v.hostName.toLowerCase() === req.user!.name.toLowerCase()
        );
    res.json({ items });
  });

  app.post('/api/visitors', requireAuth, async (req: AuthedRequest, res) => {
    const { visitorName, visitorPhone, purpose, hostName, hostelOrBuilding } = req.body ?? {};
    if (
      typeof visitorName !== 'string' ||
      visitorName.trim().length < 2 ||
      typeof purpose !== 'string' ||
      purpose.trim().length < 3
    ) {
      res.status(400).json({ error: 'Visitor name and visit purpose are required.' });
      return;
    }
    const db = getDb();
    const isStaff = ['warden', 'security', 'admin'].includes(req.user!.role);
    const now = new Date().toISOString();
    const record = {
      id: `vis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      passCode: `VP-${crypto.randomInt(10000, 99999)}`,
      visitorName: visitorName.trim().slice(0, 80),
      visitorPhone: typeof visitorPhone === 'string' ? visitorPhone.trim().slice(0, 20) : '',
      purpose: purpose.trim().slice(0, 200),
      hostName: typeof hostName === 'string' && hostName.trim() ? hostName.trim().slice(0, 80) : req.user!.name,
      hostelOrBuilding:
        typeof hostelOrBuilding === 'string' && hostelOrBuilding.trim()
          ? hostelOrBuilding.trim().slice(0, 80)
          : 'Campus Hostel Wing',
      status: isStaff ? ('Checked In' as const) : ('Pending Approval' as const),
      approvedBy: isStaff ? req.user!.name : undefined,
      entryTime: isStaff ? now : undefined,
      createdAt: now,
    };
    db.visitor_records.unshift(record);
    if (!isStaff) {
      createNotification(
        ['warden', 'security', 'admin'],
        'system',
        `Visitor Pass Request ${record.passCode}`,
        `${record.visitorName} requested entry for ${record.hostelOrBuilding}.`,
        record.id
      );
    }
    await saveDb();
    broadcastEvent('visitor_update', record, ['warden', 'security', 'admin']);
    res.status(201).json({ item: record });
  });

  app.patch(
    '/api/visitors/:id',
    requireAuth,
    requireRoles('warden', 'security', 'admin'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const record = db.visitor_records.find((v) => v.id === req.params.id);
      if (!record) {
        res.status(404).json({ error: 'Visitor record not found.' });
        return;
      }
      const { status } = req.body ?? {};
      const now = new Date().toISOString();
      if (status === 'Checked In') {
        record.status = 'Checked In';
        record.approvedBy = req.user!.name;
        record.entryTime = record.entryTime || now;
      } else if (status === 'Checked Out') {
        record.status = 'Checked Out';
        record.exitTime = now;
      } else if (status === 'Denied') {
        record.status = 'Denied';
        record.approvedBy = req.user!.name;
      } else {
        res.status(400).json({ error: 'Invalid visitor status.' });
        return;
      }
      await saveDb();
      broadcastEvent('visitor_update', record, ['warden', 'security', 'admin']);
      res.json({ item: record });
    }
  );

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const items = db.notifications.filter(
      (n) => n.targetUserId === req.user!.id || n.targetRoles.includes(req.user!.role)
    );
    res.json({ items: items.slice(0, 80) });
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const ntf = db.notifications.find((n) => n.id === req.params.id);
    if (ntf && !ntf.readBy.includes(req.user!.id)) {
      ntf.readBy.push(req.user!.id);
      await saveDb();
    }
    res.json({ ok: true });
  });

  // QR Code Safety System
  app.get('/api/qr/resolve/:code', optionalAuth, async (req, res) => {
    const code = decodeURIComponent(req.params.code).trim();
    const db = getDb();
    const qr = db.qr_locations.find((q) => q.code.toLowerCase() === code.toLowerCase());
    if (!qr) {
      res.status(404).json({ error: 'QR identifier not found in campus registry.' });
      return;
    }
    qr.scanCount += 1;
    await saveDb();
    const building = db.buildings.find((b) => b.id === qr.buildingId);
    const location = db.campus_locations.find((l) => l.id === qr.locationId);
    res.json({
      qr,
      building,
      location,
      contacts: db.security_staff,
    });
  });

  app.get('/api/qr/:code/image', async (req, res) => {
    const code = decodeURIComponent(req.params.code).trim();
    const db = getDb();
    const qr = db.qr_locations.find((q) => q.code.toLowerCase() === code.toLowerCase());
    if (!qr) {
      res.status(404).json({ error: 'QR location not found.' });
      return;
    }
    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;
    const targetUrl = `${baseUrl}/?qr=${encodeURIComponent(qr.code)}`;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0B192C', light: '#FFFFFF' },
    });
    res.json({ dataUrl, targetUrl, qr });
  });

  app.post('/api/qr', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { code, label, buildingId, floorLabel, locationId, isVerified } = req.body ?? {};
    const db = getDb();
    const building = db.buildings.find((b) => b.id === buildingId);
    if (!building || typeof label !== 'string' || !label.trim()) {
      res.status(400).json({ error: 'Valid building and location label are required.' });
      return;
    }
    const cleanCode =
      typeof code === 'string' && code.trim()
        ? code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
        : `NIET-QR-${crypto.randomInt(1000, 9999)}`;

    if (db.qr_locations.some((q) => q.code === cleanCode)) {
      res.status(409).json({ error: 'QR code identifier already exists.' });
      return;
    }

    const newQr = {
      id: `qr-${Date.now()}`,
      code: cleanCode,
      label: label.trim().slice(0, 100),
      buildingId: building.id,
      buildingName: building.name,
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Floor',
      locationId: typeof locationId === 'string' ? locationId : undefined,
      isVerified: Boolean(isVerified),
      scanCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.qr_locations.unshift(newQr);
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'QR_CREATED',
      'qr_locations',
      newQr.id,
      `${newQr.code} — ${newQr.label}`
    );
    await saveDb();
    res.status(201).json({ item: newQr });
  });

  // AI Campus Safety Assistant
  app.post('/api/ai/chat', optionalAuth, async (req, res) => {
    const { message, history } = req.body ?? {};
    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const safeHistory: ChatTurn[] = Array.isArray(history)
      ? history
          .filter(
            (h): h is ChatTurn =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string'
          )
          .slice(-8)
      : [];

    try {
      const reply = await askSafetyAssistant(message.trim().slice(0, 1000), safeHistory);
      res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI assistant error';
      if (msg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured in Settings > Secrets. Add your Gemini API key to activate the AI Campus Safety Assistant.',
        });
        return;
      }
      res.status(500).json({ error: `AI Campus Safety Assistant unavailable: ${msg}` });
    }
  });

  // Analytics (Role-scoped)
  app.get('/api/analytics', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isPrivileged = ['security', 'medical', 'warden', 'admin'].includes(req.user!.role);

    const sosList = isPrivileged
      ? db.emergency_requests
      : db.emergency_requests.filter((r) => r.userId === req.user!.id);
    const incList = isPrivileged
      ? db.incident_reports
      : db.incident_reports.filter((i) => i.userId === req.user!.id);
    const repList = isPrivileged
      ? db.emergency_reports
      : db.emergency_reports.filter((r) => r.userId === req.user!.id);

    const buildingCounts = db.buildings.map((b) => ({
      building: b.code,
      name: b.name.replace(' (Sample Layout)', ''),
      incidents:
        incList.filter((i) => i.buildingId === b.id).length +
        repList.filter((r) => r.buildingId === b.id).length,
      sos: sosList.filter((s) => s.buildingId === b.id).length,
    }));

    const categoryMap = new Map<string, number>();
    for (const inc of incList) {
      categoryMap.set(inc.category, (categoryMap.get(inc.category) || 0) + 1);
    }
    for (const rep of repList) {
      categoryMap.set(rep.emergencyCategory, (categoryMap.get(rep.emergencyCategory) || 0) + 1);
    }
    const byCategory = Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    const monthMap = new Map<string, { month: string; incidents: number; sos: number }>();
    const addMonth = (iso: string, field: 'incidents' | 'sos') => {
      const key = iso.slice(0, 7);
      const curr = monthMap.get(key) || { month: key, incidents: 0, sos: 0 };
      curr[field] += 1;
      monthMap.set(key, curr);
    };
    incList.forEach((i) => addMonth(i.createdAt, 'incidents'));
    repList.forEach((r) => addMonth(r.createdAt, 'incidents'));
    sosList.forEach((s) => addMonth(s.createdAt, 'sos'));
    const monthlyTrends = Array.from(monthMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const resolvedSos = sosList.filter((s) => s.status === 'Resolved' && s.resolvedAt);
    const avgResponseMinutes =
      resolvedSos.length > 0
        ? Number(
            (
              resolvedSos.reduce(
                (acc, s) =>
                  acc +
                  Math.max(
                    0.5,
                    (new Date(s.resolvedAt!).getTime() - new Date(s.createdAt).getTime()) / 60000
                  ),
                0
              ) / resolvedSos.length
            ).toFixed(1)
          )
        : null;

    res.json({
      summary: {
        totalIncidents: incList.length + repList.length,
        totalSos: sosList.length,
        resolvedCases:
          resolvedSos.length +
          incList.filter((i) => i.status === 'Resolved' || i.status === 'Closed').length +
          repList.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length,
        pendingComplaints:
          incList.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed').length +
          repList.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length,
        averageResponseMinutes: avgResponseMinutes,
      },
      buildingCounts,
      byCategory,
      monthlyTrends,
    });
  });

  // Admin: User & Role Management
  app.get('/api/admin/users', requireAuth, requireRoles('admin'), (_req, res) => {
    const db = getDb();
    res.json({ items: db.users.map(sanitizeUser) });
  });

  app.post('/api/admin/users', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { name, email, password, role, department, phone, rollOrEmployeeId } = req.body ?? {};
    const allowedRoles: UserRole[] = ['student', 'faculty', 'security', 'medical', 'warden', 'admin'];
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !allowedRoles.includes(role) ||
      password.length < 8
    ) {
      res.status(400).json({
        error: 'Valid name, email, password (min 8 chars), and role are required.',
      });
      return;
    }
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'Email already exists.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    const user = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim().slice(0, 80),
      email: normalizedEmail,
      role: role as UserRole,
      department: typeof department === 'string' ? department.trim().slice(0, 60) : 'Campus Operations',
      phone: typeof phone === 'string' ? phone.trim().slice(0, 20) : '',
      rollOrEmployeeId:
        typeof rollOrEmployeeId === 'string' ? rollOrEmployeeId.trim().slice(0, 32) : '',
      emailVerified: true,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    db.users.unshift(user);
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'STAFF_PROVISIONED',
      'users',
      user.id,
      `Created ${user.role} account for ${user.email}`
    );
    await saveDb();
    res.status(201).json({ item: sanitizeUser(user) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { role, active, emailVerified } = req.body ?? {};
    const allowedRoles: UserRole[] = ['student', 'faculty', 'security', 'medical', 'warden', 'admin'];
    if (role && allowedRoles.includes(role)) {
      if (target.id === req.user!.id && role !== 'admin') {
        res.status(400).json({ error: 'Cannot downgrade your own active administrator role.' });
        return;
      }
      target.role = role;
    }
    if (typeof active === 'boolean') {
      if (target.id === req.user!.id && !active) {
        res.status(400).json({ error: 'Cannot deactivate your own administrator account.' });
        return;
      }
      target.active = active;
    }
    if (typeof emailVerified === 'boolean') {
      target.emailVerified = emailVerified;
    }
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'USER_ROLE_UPDATED',
      'users',
      target.id,
      `${target.email} -> role=${target.role}, active=${target.active}`
    );
    await saveDb();
    res.json({ item: sanitizeUser(target) });
  });

  // Admin: Buildings, Floors, Rooms, Locations, Contacts, Announcements, Audit Logs
  app.post('/api/admin/buildings', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { code, name, category, floorsCount, mapX, mapY, width, height, description, verifiedByAdmin } =
      req.body ?? {};
    if (typeof code !== 'string' || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Building code and name are required.' });
      return;
    }
    const db = getDb();
    const building = {
      id: `bld-${Date.now()}`,
      code: code.trim().toUpperCase().slice(0, 12),
      name: name.trim().slice(0, 100),
      category: category || 'Academic',
      floorsCount: Number(floorsCount) || 1,
      mapX: Math.min(85, Math.max(5, Number(mapX) || 50)),
      mapY: Math.min(85, Math.max(5, Number(mapY) || 50)),
      width: Math.min(40, Math.max(10, Number(width) || 20)),
      height: Math.min(30, Math.max(10, Number(height) || 16)),
      description: typeof description === 'string' ? description.trim().slice(0, 300) : '',
      isSampleLayout: !verifiedByAdmin,
      verifiedByAdmin: Boolean(verifiedByAdmin),
    };
    db.buildings.push(building);
    db.floors.push({
      id: `flr-${Date.now()}`,
      buildingId: building.id,
      level: 0,
      label: 'Ground Floor',
      isSampleLayout: !verifiedByAdmin,
    });
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'BUILDING_ADDED',
      'buildings',
      building.id,
      building.name
    );
    await saveDb();
    broadcastEvent('map_update', { building });
    res.status(201).json({ item: building });
  });

  app.patch('/api/admin/buildings/:id', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const db = getDb();
    const bld = db.buildings.find((b) => b.id === req.params.id);
    if (!bld) {
      res.status(404).json({ error: 'Building not found.' });
      return;
    }
    const { name, description, verifiedByAdmin } = req.body ?? {};
    if (typeof name === 'string' && name.trim()) bld.name = name.trim().slice(0, 100);
    if (typeof description === 'string') bld.description = description.trim().slice(0, 300);
    if (typeof verifiedByAdmin === 'boolean') {
      bld.verifiedByAdmin = verifiedByAdmin;
      bld.isSampleLayout = !verifiedByAdmin;
    }
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'BUILDING_UPDATED',
      'buildings',
      bld.id,
      `${bld.name} verified=${bld.verifiedByAdmin}`
    );
    await saveDb();
    broadcastEvent('map_update', { building: bld });
    res.json({ item: bld });
  });

  app.post('/api/admin/floors', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { buildingId, level, label, floorPlanImageUrl } = req.body ?? {};
    const db = getDb();
    if (!db.buildings.some((b) => b.id === buildingId) || typeof label !== 'string' || !label.trim()) {
      res.status(400).json({ error: 'Valid building and floor label required.' });
      return;
    }
    let safeImg: string | undefined;
    if (floorPlanImageUrl) {
      if (!isValidImageDataUrl(floorPlanImageUrl)) {
        res.status(400).json({ error: 'Floor plan image must be PNG/JPG/WEBP under 500KB.' });
        return;
      }
      safeImg = floorPlanImageUrl;
    }
    const floor = {
      id: `flr-${Date.now()}`,
      buildingId,
      level: Number(level) || 0,
      label: label.trim().slice(0, 60),
      floorPlanImageUrl: safeImg,
      isSampleLayout: !safeImg,
    };
    db.floors.push(floor);
    await saveDb();
    broadcastEvent('map_update', { floor });
    res.status(201).json({ item: floor });
  });

  app.patch('/api/admin/floors/:id', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const db = getDb();
    const flr = db.floors.find((f) => f.id === req.params.id);
    if (!flr) {
      res.status(404).json({ error: 'Floor not found.' });
      return;
    }
    const { floorPlanImageUrl, label } = req.body ?? {};
    if (typeof label === 'string' && label.trim()) flr.label = label.trim().slice(0, 60);
    if (floorPlanImageUrl) {
      if (!isValidImageDataUrl(floorPlanImageUrl)) {
        res.status(400).json({ error: 'Floor plan image must be PNG/JPG/WEBP under 500KB.' });
        return;
      }
      flr.floorPlanImageUrl = floorPlanImageUrl;
      flr.isSampleLayout = false;
    }
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'FLOOR_PLAN_UPDATED',
      'floors',
      flr.id,
      flr.label
    );
    await saveDb();
    broadcastEvent('map_update', { floor: flr });
    res.json({ item: flr });
  });

  app.post('/api/admin/rooms', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { buildingId, floorId, name, roomType, mapX, mapY } = req.body ?? {};
    const db = getDb();
    if (!db.buildings.some((b) => b.id === buildingId) || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Building and room name are required.' });
      return;
    }
    const room = {
      id: `rm-${Date.now()}`,
      buildingId,
      floorId: typeof floorId === 'string' ? floorId : '',
      name: name.trim().slice(0, 80),
      roomType: roomType || 'Classroom',
      mapX: Math.min(95, Math.max(5, Number(mapX) || 50)),
      mapY: Math.min(95, Math.max(5, Number(mapY) || 50)),
      isSampleLayout: false,
    };
    db.rooms.push(room);
    await saveDb();
    broadcastEvent('map_update', { room });
    res.status(201).json({ item: room });
  });

  app.post('/api/admin/locations', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { name, category, buildingId, floorLabel, mapX, mapY, description, isEmergencyPoint } =
      req.body ?? {};
    const db = getDb();
    const bld = db.buildings.find((b) => b.id === buildingId);
    if (!bld || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Valid building and marker name are required.' });
      return;
    }
    const loc = {
      id: `loc-${Date.now()}`,
      name: name.trim().slice(0, 100),
      category: category || 'academic',
      buildingId: bld.id,
      floorId: '',
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Floor',
      mapX: Math.min(95, Math.max(5, Number(mapX) || bld.mapX + 5)),
      mapY: Math.min(95, Math.max(5, Number(mapY) || bld.mapY + 5)),
      description: typeof description === 'string' ? description.trim().slice(0, 240) : '',
      isEmergencyPoint: Boolean(isEmergencyPoint),
      isSampleLayout: false,
    };
    db.campus_locations.push(loc);
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'LOCATION_ADDED',
      'campus_locations',
      loc.id,
      loc.name
    );
    await saveDb();
    broadcastEvent('map_update', { location: loc });
    res.status(201).json({ item: loc });
  });

  app.post('/api/admin/contacts', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { name, roleTitle, unit, phone, extension, availability, location } = req.body ?? {};
    if (typeof name !== 'string' || typeof phone !== 'string' || !name.trim() || !phone.trim()) {
      res.status(400).json({ error: 'Contact name and phone number are required.' });
      return;
    }
    const db = getDb();
    const contact = {
      id: `cnt-${Date.now()}`,
      name: name.trim().slice(0, 100),
      roleTitle: typeof roleTitle === 'string' ? roleTitle.trim().slice(0, 80) : 'Safety Officer',
      unit: unit || 'Security Control',
      phone: phone.trim().slice(0, 60),
      extension: typeof extension === 'string' ? extension.trim().slice(0, 20) : '',
      availability: typeof availability === 'string' ? availability.trim().slice(0, 60) : '24/7 Duty',
      location: typeof location === 'string' ? location.trim().slice(0, 100) : 'NIET Campus',
      isSampleContact: false,
    };
    db.security_staff.unshift(contact);
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'CONTACT_ADDED',
      'security_staff',
      contact.id,
      `${contact.name} (${contact.unit})`
    );
    await saveDb();
    res.status(201).json({ item: contact });
  });

  app.patch('/api/admin/contacts/:id', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const db = getDb();
    const contact = db.security_staff.find((c) => c.id === req.params.id);
    if (!contact) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    const { name, phone, extension, availability, location } = req.body ?? {};
    if (typeof name === 'string' && name.trim()) contact.name = name.trim().slice(0, 100);
    if (typeof phone === 'string' && phone.trim()) contact.phone = phone.trim().slice(0, 60);
    if (typeof extension === 'string') contact.extension = extension.trim().slice(0, 20);
    if (typeof availability === 'string') contact.availability = availability.trim().slice(0, 60);
    if (typeof location === 'string') contact.location = location.trim().slice(0, 100);
    contact.isSampleContact = false;
    await saveDb();
    res.json({ item: contact });
  });

  app.post('/api/admin/announcements', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const { title, body, category, priority } = req.body ?? {};
    if (typeof title !== 'string' || typeof body !== 'string' || !title.trim() || !body.trim()) {
      res.status(400).json({ error: 'Announcement title and message body are required.' });
      return;
    }
    const db = getDb();
    const announcement = {
      id: `ann-${Date.now()}`,
      title: title.trim().slice(0, 140),
      body: body.trim().slice(0, 1000),
      category: category || 'Safety Advisory',
      priority: priority || 'Normal',
      publishedBy: req.user!.name,
      createdAt: new Date().toISOString(),
    };
    db.announcements.unshift(announcement);
    createNotification(
      ['student', 'faculty', 'security', 'medical', 'warden', 'admin'],
      'announcement',
      announcement.title,
      announcement.body,
      announcement.id
    );
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'ANNOUNCEMENT_PUBLISHED',
      'announcements',
      announcement.id,
      announcement.title
    );
    await saveDb();
    broadcastEvent('announcement', announcement);
    res.status(201).json({ item: announcement });
  });

  app.get('/api/admin/audit-logs', requireAuth, requireRoles('admin'), (_req, res) => {
    const db = getDb();
    res.json({ items: db.audit_logs });
  });

  app.get('/api/admin/export', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
    const db = getDb();
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'REPORTS_EXPORTED',
      'system',
      'export',
      'Exported authorized campus emergency and incident ledger.'
    );
    res.json({
      exportedAt: new Date().toISOString(),
      exportedBy: req.user!.email,
      emergency_requests: db.emergency_requests,
      emergency_reports: db.emergency_reports.map(sanitizeReportForAuthorized),
      incident_reports: db.incident_reports,
      medical_requests: db.medical_requests,
      visitor_records: db.visitor_records,
    });
  });

  // =========================================================
  // NIET Campus Authorities Directory (Verified Public + Admin CRUD)
  // =========================================================
  app.get('/api/authorities', (_req, res) => {
    const db = getDb();
    const verified = db.authorities_directory.filter((a) => a.verified && a.active);
    const pendingVerificationCount = db.authorities_directory.filter((a) => !a.verified && a.active).length;
    res.json({ items: verified, pendingVerificationCount });
  });

  app.get('/api/admin/authorities', requireAuth, requireRoles('admin'), (_req, res) => {
    const db = getDb();
    res.json({ items: db.authorities_directory });
  });

  app.post('/api/admin/authorities', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const {
      officialName,
      designation,
      category,
      department,
      phone,
      email,
      officeLocation,
      availability,
      verified,
      active,
    } = req.body ?? {};

    const allowedCats: AuthorityCategory[] = [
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

    if (
      typeof officialName !== 'string' ||
      officialName.trim().length < 2 ||
      typeof designation !== 'string' ||
      designation.trim().length < 2 ||
      !allowedCats.includes(category) ||
      typeof phone !== 'string' ||
      phone.trim().length < 3 ||
      typeof email !== 'string' ||
      !email.includes('@')
    ) {
      res.status(400).json({
        error: 'Official name, designation, valid category, official phone, and official email are required.',
      });
      return;
    }

    const db = getDb();
    const now = new Date().toISOString();
    const isVerified = Boolean(verified);
    const item: AuthorityProfile = {
      id: `auth-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      officialName: officialName.trim().slice(0, 120),
      designation: designation.trim().slice(0, 100),
      category,
      department: typeof department === 'string' && department.trim() ? department.trim().slice(0, 100) : 'NIET Greater Noida',
      phone: phone.trim().slice(0, 40),
      email: email.trim().slice(0, 120),
      officeLocation: typeof officeLocation === 'string' && officeLocation.trim() ? officeLocation.trim().slice(0, 140) : 'NIET Greater Noida Campus',
      availability: typeof availability === 'string' && availability.trim() ? availability.trim().slice(0, 80) : 'Mon–Sat · 09:00 AM – 05:00 PM',
      verified: isVerified,
      active: active !== false,
      isOfficialPlaceholder: false,
      verifiedBy: isVerified ? req.user!.name : undefined,
      verifiedAt: isVerified ? now : undefined,
      updatedAt: now,
    };

    db.authorities_directory.unshift(item);
    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'AUTHORITY_ADDED',
      'authorities_directory',
      item.id,
      `${item.officialName} (${item.designation}) · verified=${item.verified}`
    );
    await saveDb();
    broadcastEvent('directory_update', { id: item.id });
    res.status(201).json({ item });
  });

  app.patch('/api/admin/authorities/:id', requireAuth, requireRoles('admin'), async (req: AuthedRequest, res) => {
    const db = getDb();
    const item = db.authorities_directory.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Authority profile not found.' });
      return;
    }

    const {
      officialName,
      designation,
      category,
      department,
      phone,
      email,
      officeLocation,
      availability,
      verified,
      active,
    } = req.body ?? {};

    const allowedCats: AuthorityCategory[] = [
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

    if (typeof officialName === 'string' && officialName.trim().length >= 2) {
      item.officialName = officialName.trim().slice(0, 120);
    }
    if (typeof designation === 'string' && designation.trim().length >= 2) {
      item.designation = designation.trim().slice(0, 100);
    }
    if (allowedCats.includes(category)) {
      item.category = category;
    }
    if (typeof department === 'string' && department.trim()) {
      item.department = department.trim().slice(0, 100);
    }
    if (typeof phone === 'string' && phone.trim().length >= 3) {
      item.phone = phone.trim().slice(0, 40);
    }
    if (typeof email === 'string' && email.includes('@')) {
      item.email = email.trim().slice(0, 120);
    }
    if (typeof officeLocation === 'string' && officeLocation.trim()) {
      item.officeLocation = officeLocation.trim().slice(0, 140);
    }
    if (typeof availability === 'string' && availability.trim()) {
      item.availability = availability.trim().slice(0, 80);
    }
    if (typeof verified === 'boolean') {
      item.verified = verified;
      if (verified) {
        item.isOfficialPlaceholder = false;
        item.verifiedBy = req.user!.name;
        item.verifiedAt = new Date().toISOString();
      }
    }
    if (typeof active === 'boolean') {
      item.active = active;
    }
    item.updatedAt = new Date().toISOString();

    recordAudit(
      { id: req.user!.id, email: req.user!.email, role: 'admin' },
      'AUTHORITY_UPDATED',
      'authorities_directory',
      item.id,
      `${item.officialName} · verified=${item.verified}, active=${item.active}`
    );
    await saveDb();
    broadcastEvent('directory_update', { id: item.id });
    res.json({ item });
  });

  // =========================================================
  // Quick Emergency Call System (Masked Public + Reveal + Admin CRUD)
  // =========================================================
  app.get('/api/quick-contacts', (_req, res) => {
    const db = getDb();
    const items = db.quick_emergency_contacts
      .filter((c) => c.active)
      .map(toPublicQuickContact);
    res.json({ items });
  });

  app.post('/api/quick-contacts/:id/reveal', (req, res) => {
    const db = getDb();
    const contact = db.quick_emergency_contacts.find(
      (c) => c.id === req.params.id && c.active
    );
    if (!contact || !contact.verified || contact.phone.trim().length < 3) {
      res.status(404).json({ error: 'Contact information will be updated soon.' });
      return;
    }
    const telUri = formatTelUri(contact.phone);
    if (!telUri) {
      res.status(404).json({ error: 'Contact information will be updated soon.' });
      return;
    }
    res.json({
      id: contact.id,
      phone: contact.phone.trim(),
      telUri,
      officialName: contact.officialName,
      email: contact.email,
    });
  });

  app.get('/api/admin/quick-contacts', requireAuth, requireRoles('admin'), (_req, res) => {
    const db = getDb();
    res.json({ items: db.quick_emergency_contacts });
  });

  app.post(
    '/api/admin/quick-contacts',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthedRequest, res) => {
      const {
        categoryGroup,
        departmentName,
        academicDepartment,
        officialName,
        designation,
        phone,
        email,
        officeLocation,
        availability,
        verified,
        active,
      } = req.body ?? {};

      const allowedGroups: QuickCallCategoryGroup[] = [
        'STUDENT SAFETY',
        'WOMEN SAFETY',
        'CAMPUS EMERGENCY',
        'COLLEGE ADMINISTRATION',
      ];
      if (
        !allowedGroups.includes(categoryGroup) ||
        typeof departmentName !== 'string' ||
        departmentName.trim().length < 2
      ) {
        res.status(400).json({
          error: 'Valid category group and department name are required.',
        });
        return;
      }

      const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 40) : '';
      if (cleanPhone && !/^[0-9+\-\s()]{3,40}$/.test(cleanPhone)) {
        res.status(400).json({ error: 'Invalid phone number format.' });
        return;
      }
      if (verified === true && cleanPhone.length < 3) {
        res.status(400).json({
          error: 'An official phone number is required before marking a contact as Verified.',
        });
        return;
      }

      const db = getDb();
      const now = new Date().toISOString();
      const isVerified = Boolean(verified && cleanPhone.length >= 3);
      const item: QuickEmergencyContact = {
        id: `qc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        categoryGroup,
        departmentName: departmentName.trim().slice(0, 120),
        academicDepartment:
          typeof academicDepartment === 'string' && academicDepartment.trim()
            ? academicDepartment.trim().slice(0, 120)
            : undefined,
        officialName:
          typeof officialName === 'string' && officialName.trim()
            ? officialName.trim().slice(0, 120)
            : undefined,
        designation:
          typeof designation === 'string' && designation.trim()
            ? designation.trim().slice(0, 120)
            : undefined,
        phone: cleanPhone,
        email:
          typeof email === 'string' && email.includes('@')
            ? email.trim().slice(0, 120)
            : undefined,
        officeLocation:
          typeof officeLocation === 'string' && officeLocation.trim()
            ? officeLocation.trim().slice(0, 140)
            : 'NIET Greater Noida Campus',
        availability:
          typeof availability === 'string' && availability.trim()
            ? availability.trim().slice(0, 80)
            : '24/7 Campus Desk',
        verified: isVerified,
        active: active !== false,
        verifiedBy: isVerified ? req.user!.name : undefined,
        verifiedAt: isVerified ? now : undefined,
        updatedAt: now,
      };

      db.quick_emergency_contacts.unshift(item);
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: 'admin' },
        'QUICK_CONTACT_ADDED',
        'quick_emergency_contacts',
        item.id,
        `${item.categoryGroup} -> ${item.departmentName}${
          item.academicDepartment ? ` (${item.academicDepartment})` : ''
        } · verified=${item.verified}`
      );
      await saveDb();
      broadcastEvent('directory_update', { id: item.id });
      res.status(201).json({ item });
    }
  );

  app.patch(
    '/api/admin/quick-contacts/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const item = db.quick_emergency_contacts.find((c) => c.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Emergency contact not found.' });
        return;
      }

      const {
        categoryGroup,
        departmentName,
        academicDepartment,
        officialName,
        designation,
        phone,
        email,
        officeLocation,
        availability,
        verified,
        active,
      } = req.body ?? {};

      const allowedGroups: QuickCallCategoryGroup[] = [
        'STUDENT SAFETY',
        'WOMEN SAFETY',
        'CAMPUS EMERGENCY',
        'COLLEGE ADMINISTRATION',
      ];
      if (allowedGroups.includes(categoryGroup)) {
        item.categoryGroup = categoryGroup;
      }
      if (typeof departmentName === 'string' && departmentName.trim().length >= 2) {
        item.departmentName = departmentName.trim().slice(0, 120);
      }
      if (typeof academicDepartment === 'string') {
        item.academicDepartment = academicDepartment.trim()
          ? academicDepartment.trim().slice(0, 120)
          : undefined;
      }
      if (typeof officialName === 'string') {
        item.officialName = officialName.trim() ? officialName.trim().slice(0, 120) : undefined;
      }
      if (typeof designation === 'string') {
        item.designation = designation.trim() ? designation.trim().slice(0, 120) : undefined;
      }
      if (typeof phone === 'string') {
        const cleanPhone = phone.trim().slice(0, 40);
        if (cleanPhone && !/^[0-9+\-\s()]{3,40}$/.test(cleanPhone)) {
          res.status(400).json({ error: 'Invalid phone number format.' });
          return;
        }
        item.phone = cleanPhone;
        if (!cleanPhone) {
          item.verified = false;
        }
      }
      if (typeof email === 'string') {
        item.email = email.includes('@') ? email.trim().slice(0, 120) : undefined;
      }
      if (typeof officeLocation === 'string' && officeLocation.trim()) {
        item.officeLocation = officeLocation.trim().slice(0, 140);
      }
      if (typeof availability === 'string' && availability.trim()) {
        item.availability = availability.trim().slice(0, 80);
      }
      if (typeof verified === 'boolean') {
        if (verified && item.phone.trim().length < 3) {
          res.status(400).json({
            error: 'An official phone number is required before marking a contact as Verified.',
          });
          return;
        }
        item.verified = verified;
        if (verified) {
          item.verifiedBy = req.user!.name;
          item.verifiedAt = new Date().toISOString();
        }
      }
      if (typeof active === 'boolean') {
        item.active = active;
      }
      item.updatedAt = new Date().toISOString();

      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: 'admin' },
        'QUICK_CONTACT_UPDATED',
        'quick_emergency_contacts',
        item.id,
        `${item.departmentName} · verified=${item.verified}, active=${item.active}`
      );
      await saveDb();
      broadcastEvent('directory_update', { id: item.id });
      res.json({ item });
    }
  );

  app.delete(
    '/api/admin/quick-contacts/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const idx = db.quick_emergency_contacts.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Emergency contact not found.' });
        return;
      }
      const [removed] = db.quick_emergency_contacts.splice(idx, 1);
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: 'admin' },
        'QUICK_CONTACT_DELETED',
        'quick_emergency_contacts',
        removed.id,
        `Removed ${removed.categoryGroup} -> ${removed.departmentName}`
      );
      await saveDb();
      broadcastEvent('directory_update', { id: removed.id });
      res.json({ ok: true });
    }
  );

  // =========================================================
  // Emergency Reporting System (Consent + PII Protection + PIN Tracking)
  // =========================================================
  app.get('/api/emergency-reports', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const isAuthorizedStaff = ['admin', 'security', 'medical', 'warden'].includes(req.user!.role);
    const list = isAuthorizedStaff
      ? db.emergency_reports
      : db.emergency_reports.filter((r) => r.userId === req.user!.id);
    res.json({ items: list.map(sanitizeReportForAuthorized) });
  });

  app.get('/api/emergency-reports/track', optionalAuth, (req: AuthedRequest, res) => {
    const reportCode = typeof req.query.reportCode === 'string' ? req.query.reportCode.trim().toUpperCase() : '';
    const pin = typeof req.query.pin === 'string' ? req.query.pin.trim().toUpperCase() : '';
    if (!reportCode) {
      res.status(400).json({ error: 'Report ID is required.' });
      return;
    }

    const db = getDb();
    const report = db.emergency_reports.find((r) => r.reportCode.toUpperCase() === reportCode);
    if (!report) {
      res.status(404).json({ error: 'Report ID not found.' });
      return;
    }

    const isAuthorized =
      Boolean(req.user && ['admin', 'security', 'medical', 'warden'].includes(req.user.role)) ||
      Boolean(req.user && report.userId && report.userId === req.user.id);

    if (isAuthorized) {
      res.json({ item: sanitizeReportForAuthorized(report) });
      return;
    }

    if (!pin || !report.trackingPinHash) {
      res.status(403).json({ error: 'Tracking PIN is required to view report status.' });
      return;
    }

    const incomingHash = Buffer.from(hashPin(pin));
    const storedHash = Buffer.from(report.trackingPinHash);
    if (incomingHash.length !== storedHash.length || !crypto.timingSafeEqual(incomingHash, storedHash)) {
      res.status(403).json({ error: 'Invalid Report ID or Tracking PIN.' });
      return;
    }

    res.json({ item: sanitizeReportForTracking(report) });
  });

  app.post('/api/emergency-reports', optionalAuth, async (req: AuthedRequest, res) => {
    const {
      studentName,
      enrollmentNumber,
      department,
      emergencyCategory,
      incidentLocation,
      buildingId,
      description,
      contactNumber,
      photoDataUrl,
      consentAccepted,
    } = req.body ?? {};

    const allowedCats: EmergencyReportCategory[] = [
      'Medical Emergency',
      'Fire & Hazard',
      'Security Threat',
      'Harassment / Women Safety',
      'Anti-Ragging',
      'Accident / Injury',
      'Hostel Emergency',
      'Other Emergency',
    ];

    if (consentAccepted !== true) {
      res.status(400).json({
        error: 'Please accept the privacy and emergency response consent notice before submitting.',
      });
      return;
    }
    if (typeof studentName !== 'string' || studentName.trim().length < 2) {
      res.status(400).json({ error: 'Student name is required.' });
      return;
    }
    if (typeof department !== 'string' || department.trim().length < 2) {
      res.status(400).json({ error: 'Department is required.' });
      return;
    }
    if (!allowedCats.includes(emergencyCategory)) {
      res.status(400).json({ error: 'Valid emergency category is required.' });
      return;
    }
    if (typeof incidentLocation !== 'string' || incidentLocation.trim().length < 3) {
      res.status(400).json({ error: 'Incident location on campus is required.' });
      return;
    }
    if (typeof description !== 'string' || description.trim().length < 10) {
      res.status(400).json({ error: 'Please describe the emergency incident (at least 10 characters).' });
      return;
    }
    const cleanPhone = typeof contactNumber === 'string' ? contactNumber.trim() : '';
    if (!/^[0-9+\-\s()]{7,18}$/.test(cleanPhone)) {
      res.status(400).json({ error: 'Valid contact phone number is required.' });
      return;
    }

    let safePhoto: string | undefined;
    if (photoDataUrl) {
      if (!isValidImageDataUrl(photoDataUrl)) {
        res.status(400).json({ error: 'Invalid photo format or exceeds 500KB limit.' });
        return;
      }
      safePhoto = photoDataUrl;
    }

    const db = getDb();
    const now = new Date().toISOString();
    const reportCode = `NIET-REP-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const trackingPin = crypto.randomBytes(3).toString('hex').toUpperCase();

    const notifyRoles: UserRole[] =
      emergencyCategory === 'Medical Emergency'
        ? ['medical', 'security', 'admin']
        : emergencyCategory === 'Hostel Emergency'
        ? ['warden', 'security', 'admin']
        : ['security', 'admin', 'warden', 'medical'];
    const responders = db.users.filter((u) => u.active && notifyRoles.includes(u.role));

    const highPriority: EmergencyReportCategory[] = [
      'Medical Emergency',
      'Fire & Hazard',
      'Security Threat',
      'Harassment / Women Safety',
      'Anti-Ragging',
    ];
    const priority = highPriority.includes(emergencyCategory) ? 'High' : 'Medium';

    const report: EmergencyIncidentReport = {
      id: `er-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reportCode,
      trackingPinHash: hashPin(trackingPin),
      userId: req.user?.id,
      studentName: studentName.trim().slice(0, 80),
      enrollmentNumber:
        typeof enrollmentNumber === 'string' && enrollmentNumber.trim()
          ? enrollmentNumber.trim().slice(0, 32)
          : undefined,
      department: department.trim().slice(0, 80),
      emergencyCategory,
      incidentLocation: incidentLocation.trim().slice(0, 160),
      buildingId: typeof buildingId === 'string' && buildingId.trim() ? buildingId.trim() : undefined,
      description: description.trim().slice(0, 2000),
      contactNumber: cleanPhone.slice(0, 20),
      photoDataUrl: safePhoto,
      consentAccepted: true,
      consentTimestamp: now,
      status: 'New',
      priority,
      notifiedTeamCount: responders.length,
      timeline: [
        {
          status: 'New',
          actorName: studentName.trim().slice(0, 80),
          actorRole: req.user?.role || 'student',
          note: `Emergency report ${reportCode} submitted for ${emergencyCategory} at ${incidentLocation.trim().slice(0, 80)}.`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.emergency_reports.unshift(report);
    createNotification(
      notifyRoles,
      'incident',
      `Emergency Report ${reportCode}: ${emergencyCategory}`,
      `Location: ${report.incidentLocation} · Department: ${report.department}.`,
      report.id
    );
    recordAudit(
      {
        id: req.user?.id || 'student-portal',
        email: req.user?.email || 'student-portal@niet.co.in',
        role: req.user?.role || 'student',
      },
      'EMERGENCY_REPORT_SUBMITTED',
      'emergency_reports',
      report.id,
      `${reportCode} (${emergencyCategory}) at ${report.incidentLocation}`
    );
    await saveDb();

    broadcastEvent(
      'emergency_report_update',
      sanitizeReportForAuthorized(report),
      notifyRoles,
      req.user?.id
    );

    res.status(201).json({
      item: sanitizeReportForAuthorized(report),
      trackingPin,
    });
  });

  app.patch(
    '/api/admin/emergency-reports/:id',
    requireAuth,
    requireRoles('admin', 'security', 'medical', 'warden'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const report = db.emergency_reports.find((r) => r.id === req.params.id);
      if (!report) {
        res.status(404).json({ error: 'Emergency report not found.' });
        return;
      }

      const { status, priority, assignedStaffId, note } = req.body ?? {};
      const allowedStatuses: EmergencyReportStatus[] = [
        'New',
        'Under Review',
        'Assigned',
        'In Progress',
        'Resolved',
        'Closed',
      ];
      if (status && allowedStatuses.includes(status)) {
        report.status = status;
      }
      if (priority && ['Low', 'Medium', 'High', 'Critical'].includes(priority)) {
        report.priority = priority;
      }
      if (typeof assignedStaffId === 'string' && assignedStaffId) {
        const staff = db.users.find((u) => u.id === assignedStaffId && u.active);
        if (staff) {
          report.assignedStaffId = staff.id;
          report.assignedStaffName = staff.name;
          if (report.status === 'New' || report.status === 'Under Review') {
            report.status = 'Assigned';
          }
        }
      }

      const now = new Date().toISOString();
      report.updatedAt = now;
      report.timeline.push({
        status: report.status,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        note:
          typeof note === 'string' && note.trim()
            ? note.trim().slice(0, 300)
            : `Updated report status to ${report.status}${
                report.assignedStaffName ? ` · Assigned: ${report.assignedStaffName}` : ''
              }.`,
        timestamp: now,
      });

      createNotification(
        ['admin', 'security'],
        'incident',
        `Report ${report.reportCode}: ${report.status}`,
        `Updated by ${req.user!.name} (${req.user!.role}).`,
        report.id,
        report.userId
      );
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'EMERGENCY_REPORT_UPDATED',
        'emergency_reports',
        report.id,
        `${report.reportCode} -> ${report.status}`
      );
      await saveDb();

      const sanitized = sanitizeReportForAuthorized(report);
      broadcastEvent(
        'emergency_report_update',
        sanitized,
        ['admin', 'security', 'medical', 'warden'],
        report.userId
      );
      res.json({ item: sanitized });
    }
  );

  // Quick Floating SOS Submission (works across all pages for both authenticated users & public visitors)
  app.post('/api/sos/quick', optionalAuth, async (req: AuthedRequest, res) => {
    const {
      category,
      buildingId,
      locationText,
      floorLabel,
      locationNote,
      reporterName,
      contactNumber,
      coordinates,
      consentAccepted,
    } = req.body ?? {};

    const allowedCategories: EmergencyCategory[] = [
      'Medical Emergency',
      'Personal Safety',
      'Accident',
      'Fire Emergency',
      'Security Assistance',
      'Other Emergency',
    ];
    if (!allowedCategories.includes(category)) {
      res.status(400).json({ error: 'Valid emergency category is required.' });
      return;
    }
    if (consentAccepted !== true) {
      res.status(400).json({ error: 'Consent confirmation is required before submitting SOS.' });
      return;
    }

    const db = getDb();
    const building = typeof buildingId === 'string' ? db.buildings.find((b) => b.id === buildingId) : undefined;
    const resolvedLocation =
      typeof locationText === 'string' && locationText.trim()
        ? locationText.trim().slice(0, 140)
        : building?.name || 'NIET Greater Noida Campus';

    const responderRoles: UserRole[] =
      category === 'Medical Emergency'
        ? ['security', 'medical', 'admin']
        : ['security', 'admin', 'warden', 'medical'];
    const registeredResponders = db.users.filter(
      (u) => u.active && responderRoles.includes(u.role)
    );

    const now = new Date().toISOString();
    const emergencyCode = `SOS-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
    const deliveryStatus: 'delivered' | 'pending' =
      registeredResponders.length > 0 ? 'delivered' : 'pending';
    const deliveryDetail =
      registeredResponders.length > 0
        ? `Dispatched to ${registeredResponders.length} authorized campus responder account(s).`
        : 'Saved in server dispatch queue, but 0 staff responder accounts are currently online. Please call 112 or NIET Security directly using the Call Now button.';

    const displayName =
      req.user?.name ||
      (typeof reporterName === 'string' && reporterName.trim() ? reporterName.trim().slice(0, 80) : 'Campus Reporter');
    const privatePhone =
      req.user?.phone ||
      (typeof contactNumber === 'string' && contactNumber.trim() ? contactNumber.trim().slice(0, 20) : 'Not provided');

    const sos: EmergencyRequest = {
      id: `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      emergencyCode,
      userId: req.user?.id || 'guest-sos',
      userName: displayName,
      userRole: req.user?.role || 'student',
      userPhone: privatePhone,
      category,
      buildingId: building?.id || 'campus-wide',
      buildingName: resolvedLocation,
      floorLabel: typeof floorLabel === 'string' && floorLabel.trim() ? floorLabel.trim().slice(0, 60) : 'Ground Level',
      locationNote: typeof locationNote === 'string' ? locationNote.trim().slice(0, 240) : '',
      coordinates:
        coordinates && typeof coordinates.lat === 'number' && typeof coordinates.lng === 'number'
          ? {
              lat: coordinates.lat,
              lng: coordinates.lng,
              accuracy: typeof coordinates.accuracy === 'number' ? coordinates.accuracy : undefined,
            }
          : undefined,
      status: registeredResponders.length > 0 ? 'Pending' : 'Submitted',
      escalated: false,
      deliveryReceipt: {
        notifiedResponders: registeredResponders.length,
        deliveryStatus,
        detail: deliveryDetail,
      },
      timeline: [
        {
          status: 'Submitted',
          actorName: displayName,
          actorRole: req.user?.role || 'student',
          note: `Quick SOS triggered for ${category} at ${resolvedLocation}.`,
          timestamp: now,
        },
      ],
      notes: '',
      createdAt: now,
      updatedAt: now,
    };

    db.emergency_requests.unshift(sos);
    createNotification(
      responderRoles,
      'sos',
      `SOS Alert ${emergencyCode}: ${category}`,
      `Location: ${resolvedLocation} (${sos.floorLabel}).`,
      sos.id
    );
    recordAudit(
      {
        id: req.user?.id || 'quick-sos',
        email: req.user?.email || 'quick-sos@niet.co.in',
        role: req.user?.role || 'student',
      },
      'QUICK_SOS_CREATED',
      'emergency_requests',
      sos.id,
      `${emergencyCode} (${category}) at ${resolvedLocation}`
    );
    await saveDb();

    broadcastEvent('sos_update', sos, responderRoles, req.user?.id);
    // Return non-PII confirmation receipt
    res.status(201).json({
      item: {
        id: sos.id,
        emergencyCode: sos.emergencyCode,
        category: sos.category,
        buildingName: sos.buildingName,
        floorLabel: sos.floorLabel,
        status: sos.status,
        deliveryReceipt: sos.deliveryReceipt,
        createdAt: sos.createdAt,
      },
    });
  });

  // Campus Emergency SOS Broadcast & Device Notification API
  app.get('/api/campus-sos/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    campusSosClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      campusSosClients.delete(res);
    });
  });

  app.get('/api/campus-sos/status', (_req, res) => {
    const db = getDb();
    res.json({
      items: db.campus_sos_broadcasts.slice(0, 25).map(sanitizeCampusBroadcast),
      registeredDevicesCount: db.security_devices.filter((d) => d.permissionState === 'granted').length,
      liveConnectedClients: sseClients.size + campusSosClients.size,
    });
  });

  app.get(
    '/api/campus-sos/devices',
    requireAuth,
    requireRoles('admin', 'security', 'medical', 'warden'),
    (_req, res) => {
      const db = getDb();
      res.json({ items: db.security_devices });
    }
  );

  app.post(
    '/api/campus-sos/devices',
    requireAuth,
    requireRoles('admin', 'security', 'medical', 'warden'),
    async (req: AuthedRequest, res) => {
      const { deviceLabel, permissionState } = req.body ?? {};
      const safePerm: 'granted' | 'default' | 'denied' =
        permissionState === 'granted' || permissionState === 'denied' ? permissionState : 'default';
      const label =
        typeof deviceLabel === 'string' && deviceLabel.trim()
          ? deviceLabel.trim().slice(0, 80)
          : `${req.user!.role.toUpperCase()} Device`;

      const db = getDb();
      const existing = db.security_devices.find(
        (d) => d.userId === req.user!.id && d.deviceLabel === label
      );
      const now = new Date().toISOString();
      if (existing) {
        existing.permissionState = safePerm;
        existing.registeredAt = now;
      } else {
        const device: RegisteredSecurityDevice = {
          id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: req.user!.id,
          userName: req.user!.name,
          role: req.user!.role,
          deviceLabel: label,
          permissionState: safePerm,
          registeredAt: now,
        };
        db.security_devices.unshift(device);
      }
      await saveDb();
      res.status(201).json({ items: db.security_devices });
    }
  );

  app.post(
    '/api/campus-sos/broadcast',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthedRequest, res) => {
      const { emergencyType, buildingId, reportedLocation, note, confirmed } = req.body ?? {};
      if (confirmed !== true) {
        res.status(400).json({
          error: 'Explicit administrator confirmation is required before broadcasting.',
        });
        return;
      }

      const allowedTypes: CampusSosType[] = [
        'Fire Emergency',
        'Earthquake Alert',
        'Medical Emergency',
        'Security Emergency',
      ];
      if (typeof emergencyType !== 'string' || !allowedTypes.includes(emergencyType as CampusSosType)) {
        res.status(400).json({ error: 'Valid emergency type is required.' });
        return;
      }
      const typedEmergency = emergencyType as CampusSosType;

      const db = getDb();
      const safeBuildingId =
        typeof buildingId === 'string' && buildingId.trim() ? buildingId.trim() : 'campus-wide';

      // Prevent accidental duplicate broadcasts within 30 seconds for the same type and location
      const thirtySecondsAgoMs = Date.now() - 30_000;
      const duplicate = db.campus_sos_broadcasts.find(
        (b) =>
          b.status !== 'Resolved' &&
          b.emergencyType === typedEmergency &&
          b.buildingId === safeBuildingId &&
          new Date(b.alertTime).getTime() >= thirtySecondsAgoMs
      );
      if (duplicate) {
        res.status(409).json({
          error: `Duplicate alert prevented: ${duplicate.alertCode} (${duplicate.emergencyType}) was already broadcast within the last 30 seconds.`,
        });
        return;
      }

      const building = db.buildings.find((b) => b.id === safeBuildingId);
      const locationStr =
        typeof reportedLocation === 'string' && reportedLocation.trim()
          ? reportedLocation.trim().slice(0, 120)
          : building?.name || 'NIET Greater Noida Campus';

      const now = new Date().toISOString();
      const alertCode = `SOS-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
      const authorizedDevices = db.security_devices.filter((d) => d.permissionState === 'granted').length;
      const securityStaff = db.users.filter(
        (u) => u.active && ['admin', 'security', 'medical', 'warden'].includes(u.role)
      ).length;
      const liveConnections = sseClients.size + campusSosClients.size;
      const deliveryCount = Math.max(liveConnections, securityStaff, authorizedDevices);

      const broadcast: CampusSosBroadcast = {
        id: `csos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        alertCode,
        emergencyType: typedEmergency,
        buildingId: safeBuildingId,
        reportedLocation: locationStr,
        note: typeof note === 'string' ? note.trim().slice(0, 300) : '',
        alertTime: now,
        status: 'Active',
        triggeredById: req.user!.id,
        triggeredByName: req.user!.name,
        deliveryCount,
        externalServicesNotified: false,
      };

      db.campus_sos_broadcasts.unshift(broadcast);
      if (db.campus_sos_broadcasts.length > 100) {
        db.campus_sos_broadcasts = db.campus_sos_broadcasts.slice(0, 100);
      }

      createNotification(
        ['security', 'medical', 'warden', 'admin', 'faculty', 'student'],
        'sos',
        `${typedEmergency} (${alertCode})`,
        `Reported location: ${locationStr}. External services (101/108/112) are not automatically contacted.`,
        broadcast.id
      );

      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'CAMPUS_SOS_BROADCAST',
        'campus_sos_broadcasts',
        broadcast.id,
        `${alertCode} · ${typedEmergency} · ${locationStr}`
      );
      await saveDb();

      broadcastCampusSosUpdate('campus_sos_broadcast', broadcast);
      res.status(201).json({ item: sanitizeCampusBroadcast(broadcast) });
    }
  );

  app.patch(
    '/api/campus-sos/:id',
    requireAuth,
    requireRoles('admin', 'security', 'medical', 'warden'),
    async (req: AuthedRequest, res) => {
      const db = getDb();
      const item = db.campus_sos_broadcasts.find((b) => b.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Broadcast alert not found.' });
        return;
      }
      const { action } = req.body ?? {};
      const now = new Date().toISOString();
      if (action === 'acknowledge') {
        if (item.status === 'Active') {
          item.status = 'Acknowledged';
        }
        item.acknowledgedByName = req.user!.name;
        item.acknowledgedAt = now;
      } else if (action === 'resolve') {
        item.status = 'Resolved';
        item.resolvedByName = req.user!.name;
        item.resolvedAt = now;
      } else {
        res.status(400).json({ error: 'Action must be acknowledge or resolve.' });
        return;
      }

      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'CAMPUS_SOS_UPDATED',
        'campus_sos_broadcasts',
        item.id,
        `${item.alertCode} -> ${item.status}`
      );
      await saveDb();
      broadcastCampusSosUpdate('campus_sos_broadcast', item);
      res.json({ item: sanitizeCampusBroadcast(item) });
    }
  );

  // Vite integration in dev or static serving in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Emergency server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
