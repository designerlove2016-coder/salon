export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type InterfaceMode = 'dashboard' | 'portal' | 'feedback';

export type DashboardSection =
  | 'command_center'
  | 'calendar'
  | 'services'
  | 'staff'
  | 'clients'
  | 'branches'
  | 'payments'
  | 'marketing'
  | 'feedback'
  | 'analytics'
  | 'ai_advisor'
  | 'settings';

export type RoleKey =
  | 'owner'
  | 'manager'
  | 'supervisor'
  | 'receptionist'
  | 'specialist'
  | 'analytics_viewer';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'financials';

export type RbacMatrix = Record<RoleKey, Record<DashboardSection, PermissionAction[]>>;

export type BookingStatus =
  | 'draft'
  | 'request_sent'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface ServiceCategory {
  id: string;
  name: BilingualText;
  description: BilingualText;
  sortOrder: number;
}

export interface ServiceImageAsset {
  id: string;
  url: string;
  caption: BilingualText;
  kind?: 'photo' | 'editorial_botanical' | 'editorial_stone';
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  name: BilingualText;
  description: BilingualText;
  price: number;
  discountedPrice?: number;
  costEstimate?: number; // Used strictly when cost data is recorded for Financial Intelligence
  durationMinutes: number;
  mainImage: string;
  gallery: ServiceImageAsset[];
  qualifiedStaffIds: string[];
  published: boolean;
  popularityScore: number;
  repeatRatePercent: number;
}

export interface StaffMember {
  id: string;
  name: BilingualText;
  title: BilingualText;
  roleKey: RoleKey;
  email: string;
  phone: string;
  branchId: string;
  specialties: string[]; // Category IDs
  workingHours: {
    start: string;
    end: string;
  };
  daysOff: BilingualText;
  active: boolean;
  monthlyBookings: number;
  revenuePerHour: number;
  clientRating: number;
  utilizationPercent: number;
  avatarInitials: BilingualText;
  avatarTone: string;
}

export interface ClientProfile {
  id: string;
  name: BilingualText;
  phone: string;
  email?: string;
  segment: 'vip' | 'returning' | 'new' | 'at_risk';
  rfmLabel: BilingualText;
  favoriteServiceIds: string[];
  totalSpend: number;
  visitsCount: number;
  cancellationsCount: number;
  noShowCount: number;
  lastVisitDate: string;
  notes: BilingualText;
  acquisitionSource: BilingualText;
}

export interface Appointment {
  id: string;
  referenceCode: string;
  clientId: string;
  clientName: BilingualText;
  clientPhone: string;
  serviceIds: string[];
  staffId: string | 'any';
  branchId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  totalPrice: number;
  status: BookingStatus;
  source: 'whatsapp_portal' | 'salon_desk' | 'instagram' | 'walk_in';
  notes?: string;
}

export interface WaitlistEntry {
  id: string;
  clientName: BilingualText;
  clientPhone: string;
  serviceId: string;
  preferredStaffId: string | 'any';
  preferredDate: string;
  preferredWindow: BilingualText;
  createdAt: string;
}

export interface Branch {
  id: string;
  name: BilingualText;
  city: BilingualText;
  address: BilingualText;
  phone: string;
  hours: BilingualText;
  roomsCount: number;
  active: boolean;
  isPrimary: boolean;
}

export interface PaymentTransaction {
  id: string;
  referenceCode: string;
  clientName: BilingualText;
  date: string;
  grossAmount: number;
  discountAmount: number;
  refundAmount: number;
  receivedAmount: number;
  dueAmount: number;
  method: 'cash' | 'card_pos' | 'bank_transfer';
  status: 'unpaid' | 'paid' | 'partial' | 'refunded' | 'pending';
  note: BilingualText;
}

export interface MarketingCampaign {
  id: string;
  name: BilingualText;
  code: string;
  discountLabel: BilingualText;
  channel: BilingualText;
  targetSegment: BilingualText;
  trackingUrl: string;
  clicks: number;
  requests: number;
  confirmedBookings: number;
  estimatedCac: number;
  revenueGenerated: number;
  active: boolean;
}

export type AnalyticsUnitId =
  | 'acquisition'
  | 'booking_funnel'
  | 'customer_intelligence'
  | 'service_intelligence'
  | 'staff_performance'
  | 'capacity_scheduling'
  | 'cancellation_noshow'
  | 'marketing_intelligence'
  | 'customer_experience'
  | 'financial_intelligence'
  | 'demand_forecasting'
  | 'ai_advisor_unit';

export interface AnalyticsModuleData {
  id: AnalyticsUnitId;
  title: BilingualText;
  subtitle: BilingualText;
  periodAndMetric: BilingualText;
  dataSource: BilingualText;
  whatHappened: BilingualText;
  whyItHappened: BilingualText;
  operationalFinancialImpact: BilingualText;
  recommendedAction: BilingualText;
  actionTargetSection: DashboardSection;
  kpis: {
    label: BilingualText;
    value: string;
    delta?: string;
    note?: BilingualText;
  }[];
  chartSeries: {
    label: BilingualText;
    value: number;
    secondaryValue?: number;
    unit?: string;
  }[];
  disclaimer?: BilingualText;
}

export interface SalonSettings {
  salonName: BilingualText;
  slug: string;
  tagline: BilingualText;
  about: BilingualText;
  city: BilingualText;
  whatsappNumber: string;
  whatsappApiStatus: 'click_to_chat_demo' | 'api_ready_future';
  currency: BilingualText;
  bookingBufferMinutes: number;
  advanceBookingDays: number;
  cancellationPolicy: BilingualText;
  workingHoursSummary: BilingualText;
  multiBranchEnabled: boolean;
  feedbackEnabled?: boolean;
  dataRetentionDays?: number;
}

export interface PortalBookingOrder {
  referenceCode: string;
  clientName: string;
  clientPhone: string;
  notes: string;
  serviceIds: string[];
  staffId: string | 'any';
  branchId: string;
  date: string;
  startTime: string;
  totalPrice: number;
  totalDuration: number;
  status: BookingStatus;
  createdAt: string;
  whatsappMessagePreview: string;
}

export type FeedbackComplaintStatus = 'none' | 'open' | 'in_progress' | 'resolved';

export interface FeedbackSurveyRecord {
  id: string;
  bookingRef: string | null;
  staffId: string | null;
  serviceId: string | null;
  answers: Record<string, number>;
  cleanlinessAvg: number;
  staffAvg: number;
  qualityAvg: number;
  experienceAvg: number;
  overallRating: number;
  npsScore: number;
  likedMost: string;
  needsImprovement: string;
  facedIssue: string;
  suggestions: string;
  clientName: string | null;
  clientPhone: string | null;
  pdplConsent: boolean;
  complaintCategory: string;
  complaintStatus: FeedbackComplaintStatus;
  complaintNote: string;
  createdAt: string;
}

export interface FeedbackDashboardData {
  feedbackEnabled: boolean;
  kpis: {
    totalResponses: number;
    avgOverall: number | null;
    avgCleanliness: number | null;
    avgStaff: number | null;
    avgQuality: number | null;
    avgExperience: number | null;
    npsScore: number | null;
    promotersCount: number;
    passivesCount: number;
    detractorsCount: number;
    lowRatingAlertsCount: number;
    openComplaintsCount: number;
  };
  staffBreakdown: {
    staffId: string;
    responsesCount: number;
    avgOverall: number;
    avgStaffRating: number;
  }[];
  serviceBreakdown: {
    serviceId: string;
    responsesCount: number;
    avgOverall: number;
    avgQualityRating: number;
  }[];
  responses: FeedbackSurveyRecord[];
}
