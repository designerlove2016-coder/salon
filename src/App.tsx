/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import type {
  Appointment,
  Branch,
  ClientProfile,
  DashboardSection,
  InterfaceMode,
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
  ThemeMode,
  WaitlistEntry,
} from './types/salon';
import {
  INITIAL_RBAC_MATRIX,
  INITIAL_SALON_SETTINGS,
} from './data/demoData';
import { api, setMemoryToken, type AuthUser } from './services/api';
import { AuthPortalScreen } from './components/auth/AuthPortalScreen';
import { DashboardShell } from './components/dashboard/DashboardShell';
import { CustomerBookingPortal } from './components/portal/CustomerBookingPortal';
import { CustomerFeedbackPortal } from './components/portal/CustomerFeedbackPortal';

interface BusySlot {
  staffId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
}

function getRouteModeFromLocation(): InterfaceMode {
  try {
    const pathname = window.location.pathname.toLowerCase();
    if (pathname.startsWith('/feedback')) return 'feedback';
    if (pathname.startsWith('/booking')) return 'portal';

    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode')?.trim().toLowerCase();
    if (modeParam === 'feedback') return 'feedback';
    if (modeParam === 'portal' || modeParam === 'booking') return 'portal';
    return 'dashboard';
  } catch {
    return 'dashboard';
  }
}

export default function App() {
  // Default language is Arabic (RTL); theme preference persisted in localStorage
  const [lang, setLang] = useState<Language>('ar');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('serene_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [interfaceMode, setInterfaceMode] = useState<InterfaceMode>(() => getRouteModeFromLocation());

  // Authenticated Single-Salon state (session token held strictly in JS memory inside api.ts)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [bootstrapping, setBootstrapping] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string>('');

  const [activeRole, setActiveRole] = useState<RoleKey>('owner');
  const [rbacMatrix, setRbacMatrix] = useState<RbacMatrix>(INITIAL_RBAC_MATRIX);

  // Authenticated salon workspace state (hydrated exclusively from SQLite backend)
  const [settings, setSettings] = useState<SalonSettings>(INITIAL_SALON_SETTINGS);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);

  // Public Booking Portal state
  const [portalLoading, setPortalLoading] = useState<boolean>(false);
  const [portalError, setPortalError] = useState<string>('');
  const [publicSettings, setPublicSettings] = useState<SalonSettings>(INITIAL_SALON_SETTINGS);
  const [publicBranches, setPublicBranches] = useState<Branch[]>([]);
  const [publicCategories, setPublicCategories] = useState<ServiceCategory[]>([]);
  const [publicServices, setPublicServices] = useState<ServiceItem[]>([]);
  const [publicStaff, setPublicStaff] = useState<StaffMember[]>([]);
  const [publicBusySlots, setPublicBusySlots] = useState<BusySlot[]>([]);

  const navigateMode = useCallback(
    (nextMode: InterfaceMode) => {
      if (nextMode === 'portal' && publicServices.length === 0) {
        setPortalLoading(true);
      }
      setInterfaceMode(nextMode);
      try {
        const targetPath = nextMode === 'portal' ? '/booking' : nextMode === 'feedback' ? '/feedback' : '/';
        if (window.location.pathname !== targetPath) {
          window.history.pushState(null, '', targetPath);
        }
      } catch {
        // ignore history errors in sandboxed iframes
      }
    },
    [publicServices.length]
  );

  useEffect(() => {
    const onPopState = () => {
      setInterfaceMode(getRouteModeFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync HTML lang, dir, and dark class cleanly
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      localStorage.setItem('serene_theme', theme);
    } catch {
      // ignore storage failures
    }
  }, [theme]);

  const toggleLanguage = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const loadDashboardData = useCallback(async () => {
    setBootstrapping(true);
    try {
      const data = await api.fetchDashboardBootstrap();
      setAuthUser(data.user);
      setActiveRole((prev) => (data.user.roleKey === 'owner' ? prev : data.user.roleKey));
      setSettings(data.settings || INITIAL_SALON_SETTINGS);
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setServices(Array.isArray(data.services) ? data.services : []);
      setStaff(Array.isArray(data.staff) ? data.staff : []);
      setClients(Array.isArray(data.clients) ? data.clients : []);
      setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
      setWaitlist(Array.isArray(data.waitlist) ? data.waitlist : []);
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
      setRbacMatrix(data.rbacMatrix || INITIAL_RBAC_MATRIX);
      setApiError('');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to load salon workspace.');
    } finally {
      setBootstrapping(false);
    }
  }, []);

  const loadPublicPortal = useCallback(async () => {
    setPortalLoading(true);
    setPortalError('');
    try {
      const data = await api.fetchPublicPortal();
      setPublicSettings(data.settings || INITIAL_SALON_SETTINGS);
      setPublicBranches(Array.isArray(data.branches) ? data.branches : []);
      setPublicCategories(Array.isArray(data.categories) ? data.categories : []);
      setPublicServices(Array.isArray(data.services) ? data.services : []);
      setPublicStaff(Array.isArray(data.specialists) ? data.specialists : []);
      setPublicBusySlots(Array.isArray(data.busySlots) ? data.busySlots : []);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load salon booking portal.');
    } finally {
      setPortalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (interfaceMode === 'portal') {
      void loadPublicPortal();
    }
  }, [interfaceMode, loadPublicPortal]);

  const runMutation = async (fn: () => Promise<unknown>) => {
    setApiError('');
    try {
      await fn();
      await loadDashboardData();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  const handleLogout = () => {
    void api.logout().catch(() => {});
    setMemoryToken(null);
    setAuthUser(null);
    setBranches([]);
    setCategories([]);
    setServices([]);
    setStaff([]);
    setClients([]);
    setAppointments([]);
    setWaitlist([]);
    setTransactions([]);
    setCampaigns([]);
    setApiError('');
  };

  const handleTogglePermission = (role: RoleKey, sec: DashboardSection, act: PermissionAction) => {
    const current = rbacMatrix[role][sec] || [];
    const exists = current.includes(act);
    const nextActions = exists ? current.filter((a) => a !== act) : [...current, act];
    void runMutation(() => api.updateRbac(role, sec, nextActions));
  };

  if (interfaceMode === 'feedback') {
    return (
      <CustomerFeedbackPortal
        lang={lang}
        theme={theme}
        onToggleLanguage={toggleLanguage}
        onToggleTheme={toggleTheme}
        onSwitchToBooking={() => navigateMode('portal')}
        onSwitchToDashboard={() => navigateMode('dashboard')}
      />
    );
  }

  if (interfaceMode === 'portal') {
    if (portalLoading && publicServices.length === 0) {
      return (
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6 text-sm">
          {lang === 'ar' ? 'جاري تحميل بوابة حجز الصالون...' : 'Loading salon booking portal...'}
        </div>
      );
    }

    if (portalError && publicServices.length === 0) {
      return (
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 gap-4 text-center">
          <p className="text-sm text-[var(--status-danger-text)]">{portalError}</p>
          <button
            type="button"
            onClick={() => navigateMode('dashboard')}
            className="px-4 py-2 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] text-xs font-medium"
          >
            {lang === 'ar' ? 'العودة للوحة الإدارة' : 'Return to Dashboard'}
          </button>
        </div>
      );
    }

    return (
      <CustomerBookingPortal
        lang={lang}
        theme={theme}
        settings={publicSettings}
        branches={publicBranches}
        categories={publicCategories}
        services={publicServices}
        staff={publicStaff}
        busySlots={publicBusySlots}
        onToggleLanguage={toggleLanguage}
        onToggleTheme={toggleTheme}
        onSwitchToDashboard={() => navigateMode('dashboard')}
        onSwitchToFeedback={() => navigateMode('feedback')}
        onRefreshPortal={() => loadPublicPortal()}
      />
    );
  }

  if (!authUser) {
    return (
      <AuthPortalScreen
        lang={lang}
        theme={theme}
        onToggleLanguage={toggleLanguage}
        onToggleTheme={toggleTheme}
        onSwitchToPortal={() => navigateMode('portal')}
        onSwitchToFeedback={() => navigateMode('feedback')}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setActiveRole(user.roleKey);
          void loadDashboardData();
        }}
      />
    );
  }

  if (bootstrapping && services.length === 0 && branches.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6 text-sm">
        {lang === 'ar' ? 'جاري تحميل مساحة عمل الصالون...' : 'Loading salon workspace...'}
      </div>
    );
  }

  return (
    <DashboardShell
      lang={lang}
      theme={theme}
      activeRole={activeRole}
      rbacMatrix={rbacMatrix}
      settings={settings}
      branches={branches}
      services={services}
      categories={categories}
      staff={staff}
      clients={clients}
      appointments={appointments}
      waitlist={waitlist}
      transactions={transactions}
      campaigns={campaigns}
      authUser={authUser}
      apiError={apiError}
      onClearError={() => setApiError('')}
      onLogout={handleLogout}
      onToggleLanguage={toggleLanguage}
      onToggleTheme={toggleTheme}
      onSwitchToPortal={() => navigateMode('portal')}
      onSwitchToFeedback={() => navigateMode('feedback')}
      onChangeRole={(role) => {
        if (authUser.roleKey === 'owner') {
          setActiveRole(role);
        }
      }}
      onUpdateSettings={(nextSettings) => {
        void runMutation(() => api.updateSettings(nextSettings));
      }}
      onAddAppointment={(apt) => {
        void runMutation(() =>
          api.createBooking({
            clientName: apt.clientName[lang] || apt.clientName.ar || apt.clientName.en,
            clientPhone: apt.clientPhone,
            serviceIds: apt.serviceIds,
            staffId: apt.staffId,
            branchId: apt.branchId,
            date: apt.date,
            startTime: apt.startTime,
            status: apt.status,
          })
        );
      }}
      onUpdateAppointment={(apt) => {
        void runMutation(() =>
          api.updateBooking(apt.id, {
            staffId: apt.staffId,
            date: apt.date,
            startTime: apt.startTime,
            status: apt.status,
          })
        );
      }}
      onDeleteAppointment={(id) => {
        void runMutation(() => api.deleteBooking(id));
      }}
      onAddWaitlist={(entry) => {
        void runMutation(() =>
          api.addWaitlist({
            clientName: entry.clientName[lang] || entry.clientName.ar || entry.clientName.en,
            clientPhone: entry.clientPhone,
            serviceId: entry.serviceId,
            preferredStaffId: entry.preferredStaffId,
            preferredDate: entry.preferredDate,
            preferredWindow: entry.preferredWindow[lang] || entry.preferredWindow.ar,
          })
        );
      }}
      onConvertWaitlist={(entryId, staffId, time) => {
        void runMutation(() => api.convertWaitlist(entryId, staffId, time));
      }}
      onAddService={(srv) => {
        void runMutation(() => api.createService(srv));
      }}
      onUpdateService={(srv) => {
        void runMutation(() => api.updateService(srv.id, srv));
      }}
      onDeleteService={(id) => {
        void runMutation(() => api.deleteService(id));
      }}
      onAddCategory={(cat) => {
        void runMutation(() => api.createCategory(cat.name));
      }}
      onAddStaff={(member) => {
        void runMutation(() =>
          api.inviteStaff({
            name: member.name[lang] || member.name.ar || member.name.en,
            title: member.title[lang] || member.title.ar || member.title.en,
            email: member.email,
            phone: member.phone,
            roleKey: member.roleKey,
            branchId: member.branchId,
            password: member.password,
          })
        );
      }}
      onUpdateStaff={(id, payload) => {
        void runMutation(() => api.updateStaff(id, payload));
      }}
      onToggleStaffActive={(id) => {
        void runMutation(() => api.toggleStaffActive(id));
      }}
      onTogglePermission={handleTogglePermission}
      onUpdateClientNotes={(clientId, note) => {
        void runMutation(() => api.updateClientNotes(clientId, note, lang));
      }}
      onUpdateClient={(clientId, payload) => {
        void runMutation(() => api.updateClient(clientId, payload));
      }}
      onToggleMultiBranch={() => {
        void runMutation(() => api.toggleMultiBranch(!settings.multiBranchEnabled));
      }}
      onAddBranch={(branch) => {
        void runMutation(() =>
          api.createBranch({
            name: branch.name[lang] || branch.name.ar || branch.name.en,
            city: branch.city[lang] || branch.city.ar,
            address: branch.address[lang] || branch.address.ar,
            roomsCount: branch.roomsCount,
          })
        );
      }}
      onToggleBranchActive={(id) => {
        void runMutation(() => api.toggleBranch(id));
      }}
      onAddTransaction={(tx) => {
        void runMutation(() =>
          api.recordPayment({
            clientName: tx.clientName[lang] || tx.clientName.ar || tx.clientName.en,
            grossAmount: tx.grossAmount,
            discountAmount: tx.discountAmount,
            receivedAmount: tx.receivedAmount,
            method: tx.method,
            status: tx.status,
          })
        );
      }}
      onAddCampaign={(cmp) => {
        void runMutation(() =>
          api.createCampaign({
            name: cmp.name[lang] || cmp.name.ar || cmp.name.en,
            code: cmp.code,
            channel: cmp.channel.en || cmp.channel.ar,
            discountLabel: cmp.discountLabel[lang] || cmp.discountLabel.ar,
            targetSegment: cmp.targetSegment[lang] || cmp.targetSegment.ar,
          })
        );
      }}
      onToggleCampaign={(id) => {
        void runMutation(() => api.toggleCampaign(id));
      }}
    />
  );
}

