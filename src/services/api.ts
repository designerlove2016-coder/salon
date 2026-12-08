import type {
  Appointment,
  Branch,
  ClientProfile,
  DashboardSection,
  FeedbackComplaintStatus,
  FeedbackDashboardData,
  Language,
  MarketingCampaign,
  PaymentTransaction,
  PermissionAction,
  RbacMatrix,
  RoleKey,
  SalonSettings,
  ServiceCategory,
  ServiceItem,
  StaffMember,
} from '../types/salon';
import type { SurveyOpenQuestionItem, SurveyQuestionItem } from '../data/feedbackQuestions';

// Session token is held strictly in JS memory (never localStorage or sessionStorage)
let memoryAuthToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryAuthToken = token;
}

export function getMemoryToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (res.ok) {
        throw new Error('Unexpected response format from server.');
      }
    }
  }
  if (!res.ok) {
    throw new Error(String(data.message || data.error || `Request failed (${res.status})`));
  }
  return data as T;
}

export interface AuthUser {
  id: string;
  salonId: string;
  salonSlug: string;
  email: string;
  name: { ar: string; en: string };
  roleKey: RoleKey;
  mfaEnabled?: boolean;
  emailVerified?: boolean;
}

export interface BootstrapStatus {
  salonSlug: string;
  salonName: { ar: string; en: string };
  ownerClaimed: boolean;
  ownerEmailHint: string;
}

export const api = {
  // Auth (Single-Salon)
  getBootstrapStatus: () => apiRequest<BootstrapStatus>('/api/auth/bootstrap-status'),

  claimOwner: (password: string) =>
    apiRequest<{ token: string; user: AuthUser }>('/api/auth/claim-owner', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  login: (email: string, password: string, mfaCode?: string) =>
    apiRequest<{
      token?: string;
      user?: AuthUser;
      mfaRequired?: boolean;
      stagingOtpPreview?: string;
      message?: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, mfaCode }),
    }),

  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  forgotPassword: (email: string) =>
    apiRequest<{ ok: boolean; message: string; stagingResetCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (email: string, code: string, newPassword: string) =>
    apiRequest<{ ok: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    }),

  toggleMfa: (enable: boolean) =>
    apiRequest<{ mfaEnabled: boolean }>('/api/auth/mfa/toggle', {
      method: 'POST',
      body: JSON.stringify({ enable }),
    }),

  requestVerification: () =>
    apiRequest<{ ok: boolean; stagingVerificationCode?: string }>('/api/auth/request-verification', {
      method: 'POST',
    }),

  verifyContact: (code: string) =>
    apiRequest<{ ok: boolean; emailVerified: boolean }>('/api/auth/verify-contact', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  // Public Booking Portal (Single-Salon)
  fetchPublicPortal: () =>
    apiRequest<{
      settings: SalonSettings;
      branches: Branch[];
      categories: ServiceCategory[];
      services: ServiceItem[];
      specialists: StaffMember[];
      busySlots: { staffId: string; date: string; startTime: string; durationMinutes: number }[];
    }>('/api/public/portal'),

  submitPublicBooking: (payload: {
    clientName: string;
    clientPhone: string;
    notes: string;
    branchId: string;
    staffId: string;
    date: string;
    startTime: string;
    serviceIds: string[];
    lang: Language;
  }) =>
    apiRequest<{
      referenceCode: string;
      status: Appointment['status'];
      staffId: string;
      totalPrice: number;
      totalDuration: number;
      date: string;
      startTime: string;
      whatsappMessagePreview: string;
      whatsappUrl: string;
    }>('/api/public/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  lookupPublicBooking: (ref: string) =>
    apiRequest<{
      referenceCode: string;
      clientName: { ar: string; en: string };
      staffId: string;
      date: string;
      startTime: string;
      durationMinutes: number;
      totalPrice: number;
      status: Appointment['status'];
    }>(`/api/public/bookings/${encodeURIComponent(ref)}`),

  updatePublicBooking: (
    ref: string,
    payload: { action: 'cancel' | 'reschedule'; date?: string; startTime?: string }
  ) =>
    apiRequest<{ ok: boolean; status: Appointment['status']; date?: string; startTime?: string }>(
      `/api/public/bookings/${encodeURIComponent(ref)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  // Public Customer Feedback Survey
  fetchPublicFeedbackConfig: () =>
    apiRequest<{
      salon: {
        salonName: { ar: string; en: string };
        tagline: { ar: string; en: string };
        city: { ar: string; en: string };
        slug: string;
      };
      feedbackEnabled: boolean;
      services: { id: string; name: { ar: string; en: string }; categoryId: string }[];
      specialists: { id: string; name: { ar: string; en: string }; title: { ar: string; en: string } }[];
      ratedQuestions: SurveyQuestionItem[];
      openQuestions: SurveyOpenQuestionItem[];
    }>('/api/public/feedback'),

  submitPublicFeedback: (payload: {
    bookingRef?: string;
    staffId?: string;
    serviceId?: string;
    answers: Record<string, number>;
    likedMost?: string;
    needsImprovement?: string;
    facedIssue?: string;
    suggestions?: string;
    clientName?: string;
    clientPhone?: string;
    pdplConsent?: boolean;
    lang: Language;
  }) =>
    apiRequest<{
      id: string;
      overallRating: number;
      npsScore: number;
      cleanlinessAvg: number;
      staffAvg: number;
      qualityAvg: number;
      experienceAvg: number;
      flaggedComplaint: boolean;
    }>('/api/public/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Authenticated Dashboard
  fetchDashboardBootstrap: () =>
    apiRequest<{
      user: AuthUser;
      settings: SalonSettings;
      branches: Branch[];
      categories: ServiceCategory[];
      services: ServiceItem[];
      staff: StaffMember[];
      clients: ClientProfile[];
      appointments: Appointment[];
      waitlist: {
        id: string;
        clientName: { ar: string; en: string };
        clientPhone: string;
        serviceId: string;
        preferredStaffId: string;
        preferredDate: string;
        preferredWindow: { ar: string; en: string };
        createdAt: string;
      }[];
      transactions: PaymentTransaction[];
      campaigns: MarketingCampaign[];
      rbacMatrix: RbacMatrix;
    }>('/api/dashboard/bootstrap'),

  createBooking: (payload: {
    clientName: string;
    clientPhone: string;
    serviceIds: string[];
    staffId: string;
    branchId: string;
    date: string;
    startTime: string;
    status: string;
  }) =>
    apiRequest<Appointment>('/api/dashboard/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBooking: (id: string, payload: Partial<{ staffId: string; date: string; startTime: string; status: string }>) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/bookings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteBooking: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/bookings/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  addWaitlist: (payload: {
    clientName: string;
    clientPhone: string;
    serviceId: string;
    preferredStaffId: string;
    preferredDate: string;
    preferredWindow: string;
  }) =>
    apiRequest<{ id: string }>('/api/dashboard/waitlist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  convertWaitlist: (entryId: string, staffId: string, startTime: string) =>
    apiRequest<{ bookingId: string; referenceCode: string }>(
      `/api/dashboard/waitlist/${encodeURIComponent(entryId)}/convert`,
      {
        method: 'POST',
        body: JSON.stringify({ staffId, startTime }),
      }
    ),

  createCategory: (name: { ar: string; en: string }) =>
    apiRequest<ServiceCategory>('/api/dashboard/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  createService: (srv: ServiceItem) =>
    apiRequest<{ id: string }>('/api/dashboard/services', {
      method: 'POST',
      body: JSON.stringify(srv),
    }),

  updateService: (id: string, srv: Partial<ServiceItem>) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(srv),
    }),

  deleteService: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  inviteStaff: (payload: {
    name: string;
    title: string;
    email: string;
    phone?: string;
    roleKey: RoleKey;
    branchId: string;
    password?: string;
  }) =>
    apiRequest<{ id: string; userId: string }>('/api/dashboard/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStaff: (
    id: string,
    payload: Partial<{
      name: { ar: string; en: string } | string;
      title: { ar: string; en: string } | string;
      email: string;
      phone: string;
      roleKey: RoleKey;
      branchId: string;
      specialties: string[];
      workingHours: { start: string; end: string };
      active: boolean;
    }>
  ) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleStaffActive: (id: string) =>
    apiRequest<{ ok: boolean; active: boolean }>(`/api/dashboard/staff/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
    }),

  updateRbac: (roleKey: RoleKey, section: DashboardSection, actions: PermissionAction[]) =>
    apiRequest<{ ok: boolean }>('/api/dashboard/rbac', {
      method: 'PUT',
      body: JSON.stringify({ roleKey, section, actions }),
    }),

  updateClientNotes: (id: string, note: string, lang: Language) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/clients/${encodeURIComponent(id)}/notes`, {
      method: 'PATCH',
      body: JSON.stringify({ note, lang }),
    }),

  updateClient: (
    id: string,
    payload: Partial<{
      name: { ar: string; en: string };
      phone: string;
      email: string;
      notes: { ar: string; en: string };
    }>
  ) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/clients/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleMultiBranch: (multiBranchEnabled: boolean) =>
    apiRequest<{ ok: boolean }>('/api/dashboard/branches/mode', {
      method: 'PATCH',
      body: JSON.stringify({ multiBranchEnabled }),
    }),

  createBranch: (payload: { name: string; city: string; address: string; roomsCount: number }) =>
    apiRequest<{ id: string }>('/api/dashboard/branches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleBranch: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/branches/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }),

  recordPayment: (payload: {
    clientName: string;
    grossAmount: number;
    discountAmount: number;
    receivedAmount?: number;
    method: string;
    status: string;
  }) =>
    apiRequest<{ id: string; referenceCode: string }>('/api/dashboard/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createCampaign: (payload: {
    name: string;
    code: string;
    channel: string;
    discountLabel: string;
    targetSegment: string;
  }) =>
    apiRequest<{ id: string; trackingUrl: string }>('/api/dashboard/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleCampaign: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/campaigns/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }),

  updateSettings: (settings: Partial<SalonSettings>) =>
    apiRequest<{ ok: boolean }>('/api/dashboard/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    }),

  uploadImageBase64: (originalName: string, base64Data: string) =>
    apiRequest<{ id: string; url: string; mimeType: string; sizeBytes: number }>('/api/dashboard/uploads', {
      method: 'POST',
      body: JSON.stringify({ originalName, base64Data }),
    }),

  fetchRealAnalytics: () =>
    apiRequest<{
      salonId: string;
      bookings: Record<string, number>;
      financials: Record<string, number> | null;
      costCoverage: { with_cost: number; total_srv: number };
    }>('/api/dashboard/analytics'),

  askAiAdvisor: (question: string, lang: Language) =>
    apiRequest<{ answer: string; evidence: { label: string; value: string }[] }>('/api/dashboard/ai-advisor', {
      method: 'POST',
      body: JSON.stringify({ question, lang }),
    }),

  exportBackup: () =>
    apiRequest<{ checksum: string; snapshot: Record<string, unknown> }>('/api/dashboard/admin/backup'),

  verifyBackupIntegrity: (checksum: string, snapshot: Record<string, unknown>) =>
    apiRequest<{
      verified: boolean;
      checksum: string;
      counts: Record<string, number>;
    }>('/api/dashboard/admin/restore-verify', {
      method: 'POST',
      body: JSON.stringify({ checksum, snapshot }),
    }),

  runRetentionCleanup: () =>
    apiRequest<{ ok: boolean; retentionDays: number; anonymizedCount: number }>(
      '/api/dashboard/admin/retention-cleanup',
      { method: 'POST' }
    ),

  fetchAuditLogs: () =>
    apiRequest<{
      logs: { id: string; actor_role: string; action: string; resource_type: string; resource_id: string; created_at: string }[];
    }>('/api/dashboard/audit-logs'),

  // Dashboard Feedback & Reviews
  fetchDashboardFeedback: (filters?: {
    from?: string;
    to?: string;
    staffId?: string;
    serviceId?: string;
    complaintStatus?: string;
    complaintCategory?: string;
  }) => {
    const qs = new URLSearchParams();
    if (filters?.from) qs.set('from', filters.from);
    if (filters?.to) qs.set('to', filters.to);
    if (filters?.staffId) qs.set('staffId', filters.staffId);
    if (filters?.serviceId) qs.set('serviceId', filters.serviceId);
    if (filters?.complaintStatus) qs.set('complaintStatus', filters.complaintStatus);
    if (filters?.complaintCategory) qs.set('complaintCategory', filters.complaintCategory);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<FeedbackDashboardData>(`/api/dashboard/feedback${suffix}`);
  },

  updateFeedbackComplaint: (
    id: string,
    payload: { complaintStatus: FeedbackComplaintStatus; complaintCategory: string; complaintNote: string }
  ) =>
    apiRequest<{ ok: boolean }>(`/api/dashboard/feedback/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  downloadFeedbackExport: async (
    format: 'csv' | 'excel',
    filters?: {
      from?: string;
      to?: string;
      staffId?: string;
      serviceId?: string;
      complaintStatus?: string;
      complaintCategory?: string;
    }
  ) => {
    const qs = new URLSearchParams({ format });
    if (filters?.from) qs.set('from', filters.from);
    if (filters?.to) qs.set('to', filters.to);
    if (filters?.staffId) qs.set('staffId', filters.staffId);
    if (filters?.serviceId) qs.set('serviceId', filters.serviceId);
    if (filters?.complaintStatus) qs.set('complaintStatus', filters.complaintStatus);
    if (filters?.complaintCategory) qs.set('complaintCategory', filters.complaintCategory);

    const headers = new Headers();
    if (memoryAuthToken) {
      headers.set('Authorization', `Bearer ${memoryAuthToken}`);
    }
    const res = await fetch(`/api/dashboard/feedback/export?${qs.toString()}`, { headers });
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = format === 'excel' ? 'serene-feedback-report.xls' : 'serene-feedback-report.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
