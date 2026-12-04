export type UserRole =
  | 'student'
  | 'faculty'
  | 'security'
  | 'medical'
  | 'warden'
  | 'admin';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  phone: string;
  rollOrEmployeeId: string;
  hostelName?: string;
  roomNumber?: string;
  emailVerified: boolean;
  active: boolean;
  createdAt: string;
}

export interface Building {
  id: string;
  code: string;
  name: string;
  category:
    | 'Academic'
    | 'Business School'
    | 'Computer Labs'
    | 'Library'
    | 'Canteen'
    | 'Hostel'
    | 'Medical & Security'
    | 'Assembly & Utility';
  floorsCount: number;
  mapX: number;
  mapY: number;
  width: number;
  height: number;
  description: string;
  isSampleLayout: boolean;
  verifiedByAdmin: boolean;
}

export interface Floor {
  id: string;
  buildingId: string;
  level: number;
  label: string;
  floorPlanImageUrl?: string;
  isSampleLayout: boolean;
}

export interface Room {
  id: string;
  buildingId: string;
  floorId: string;
  name: string;
  roomType:
    | 'Classroom'
    | 'Computer Lab'
    | 'Faculty Office'
    | 'Library Hall'
    | 'Medical Bay'
    | 'Security Desk'
    | 'Washroom'
    | 'Emergency Exit'
    | 'Fire Point'
    | 'Other';
  mapX: number;
  mapY: number;
  capacity?: number;
  isSampleLayout: boolean;
}

export type LocationCategory =
  | 'academic'
  | 'business_school'
  | 'classroom'
  | 'computer_lab'
  | 'library'
  | 'canteen'
  | 'hostel'
  | 'medical_room'
  | 'security_office'
  | 'parking'
  | 'washroom'
  | 'drinking_water'
  | 'emergency_exit'
  | 'fire_equipment'
  | 'assembly_point';

export interface CampusLocation {
  id: string;
  name: string;
  category: LocationCategory;
  buildingId: string;
  floorId: string;
  floorLabel: string;
  mapX: number;
  mapY: number;
  description: string;
  isEmergencyPoint: boolean;
  isSampleLayout: boolean;
  qrCode?: string;
}

export type EmergencyCategory =
  | 'Medical Emergency'
  | 'Personal Safety'
  | 'Accident'
  | 'Fire Emergency'
  | 'Security Assistance'
  | 'Other Emergency';

export type EmergencyStatus =
  | 'Submitted'
  | 'Pending'
  | 'Acknowledged'
  | 'Responding'
  | 'Resolved'
  | 'Cancelled';

export interface TimelineEntry {
  status: string;
  actorName: string;
  actorRole: string;
  note: string;
  timestamp: string;
}

export interface DeliveryReceipt {
  notifiedResponders: number;
  deliveryStatus: 'delivered' | 'pending' | 'failed';
  detail: string;
}

export interface EmergencyRequest {
  id: string;
  emergencyCode: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userPhone: string;
  category: EmergencyCategory;
  buildingId: string;
  buildingName: string;
  floorLabel: string;
  locationNote: string;
  coordinates?: { lat: number; lng: number; accuracy?: number };
  status: EmergencyStatus;
  assignedStaffId?: string;
  assignedStaffName?: string;
  escalated: boolean;
  deliveryReceipt: DeliveryReceipt;
  timeline: TimelineEntry[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export type IncidentCategory =
  | 'Ragging'
  | 'Harassment'
  | 'Theft'
  | 'Accidents'
  | 'Fire hazards'
  | 'Electrical problems'
  | 'Water problems'
  | 'Laboratory safety'
  | 'Cleanliness'
  | 'Other safety issues';

export type IncidentStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export interface IncidentReport {
  id: string;
  reportCode: string;
  userId: string;
  reporterName: string;
  isAnonymous: boolean;
  isConfidential: boolean;
  isWomenSafety: boolean;
  isAntiRagging: boolean;
  isHostelRelated: boolean;
  category: IncidentCategory;
  title: string;
  description: string;
  buildingId: string;
  buildingName: string;
  floorLabel: string;
  locationNote: string;
  photoDataUrl?: string;
  status: IncidentStatus;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  assignedStaffId?: string;
  assignedStaffName?: string;
  resolutionUpdates: TimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export type MedicalStatus =
  | 'Requested'
  | 'Dispatched'
  | 'Treating'
  | 'Completed'
  | 'Cancelled';

export interface MedicalRequest {
  id: string;
  requestCode: string;
  userId: string;
  userName: string;
  userPhone: string;
  urgency: 'Routine First-Aid' | 'Urgent Medical' | 'Ambulance Needed';
  symptoms: string;
  buildingId: string;
  buildingName: string;
  floorLabel: string;
  status: MedicalStatus;
  assignedMedicalStaffName?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  targetUserId?: string;
  targetRoles: UserRole[];
  type: 'sos' | 'incident' | 'medical' | 'announcement' | 'system';
  title: string;
  message: string;
  relatedId?: string;
  deliveryChannel: 'in_app' | 'email_pending';
  deliveryState: 'delivered' | 'pending' | 'failed';
  readBy: string[];
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'Safety Advisory' | 'Drill Notice' | 'Campus Alert' | 'Hostel Notice';
  priority: 'Normal' | 'Important' | 'Urgent';
  publishedBy: string;
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  roleTitle: string;
  unit:
    | 'Security Control'
    | 'Women Safety Cell'
    | 'Anti-Ragging Squad'
    | 'Medical Team'
    | 'Hostel Warden'
    | 'External Emergency';
  phone: string;
  extension: string;
  availability: string;
  location: string;
  isSampleContact: boolean;
}

export interface VisitorRecord {
  id: string;
  passCode: string;
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  hostName: string;
  hostelOrBuilding: string;
  status: 'Pending Approval' | 'Checked In' | 'Checked Out' | 'Denied';
  approvedBy?: string;
  entryTime?: string;
  exitTime?: string;
  createdAt: string;
}

export interface LostFoundItem {
  id: string;
  itemCode: string;
  type: 'Lost' | 'Found';
  title: string;
  category: 'ID Card / Documents' | 'Electronics' | 'Books / Bags' | 'Keys / Wallet' | 'Other';
  description: string;
  locationName: string;
  dateObserved: string;
  photoDataUrl?: string;
  reporterId: string;
  reporterName: string;
  status: 'Open' | 'Claim Pending' | 'Claimed & Verified' | 'Returned';
  claimantId?: string;
  claimantName?: string;
  claimVerificationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QrLocation {
  id: string;
  code: string;
  label: string;
  buildingId: string;
  buildingName: string;
  floorLabel: string;
  locationId?: string;
  isVerified: boolean;
  scanCount: number;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detail: string;
  createdAt: string;
}

export interface PublicStats {
  totalBuildings: number;
  verifiedQrZones: number;
  activeSosCount: number;
  resolvedCasesCount: number;
  totalIncidentsCount: number;
  pendingIncidentsCount: number;
  averageResponseMinutes: number | null;
  registeredUsersCount: number;
}

export type CampusSosType =
  | 'Fire Emergency'
  | 'Earthquake Alert'
  | 'Medical Emergency'
  | 'Security Emergency';

export interface CampusSosBroadcast {
  id: string;
  alertCode: string;
  emergencyType: CampusSosType;
  buildingId: string;
  reportedLocation: string;
  note: string;
  alertTime: string;
  status: 'Active' | 'Acknowledged' | 'Resolved';
  triggeredById: string;
  triggeredByName: string;
  deliveryCount: number;
  externalServicesNotified: false;
  acknowledgedByName?: string;
  acknowledgedAt?: string;
  resolvedByName?: string;
  resolvedAt?: string;
}

export interface RegisteredSecurityDevice {
  id: string;
  userId: string;
  userName: string;
  role: UserRole;
  deviceLabel: string;
  permissionState: 'granted' | 'default' | 'denied';
  registeredAt: string;
}

export type AuthorityCategory =
  | 'Director'
  | 'Dean Academics'
  | 'Dean Student Welfare'
  | 'Registrar'
  | 'Department HOD'
  | 'Campus Security'
  | 'Medical Room'
  | 'Anti-Ragging Committee'
  | "Women's Grievance Cell";

export interface AuthorityProfile {
  id: string;
  officialName: string;
  designation: string;
  category: AuthorityCategory;
  department: string;
  phone: string;
  email: string;
  officeLocation: string;
  availability: string;
  verified: boolean;
  active: boolean;
  isOfficialPlaceholder?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  updatedAt: string;
}

export type EmergencyReportCategory =
  | 'Medical Emergency'
  | 'Fire & Hazard'
  | 'Security Threat'
  | 'Harassment / Women Safety'
  | 'Anti-Ragging'
  | 'Accident / Injury'
  | 'Hostel Emergency'
  | 'Other Emergency';

export type EmergencyReportStatus =
  | 'New'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export interface EmergencyIncidentReport {
  id: string;
  reportCode: string;
  trackingPinHash?: string;
  userId?: string;
  studentName: string;
  enrollmentNumber?: string;
  department: string;
  emergencyCategory: EmergencyReportCategory;
  incidentLocation: string;
  buildingId?: string;
  description: string;
  contactNumber?: string;
  photoDataUrl?: string;
  consentAccepted: boolean;
  consentTimestamp: string;
  status: EmergencyReportStatus;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  assignedStaffId?: string;
  assignedStaffName?: string;
  notifiedTeamCount: number;
  timeline: TimelineEntry[];
  createdAt: string;
  updatedAt: string;
}

export type QuickCallCategoryGroup =
  | 'STUDENT SAFETY'
  | 'WOMEN SAFETY'
  | 'CAMPUS EMERGENCY'
  | 'COLLEGE ADMINISTRATION';

export interface QuickEmergencyContact {
  id: string;
  categoryGroup: QuickCallCategoryGroup;
  departmentName: string;
  academicDepartment?: string;
  officialName?: string;
  designation?: string;
  phone: string;
  email?: string;
  officeLocation?: string;
  availability?: string;
  verified: boolean;
  active: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  updatedAt: string;
}

export interface PublicQuickContact {
  id: string;
  categoryGroup: QuickCallCategoryGroup;
  departmentName: string;
  academicDepartment?: string;
  officialName?: string;
  designation?: string;
  maskedPhone: string | null;
  verifiedPhone?: string | null;
  telUri?: string | null;
  hasVerifiedNumber: boolean;
  email?: string;
  officeLocation?: string;
  availability?: string;
  verified: boolean;
}
