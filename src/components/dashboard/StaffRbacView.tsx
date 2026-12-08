import React, { useState } from 'react';
import { Shield, UserPlus, Check, X, Clock, Calendar, Pencil } from 'lucide-react';
import type {
  Appointment,
  Branch,
  DashboardSection,
  Language,
  PermissionAction,
  RbacMatrix,
  RoleKey,
  ServiceCategory,
  StaffMember,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { DASHBOARD_SECTION_ORDER } from '../../data/demoData';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validatePersonName, validateSaudiMobile } from '../../utils/validation';

interface StaffRbacViewProps {
  lang: Language;
  staff: StaffMember[];
  categories: ServiceCategory[];
  branches: Branch[];
  appointments: Appointment[];
  rbacMatrix: RbacMatrix;
  activeRole: RoleKey;
  canCreate: boolean;
  canEdit: boolean;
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
  onTogglePermission: (role: RoleKey, section: DashboardSection, action: PermissionAction) => void;
}

const ALL_ROLES: RoleKey[] = [
  'owner',
  'manager',
  'supervisor',
  'receptionist',
  'specialist',
  'analytics_viewer',
];

const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'financials'];

export const StaffRbacView: React.FC<StaffRbacViewProps> = ({
  lang,
  staff,
  categories,
  branches,
  appointments,
  rbacMatrix,
  activeRole,
  canCreate,
  canEdit,
  onAddStaff,
  onUpdateStaff,
  onToggleStaffActive,
  onTogglePermission,
}) => {
  const t = UI_COPY[lang];
  const [tab, setTab] = useState<'team' | 'rbac'>('team');
  const [selectedRbacRole, setSelectedRbacRole] = useState<RoleKey>('manager');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [scheduleMember, setScheduleMember] = useState<StaffMember | null>(null);

  // Invite form
  const [invName, setInvName] = useState('');
  const [invTitle, setInvTitle] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invPhone, setInvPhone] = useState('');
  const [invPassword, setInvPassword] = useState('');
  const [invRole, setInvRole] = useState<RoleKey>('specialist');
  const [invBranch, setInvBranch] = useState(branches[0]?.id || 'br-1');
  const [invError, setInvError] = useState('');

  // Edit form
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editTitleAr, setEditTitleAr] = useState('');
  const [editTitleEn, setEditTitleEn] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<RoleKey>('specialist');
  const [editBranch, setEditBranch] = useState('br-1');
  const [editStart, setEditStart] = useState('10:00');
  const [editEnd, setEditEnd] = useState('18:00');
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState('');

  const openEditModal = (member: StaffMember) => {
    setEditingMember(member);
    setEditNameAr(member.name.ar);
    setEditNameEn(member.name.en);
    setEditTitleAr(member.title.ar);
    setEditTitleEn(member.title.en);
    setEditEmail(member.email);
    setEditPhone(member.phone);
    setEditRole(member.roleKey);
    setEditBranch(member.branchId);
    setEditStart(member.workingHours.start);
    setEditEnd(member.workingHours.end);
    setEditActive(member.active);
    setEditError('');
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    const nameCheck = validatePersonName(invName);
    if (!nameCheck.valid) {
      setInvError(getValidationMessage(nameCheck.error, lang));
      return;
    }
    const phoneCheck = validateSaudiMobile(invPhone);
    if (!phoneCheck.valid) {
      setInvError(getValidationMessage(phoneCheck.error, lang));
      return;
    }
    if (!invEmail.trim()) {
      setInvError(lang === 'ar' ? 'البريد الإلكتروني مطلوب.' : 'Email is required.');
      return;
    }

    const cleanName = nameCheck.value;
    const initials = cleanName
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join(' ');
    onAddStaff({
      id: `st-${Date.now()}`,
      name: { ar: cleanName, en: cleanName },
      title: { ar: invTitle || t.roles[invRole], en: invTitle || t.roles[invRole] },
      roleKey: invRole,
      email: invEmail.trim(),
      phone: phoneCheck.value,
      branchId: invBranch,
      specialties: invRole === 'specialist' ? ['cat-skincare'] : [],
      workingHours: { start: '10:00', end: '18:00' },
      daysOff: { ar: 'الجمعة', en: 'Friday' },
      active: true,
      monthlyBookings: 0,
      revenuePerHour: 0,
      clientRating: 5.0,
      utilizationPercent: 0,
      avatarInitials: { ar: initials, en: initials },
      avatarTone: '#8B6472',
      password: invPassword.length >= 8 ? invPassword : undefined,
    });
    setInvName('');
    setInvTitle('');
    setInvEmail('');
    setInvPhone('');
    setInvPassword('');
    setInviteOpen(false);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setEditError('');

    const cAr = validatePersonName(editNameAr);
    if (!cAr.valid) {
      setEditError(getValidationMessage(cAr.error, lang));
      return;
    }
    const cEn = validatePersonName(editNameEn);
    if (!cEn.valid) {
      setEditError(getValidationMessage(cEn.error, lang));
      return;
    }
    const phoneCheck = validateSaudiMobile(editPhone);
    if (!phoneCheck.valid) {
      setEditError(getValidationMessage(phoneCheck.error, lang));
      return;
    }

    onUpdateStaff(editingMember.id, {
      name: { ar: cAr.value, en: cEn.value },
      title: { ar: editTitleAr.trim() || t.roles[editRole], en: editTitleEn.trim() || t.roles[editRole] },
      email: editEmail.trim(),
      phone: phoneCheck.value,
      roleKey: editRole,
      branchId: editBranch,
      active: editActive,
      workingHours: { start: editStart, end: editEnd },
    });
    setEditingMember(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.staff.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.staff.subtitle}</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setInvError('');
              setInviteOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium whitespace-nowrap shrink-0 min-h-[42px]"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.staff.inviteUser}</span>
          </button>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex items-center p-1 rounded-lg bg-[var(--bg-champagne)] border border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => setTab('team')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'team'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          {t.staff.teamTab} ({staff.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('rbac')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'rbac'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>{t.staff.rbacTab}</span>
        </button>
      </div>

      {/* Team Profiles Grid */}
      {tab === 'team' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {staff.map((member) => {
            const specLabels = member.specialties
              .map((catId) => categories.find((c) => c.id === catId)?.name[lang])
              .filter(Boolean)
              .join(' · ');
            return (
              <div
                key={member.id}
                className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                        style={{ backgroundColor: member.avatarTone }}
                      >
                        {member.avatarInitials[lang]}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[var(--text-primary)] truncate">
                          {member.name[lang]}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] truncate">{member.title[lang]}</p>
                      </div>
                    </div>
                    <span
                      className="text-xs font-medium shrink-0"
                      style={{
                        color: member.active ? 'var(--status-success-text)' : 'var(--status-danger-text)',
                      }}
                    >
                      {member.active ? t.staff.active : t.staff.suspended}
                    </span>
                  </div>

                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                    <span>{t.roles[member.roleKey]}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono-nums">{member.phone}</span>
                    {specLabels && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{specLabels}</span>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs">
                    <div>
                      <span className="text-[var(--text-muted)] block">{t.staff.workingHours}</span>
                      <span className="font-mono-nums text-[var(--text-primary)] font-medium">
                        {member.workingHours.start} – {member.workingHours.end}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">{t.staff.daysOff}</span>
                      <span className="text-[var(--text-primary)] font-medium">{member.daysOff[lang]}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">{t.staff.monthlyBookings}</span>
                      <span className="font-mono-nums text-[var(--text-primary)] font-medium">
                        {member.monthlyBookings}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">{t.staff.utilization}</span>
                      <span className="font-mono-nums text-[var(--text-primary)] font-medium">
                        {member.utilizationPercent}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleMember(member)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-rose)] hover:underline min-h-[36px]"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'جدول الحجوزات' : 'View Schedule'}</span>
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(member)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-rose)] min-h-[36px]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStaffActive(member.id)}
                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[36px]"
                      >
                        {t.staff.toggleStatus}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* RBAC Matrix */}
      {tab === 'rbac' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--bg-champagne)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] leading-relaxed">
            {t.staff.rbacNotice}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ALL_ROLES.map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setSelectedRbacRole(rk)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedRbacRole === rk
                    ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                    : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {t.roles[rk]}
                {rk === activeRole ? (lang === 'ar' ? ' (الدور النشط)' : ' (Active)') : ''}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                  <th className="text-start py-3.5 px-4 text-xs font-semibold text-[var(--text-secondary)]">
                    {lang === 'ar' ? 'القسم داخل اللوحة' : 'Dashboard Module'}
                  </th>
                  {ALL_ACTIONS.map((act) => (
                    <th
                      key={act}
                      className="text-center py-3.5 px-3 text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap"
                    >
                      {t.permissions[act]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {DASHBOARD_SECTION_ORDER.map((sec) => {
                  const granted = rbacMatrix[selectedRbacRole][sec] || [];
                  return (
                    <tr key={sec} className="hover:bg-[var(--bg-subtle)] transition-colors">
                      <td className="py-3 px-4 font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {t.nav[sec]}
                      </td>
                      {ALL_ACTIONS.map((act) => {
                        const checked = granted.includes(act);
                        const lockedOwner = selectedRbacRole === 'owner' && sec === 'staff';
                        return (
                          <td key={act} className="py-3 px-3 text-center">
                            <button
                              type="button"
                              disabled={!canEdit || lockedOwner}
                              onClick={() => onTogglePermission(selectedRbacRole, sec, act)}
                              aria-label={`${t.nav[sec]} - ${t.permissions[act]}`}
                              className={`w-7 h-7 rounded-md inline-flex items-center justify-center border transition-colors ${
                                checked
                                  ? 'bg-[var(--accent-rose)] border-[var(--accent-rose)] text-white'
                                  : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-transparent hover:border-[var(--accent-rose)]'
                              } disabled:opacity-50`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Member Schedule Drawer/Modal */}
      {scheduleMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{scheduleMember.name[lang]}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t.staff.workingHours}: {scheduleMember.workingHours.start} – {scheduleMember.workingHours.end}
                </p>
              </div>
              <button type="button" onClick={() => setScheduleMember(null)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {appointments.filter((a) => a.staffId === scheduleMember.id).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">{t.emptyResults}</p>
              ) : (
                appointments
                  .filter((a) => a.staffId === scheduleMember.id)
                  .map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-medium text-[var(--text-primary)]">{a.clientName[lang]}</div>
                        <div className="text-xs text-[var(--text-muted)] font-mono-nums flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          {a.date} · {a.startTime} ({a.durationMinutes} {t.minutes})
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[var(--accent-rose)]">{t.statuses[a.status]}</span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invite User Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleInviteSubmit}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.staff.inviteUser}</h2>
              <button type="button" onClick={() => setInviteOpen(false)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {invError && (
              <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">
                {invError}
              </div>
            )}
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'المسمى الوظيفي' : 'Job Title'}
              </label>
              <input
                value={invTitle}
                onChange={(e) => setInvTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
              />
            </div>
            <SaudiPhoneInput
              lang={lang}
              required
              label={lang === 'ar' ? 'رقم الجوال' : 'Mobile Number'}
              value={invPhone}
              onChange={setInvPhone}
              showError={Boolean(invError)}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'الدور والصلاحية' : 'Role'}
                </label>
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as RoleKey)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                >
                  {ALL_ROLES.map((rk) => (
                    <option key={rk} value={rk}>
                      {t.roles[rk]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">{t.branchLabel}</label>
                <select
                  value={invBranch}
                  onChange={(e) => setInvBranch(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                type="email"
                required
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="staff@maisonlayla.demo"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'كلمة مرور مبدئية (اختياري، ٨+ أحرف)' : 'Initial Password (optional, 8+ chars)'}
              </label>
              <input
                type="password"
                minLength={8}
                value={invPassword}
                onChange={(e) => setInvPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInviteOpen(false)} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-strong)] min-h-[40px]">
                {t.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] min-h-[40px]">
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Staff Member Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {lang === 'ar' ? 'تعديل بيانات الموظفة' : 'Edit Team Member'}
              </h2>
              <button type="button" onClick={() => setEditingMember(null)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {editError && (
              <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">
                {editError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}
                </label>
                <input
                  required
                  value={editNameAr}
                  onChange={(e) => setEditNameAr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}
                </label>
                <input
                  required
                  value={editNameEn}
                  onChange={(e) => setEditNameEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'المسمى الوظيفي (عربي)' : 'Title (Arabic)'}
                </label>
                <input
                  value={editTitleAr}
                  onChange={(e) => setEditTitleAr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'المسمى الوظيفي (إنجليزي)' : 'Title (English)'}
                </label>
                <input
                  value={editTitleEn}
                  onChange={(e) => setEditTitleEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                />
              </div>
            </div>
            <SaudiPhoneInput
              lang={lang}
              required
              label={lang === 'ar' ? 'رقم الجوال' : 'Mobile Number'}
              value={editPhone}
              onChange={setEditPhone}
              showError={Boolean(editError)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'الدور' : 'Role'}
                </label>
                <select
                  value={editRole}
                  disabled={activeRole !== 'owner'}
                  onChange={(e) => setEditRole(e.target.value as RoleKey)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px] disabled:opacity-60"
                >
                  {ALL_ROLES.map((rk) => (
                    <option key={rk} value={rk}>
                      {t.roles[rk]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">{t.branchLabel}</label>
                <select
                  value={editBranch}
                  onChange={(e) => setEditBranch(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[42px]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name[lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'بداية الدوام' : 'Shift Start'}
                </label>
                <input
                  type="time"
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'نهاية الدوام' : 'Shift End'}
                </label>
                <input
                  type="time"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[42px]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-rose)]"
              />
              <span>{lang === 'ar' ? 'الحساب نشط ويمكنه تسجيل الدخول' : 'Account active and permitted to sign in'}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingMember(null)} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-strong)] min-h-[40px]">
                {t.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] min-h-[40px]">
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
