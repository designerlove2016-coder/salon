import React, { useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Sparkles,
  Users,
  UserCheck,
  Building2,
  Receipt,
  Megaphone,
  MessageSquareHeart,
  BarChart3,
  MessageSquare,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  ExternalLink,
  ShieldAlert,
  LogOut,
} from 'lucide-react';
import type { AuthUser } from '../../services/api';
import type {
  AnalyticsUnitId,
  Appointment,
  Branch,
  ClientProfile,
  DashboardSection,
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
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { DASHBOARD_SECTION_ORDER } from '../../data/demoData';
import { CommandCenterView } from './CommandCenterView';
import { CalendarBookingsView } from './CalendarBookingsView';
import { ServicesView } from './ServicesView';
import { StaffRbacView } from './StaffRbacView';
import { ClientsView } from './ClientsView';
import { BranchesView } from './BranchesView';
import { PaymentsView } from './PaymentsView';
import { MarketingView } from './MarketingView';
import { FeedbackReviewsView } from './FeedbackReviewsView';
import { AnalyticsCenterView } from './AnalyticsCenterView';
import { AiAdvisorView } from './AiAdvisorView';
import { SettingsView } from './SettingsView';

interface DashboardShellProps {
  lang: Language;
  theme: ThemeMode;
  activeRole: RoleKey;
  rbacMatrix: RbacMatrix;
  settings: SalonSettings;
  branches: Branch[];
  services: ServiceItem[];
  categories: ServiceCategory[];
  staff: StaffMember[];
  clients: ClientProfile[];
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  transactions: PaymentTransaction[];
  campaigns: MarketingCampaign[];
  authUser: AuthUser | null;
  apiError: string;
  onClearError: () => void;
  onLogout: () => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSwitchToPortal: () => void;
  onSwitchToFeedback?: () => void;
  onChangeRole: (role: RoleKey) => void;
  onUpdateSettings: (s: SalonSettings) => void;
  onAddAppointment: (apt: Appointment) => void;
  onUpdateAppointment: (apt: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onAddWaitlist: (w: WaitlistEntry) => void;
  onConvertWaitlist: (entryId: string, staffId: string, time: string) => void;
  onAddService: (srv: ServiceItem) => void;
  onUpdateService: (srv: ServiceItem) => void;
  onDeleteService: (id: string) => void;
  onAddCategory: (cat: ServiceCategory) => void;
  onAddStaff: (member: StaffMember & { password?: string }) => void;
  onUpdateStaff: (
    id: string,
    payload: {
      name: { ar: string; en: string };
      title: { ar: string; en: string };
      email: string;
      phone: string;
      roleKey: RoleKey;
      branchId: string;
      active: boolean;
      workingHours: { start: string; end: string };
    }
  ) => void;
  onToggleStaffActive: (id: string) => void;
  onTogglePermission: (role: RoleKey, sec: DashboardSection, act: PermissionAction) => void;
  onUpdateClientNotes: (clientId: string, note: string) => void;
  onUpdateClient: (
    clientId: string,
    payload: {
      name: { ar: string; en: string };
      phone: string;
      email?: string;
      notes: { ar: string; en: string };
    }
  ) => void;
  onToggleMultiBranch: () => void;
  onAddBranch: (branch: Branch) => void;
  onToggleBranchActive: (id: string) => void;
  onAddTransaction: (tx: PaymentTransaction) => void;
  onAddCampaign: (cmp: MarketingCampaign) => void;
  onToggleCampaign: (id: string) => void;
}

const SECTION_ICONS: Record<DashboardSection, React.ReactNode> = {
  command_center: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  calendar: <Calendar className="w-4 h-4 shrink-0" />,
  services: <Sparkles className="w-4 h-4 shrink-0" />,
  staff: <UserCheck className="w-4 h-4 shrink-0" />,
  clients: <Users className="w-4 h-4 shrink-0" />,
  branches: <Building2 className="w-4 h-4 shrink-0" />,
  payments: <Receipt className="w-4 h-4 shrink-0" />,
  marketing: <Megaphone className="w-4 h-4 shrink-0" />,
  feedback: <MessageSquareHeart className="w-4 h-4 shrink-0" />,
  analytics: <BarChart3 className="w-4 h-4 shrink-0" />,
  ai_advisor: <MessageSquare className="w-4 h-4 shrink-0" />,
  settings: <Settings className="w-4 h-4 shrink-0" />,
};

export const DashboardShell: React.FC<DashboardShellProps> = (props) => {
  const { lang, theme, activeRole, rbacMatrix, settings, branches } = props;
  const t = UI_COPY[lang];
  const [activeSection, setActiveSection] = useState<DashboardSection>('command_center');
  const [analyticsTargetUnit, setAnalyticsTargetUnit] = useState<AnalyticsUnitId | undefined>(undefined);
  const [activeBranchId, setActiveBranchId] = useState<string>(branches[0]?.id || 'br-1');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allowedSections = DASHBOARD_SECTION_ORDER.filter((sec) =>
    (rbacMatrix[activeRole][sec] || []).includes('view')
  );

  // If the current role lacks permission to activeSection, render clear access state or fallback
  const hasPermission = (sec: DashboardSection, act: PermissionAction) =>
    (rbacMatrix[activeRole][sec] || []).includes(act);

  const canViewActive = hasPermission(activeSection, 'view');

  const navigateTo = (sec: DashboardSection) => {
    setActiveSection(sec);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-[var(--border-hairline)]">
        <div className="font-editorial text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {t.platformName}
        </div>
        <div className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
          {settings.salonName[lang]}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {DASHBOARD_SECTION_ORDER.map((sec) => {
          const permitted = hasPermission(sec, 'view');
          if (!permitted) return null;
          const active = activeSection === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => navigateTo(sec)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] ${
                active
                  ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-champagne)] hover:text-[var(--text-primary)]'
              }`}
            >
              {SECTION_ICONS[sec]}
              <span className="truncate">{t.nav[sec]}</span>
            </button>
          );
        })}
      </nav>

      {/* Authenticated Account, Role Preview & Sign Out in Sidebar Footer */}
      <div className="p-4 border-t border-[var(--border-hairline)] space-y-3 bg-[var(--bg-subtle)]">
        {props.authUser && (
          <div className="pb-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {props.authUser.name[lang]}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate font-mono-nums">
                {t.roles[props.authUser.roleKey]}
              </div>
            </div>
            <button
              type="button"
              onClick={props.onLogout}
              title={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              className="p-2 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)] hover:text-[var(--status-danger-text)] shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {props.authUser?.roleKey === 'owner' && (
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
              {t.rolePreviewLabel}
            </label>
            <select
              value={activeRole}
              onChange={(e) => {
                const nextRole = e.target.value as RoleKey;
                props.onChangeRole(nextRole);
                if (!(rbacMatrix[nextRole][activeSection] || []).includes('view')) {
                  const firstAllowed = DASHBOARD_SECTION_ORDER.find((s) =>
                    (rbacMatrix[nextRole][s] || []).includes('view')
                  );
                  if (firstAllowed) setActiveSection(firstAllowed);
                }
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              {(Object.keys(t.roles) as RoleKey[]).map((rk) => (
                <option key={rk} value={rk}>
                  {t.roles[rk]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 bg-[var(--bg-surface)] border-e border-[var(--border-hairline)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[var(--bg-surface)] border-e border-[var(--border-strong)] z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 end-4 p-2 rounded-lg hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-hairline)] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu"
              className="lg:hidden p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-[var(--text-muted)] hidden sm:inline truncate">
                {settings.salonName[lang]}
              </span>
              <span className="text-[var(--text-muted)] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {t.nav[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {settings.multiBranchEnabled && (
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                aria-label={t.branchLabel}
                className="hidden md:block px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              >
                <option value="all">{t.allBranches}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name[lang]}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={props.onToggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-champagne)] text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.languageToggle}</span>
            </button>

            <button
              type="button"
              onClick={props.onToggleTheme}
              aria-label={theme === 'light' ? t.darkMode : t.lightMode}
              className="p-2 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-champagne)] text-[var(--text-primary)] min-h-[38px] min-w-[38px] flex items-center justify-center shrink-0"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {props.onSwitchToFeedback && (
              <button
                type="button"
                onClick={props.onSwitchToFeedback}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-champagne)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <MessageSquareHeart className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                <span>{t.switchToFeedback}</span>
              </button>
            )}

            <button
              type="button"
              onClick={props.onSwitchToPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-rose)] text-white text-xs font-medium hover:opacity-95 whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.switchToPortal}</span>
            </button>
          </div>
        </header>

        {/* Active Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {props.apiError && (
            <div className="mb-5 p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium flex items-center justify-between gap-3">
              <span>{props.apiError}</span>
              <button type="button" onClick={props.onClearError} className="p-1 hover:opacity-75">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {!canViewActive ? (
            <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center max-w-lg mx-auto space-y-3 mt-10">
              <ShieldAlert className="w-8 h-8 text-[var(--accent-rose)] mx-auto" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t.noPermissionTitle}</h2>
              <p className="text-sm text-[var(--text-secondary)]">{t.noPermissionDesc}</p>
              {allowedSections[0] && (
                <button
                  type="button"
                  onClick={() => setActiveSection(allowedSections[0])}
                  className="px-4 py-2 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium"
                >
                  {t.nav[allowedSections[0]]}
                </button>
              )}
            </div>
          ) : (
            <>
              {activeSection === 'command_center' && (
                <CommandCenterView
                  lang={lang}
                  canViewFinancials={hasPermission('command_center', 'financials')}
                  appointments={props.appointments}
                  services={props.services}
                  staff={props.staff}
                  clients={props.clients}
                  onNavigate={navigateTo}
                />
              )}
              {activeSection === 'calendar' && (
                <CalendarBookingsView
                  lang={lang}
                  appointments={props.appointments}
                  waitlist={props.waitlist}
                  services={props.services}
                  staff={props.staff}
                  branches={props.branches}
                  activeBranchId={settings.multiBranchEnabled ? activeBranchId : branches[0]?.id || 'br-1'}
                  canCreate={hasPermission('calendar', 'create')}
                  canEdit={hasPermission('calendar', 'edit')}
                  canDelete={hasPermission('calendar', 'delete')}
                  onAddAppointment={props.onAddAppointment}
                  onUpdateAppointment={props.onUpdateAppointment}
                  onDeleteAppointment={props.onDeleteAppointment}
                  onAddWaitlist={props.onAddWaitlist}
                  onConvertWaitlist={props.onConvertWaitlist}
                />
              )}
              {activeSection === 'services' && (
                <ServicesView
                  lang={lang}
                  services={props.services}
                  categories={props.categories}
                  staff={props.staff}
                  canCreate={hasPermission('services', 'create')}
                  canEdit={hasPermission('services', 'edit')}
                  canDelete={hasPermission('services', 'delete')}
                  onAddService={props.onAddService}
                  onUpdateService={props.onUpdateService}
                  onDeleteService={props.onDeleteService}
                  onAddCategory={props.onAddCategory}
                />
              )}
              {activeSection === 'staff' && (
                <StaffRbacView
                  lang={lang}
                  staff={props.staff}
                  categories={props.categories}
                  branches={props.branches}
                  appointments={props.appointments}
                  rbacMatrix={rbacMatrix}
                  activeRole={activeRole}
                  canCreate={hasPermission('staff', 'create')}
                  canEdit={hasPermission('staff', 'edit')}
                  onAddStaff={props.onAddStaff}
                  onUpdateStaff={props.onUpdateStaff}
                  onToggleStaffActive={props.onToggleStaffActive}
                  onTogglePermission={props.onTogglePermission}
                />
              )}
              {activeSection === 'clients' && (
                <ClientsView
                  lang={lang}
                  clients={props.clients}
                  appointments={props.appointments}
                  services={props.services}
                  canEdit={hasPermission('clients', 'edit')}
                  onUpdateClientNotes={props.onUpdateClientNotes}
                  onUpdateClient={props.onUpdateClient}
                />
              )}
              {activeSection === 'branches' && (
                <BranchesView
                  lang={lang}
                  branches={props.branches}
                  staff={props.staff}
                  multiBranchEnabled={settings.multiBranchEnabled}
                  canCreate={hasPermission('branches', 'create')}
                  canEdit={hasPermission('branches', 'edit')}
                  onToggleMultiBranch={props.onToggleMultiBranch}
                  onAddBranch={props.onAddBranch}
                  onToggleBranchActive={props.onToggleBranchActive}
                />
              )}
              {activeSection === 'payments' && (
                <PaymentsView
                  lang={lang}
                  transactions={props.transactions}
                  canCreate={hasPermission('payments', 'create')}
                  onAddTransaction={props.onAddTransaction}
                />
              )}
              {activeSection === 'marketing' && (
                <MarketingView
                  lang={lang}
                  campaigns={props.campaigns}
                  canCreate={hasPermission('marketing', 'create')}
                  canEdit={hasPermission('marketing', 'edit')}
                  onAddCampaign={props.onAddCampaign}
                  onToggleCampaign={props.onToggleCampaign}
                />
              )}
              {activeSection === 'feedback' && (
                <FeedbackReviewsView
                  lang={lang}
                  staff={props.staff}
                  services={props.services}
                  settings={settings}
                  canEdit={hasPermission('feedback', 'edit')}
                  onOpenPublicFeedback={() => props.onSwitchToFeedback?.()}
                  onToggleFeedbackEnabled={
                    hasPermission('settings', 'edit')
                      ? (enabled) => props.onUpdateSettings({ ...settings, feedbackEnabled: enabled })
                      : undefined
                  }
                />
              )}
              {activeSection === 'analytics' && (
                <AnalyticsCenterView
                  lang={lang}
                  initialModule={analyticsTargetUnit}
                  onNavigate={navigateTo}
                />
              )}
              {activeSection === 'ai_advisor' && (
                <AiAdvisorView
                  lang={lang}
                  onOpenAnalyticsModule={(unitId) => {
                    setAnalyticsTargetUnit(unitId);
                    setActiveSection('analytics');
                  }}
                />
              )}
              {activeSection === 'settings' && (
                <SettingsView
                  lang={lang}
                  theme={theme}
                  settings={settings}
                  authUser={props.authUser}
                  canEdit={hasPermission('settings', 'edit')}
                  onUpdateSettings={props.onUpdateSettings}
                  onToggleLanguage={props.onToggleLanguage}
                  onToggleTheme={props.onToggleTheme}
                  onNavigate={navigateTo}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
