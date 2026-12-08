import React, { useMemo, useState } from 'react';
import { Plus, AlertTriangle, Clock, UserCheck, X, Check } from 'lucide-react';
import type {
  Appointment,
  BookingStatus,
  Branch,
  Language,
  ServiceItem,
  StaffMember,
  WaitlistEntry,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { StatusLabel } from '../shared/StatusLabel';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validatePersonName, validateSaudiMobile } from '../../utils/validation';

interface CalendarBookingsViewProps {
  lang: Language;
  appointments: Appointment[];
  waitlist: WaitlistEntry[];
  services: ServiceItem[];
  staff: StaffMember[];
  branches: Branch[];
  activeBranchId: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onAddAppointment: (apt: Appointment) => void;
  onUpdateAppointment: (apt: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onAddWaitlist: (entry: WaitlistEntry) => void;
  onConvertWaitlist: (entryId: string, staffId: string, time: string) => void;
}

const TIME_SLOTS = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export const CalendarBookingsView: React.FC<CalendarBookingsViewProps> = ({
  lang,
  appointments,
  waitlist,
  services,
  staff,
  branches,
  activeBranchId,
  canCreate,
  canEdit,
  canDelete,
  onAddAppointment,
  onUpdateAppointment,
  onDeleteAppointment,
  onAddWaitlist,
  onConvertWaitlist,
}) => {
  const t = UI_COPY[lang];
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month' | 'waitlist'>('day');
  const [selectedDate, setSelectedDate] = useState('2026-12-07');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApt, setEditingApt] = useState<Appointment | null>(null);

  // Modal form state
  const [formClientName, setFormClientName] = useState('');
  const [formClientPhone, setFormClientPhone] = useState('');
  const [formServiceIds, setFormServiceIds] = useState<string[]>([services[0]?.id || '']);
  const [formStaffId, setFormStaffId] = useState<string>(staff.find((s) => s.specialties.length > 0)?.id || '');
  const [formDate, setFormDate] = useState('2026-12-07');
  const [formTime, setFormTime] = useState('14:00');
  const [formStatus, setFormStatus] = useState<BookingStatus>('confirmed');
  const [formError, setFormError] = useState('');

  const specialists = staff.filter((s) => s.specialties.length > 0 && s.active);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      if (activeBranchId !== 'all' && apt.branchId !== activeBranchId) return false;
      if (staffFilter !== 'all' && apt.staffId !== staffFilter) return false;
      if (serviceFilter !== 'all' && !apt.serviceIds.includes(serviceFilter)) return false;
      if (viewMode === 'day' && apt.date !== selectedDate) return false;
      return true;
    });
  }, [appointments, activeBranchId, staffFilter, serviceFilter, viewMode, selectedDate]);

  const formDuration = useMemo(() => {
    return formServiceIds.reduce((sum, id) => {
      const s = services.find((srv) => srv.id === id);
      return sum + (s?.durationMinutes ?? 60);
    }, 0);
  }, [formServiceIds, services]);

  const formTotalPrice = useMemo(() => {
    return formServiceIds.reduce((sum, id) => {
      const s = services.find((srv) => srv.id === id);
      return sum + (s?.discountedPrice ?? s?.price ?? 0);
    }, 0);
  }, [formServiceIds, services]);

  // Live conflict checker
  const conflictAppointment = useMemo(() => {
    if (!formStaffId || formStaffId === 'any') return null;
    const startA = toMinutes(formTime);
    const endA = startA + Math.max(30, formDuration);
    return appointments.find((apt) => {
      if (editingApt && apt.id === editingApt.id) return false;
      if (apt.status === 'cancelled' || apt.status === 'no_show') return false;
      if (apt.date !== formDate) return false;
      if (apt.staffId !== formStaffId) return false;
      const startB = toMinutes(apt.startTime);
      const endB = startB + apt.durationMinutes;
      return startA < endB && endA > startB;
    });
  }, [appointments, editingApt, formDate, formTime, formDuration, formStaffId]);

  const openNewModal = (presetTime?: string) => {
    setEditingApt(null);
    setFormClientName('');
    setFormClientPhone('');
    setFormServiceIds([services[0]?.id || '']);
    setFormStaffId(specialists[0]?.id || 'any');
    setFormDate(selectedDate);
    setFormTime(presetTime || '13:00');
    setFormStatus('confirmed');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (apt: Appointment) => {
    setEditingApt(apt);
    setFormClientName(apt.clientName[lang]);
    setFormClientPhone(apt.clientPhone);
    setFormServiceIds(apt.serviceIds);
    setFormStaffId(apt.staffId);
    setFormDate(apt.date);
    setFormTime(apt.startTime);
    setFormStatus(apt.status);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (conflictAppointment) return;
    setFormError('');

    const nameCheck = validatePersonName(formClientName);
    if (!nameCheck.valid) {
      setFormError(getValidationMessage(nameCheck.error, lang));
      return;
    }

    const phoneCheck = validateSaudiMobile(formClientPhone);
    if (!phoneCheck.valid) {
      setFormError(getValidationMessage(phoneCheck.error, lang));
      return;
    }

    const payload: Appointment = {
      id: editingApt ? editingApt.id : `apt-${Date.now()}`,
      referenceCode: editingApt
        ? editingApt.referenceCode
        : `REQ-2026-${Math.floor(4820 + Math.random() * 900)}`,
      clientId: editingApt ? editingApt.clientId : `cl-temp-${Date.now()}`,
      clientName: editingApt
        ? { ...editingApt.clientName, [lang]: nameCheck.value }
        : { ar: nameCheck.value, en: nameCheck.value },
      clientPhone: phoneCheck.value,
      serviceIds: formServiceIds,
      staffId: formStaffId,
      branchId: activeBranchId === 'all' ? branches[0]?.id || 'br-1' : activeBranchId,
      date: formDate,
      startTime: formTime,
      durationMinutes: formDuration || 60,
      totalPrice: formTotalPrice,
      status: formStatus,
      source: editingApt ? editingApt.source : 'salon_desk',
    };

    if (editingApt) {
      onUpdateAppointment(payload);
    } else {
      onAddAppointment(payload);
    }
    setModalOpen(false);
  };

  const handleMoveToWaitlist = () => {
    setFormError('');
    const nameCheck = validatePersonName(formClientName);
    if (!nameCheck.valid) {
      setFormError(getValidationMessage(nameCheck.error, lang));
      return;
    }
    const phoneCheck = validateSaudiMobile(formClientPhone);
    if (!phoneCheck.valid) {
      setFormError(getValidationMessage(phoneCheck.error, lang));
      return;
    }

    onAddWaitlist({
      id: `wl-${Date.now()}`,
      clientName: { ar: nameCheck.value, en: nameCheck.value },
      clientPhone: phoneCheck.value,
      serviceId: formServiceIds[0] || services[0]?.id || '',
      preferredStaffId: formStaffId,
      preferredDate: formDate,
      preferredWindow: { ar: `قريب من ${formTime}`, en: `Around ${formTime}` },
      createdAt: '2026-12-07',
    });
    setModalOpen(false);
    setViewMode('waitlist');
  };

  const weekDays = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
  const monthDays = Array.from({ length: 14 }, (_, idx) => {
    const dayNum = String(idx + 1).padStart(2, '0');
    return `2026-12-${dayNum}`;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.calendar.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.calendar.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canCreate && (
            <button
              type="button"
              onClick={() => openNewModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[42px]"
            >
              <Plus className="w-4 h-4" />
              <span>{t.calendar.newBooking}</span>
            </button>
          )}
        </div>
      </div>

      {/* Toolbar: View Tabs + Filters */}
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-[var(--bg-champagne)] self-start">
          {(
            [
              { id: 'day', label: t.calendar.dayView },
              { id: 'week', label: t.calendar.weekView },
              { id: 'month', label: t.calendar.monthView },
              { id: 'waitlist', label: `${t.calendar.waitlistTab} (${waitlist.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'day' && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono-nums min-h-[38px]"
            />
          )}

          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            aria-label={t.calendar.filterByStaff}
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] min-h-[38px]"
          >
            <option value="all">{t.calendar.allStaff}</option>
            {specialists.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name[lang]}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            aria-label={t.calendar.filterByService}
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] min-h-[38px]"
          >
            <option value="all">{t.calendar.allServices}</option>
            {services.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.name[lang]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Day View */}
      {viewMode === 'day' && (
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="divide-y divide-[var(--border-hairline)]">
            {TIME_SLOTS.map((slot) => {
              const slotApts = filteredAppointments.filter((a) => a.startTime.startsWith(slot.slice(0, 2)));
              return (
                <div key={slot} className="grid grid-cols-1 md:grid-cols-12 min-h-[68px]">
                  <div className="md:col-span-2 p-4 bg-[var(--bg-subtle)] flex items-center justify-between md:justify-start gap-2 border-b md:border-b-0 md:border-e border-[var(--border-hairline)]">
                    <span className="font-mono-nums text-sm font-medium text-[var(--text-primary)]">{slot}</span>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => openNewModal(slot)}
                        className="text-xs text-[var(--accent-rose)] hover:underline"
                      >
                        + {t.add}
                      </button>
                    )}
                  </div>
                  <div className="md:col-span-10 p-3 flex flex-wrap gap-3 items-center">
                    {slotApts.length === 0 ? (
                      <span className="text-xs text-[var(--text-muted)]">
                        {lang === 'ar' ? 'متاح للحجز' : 'Available'}
                      </span>
                    ) : (
                      slotApts.map((apt) => {
                        const specialist = staff.find((s) => s.id === apt.staffId);
                        const srvNames = apt.serviceIds
                          .map((id) => services.find((s) => s.id === id)?.name[lang])
                          .filter(Boolean)
                          .join(' + ');
                        return (
                          <div
                            key={apt.id}
                            className="flex-1 min-w-[260px] max-w-md p-3.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-strong)] flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm text-[var(--text-primary)] truncate">
                                  {apt.clientName[lang]}
                                </span>
                                <span className="text-xs font-mono-nums text-[var(--text-muted)]">
                                  {apt.referenceCode}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-secondary)] truncate">{srvNames}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                                <span>{specialist ? specialist.name[lang] : t.portal.anySpecialist}</span>
                                <span aria-hidden="true">·</span>
                                <span>{apt.durationMinutes} {t.minutes}</span>
                                <span aria-hidden="true">·</span>
                                <span>{apt.totalPrice} {t.sar}</span>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2 shrink-0">
                              <StatusLabel status={apt.status} lang={lang} />
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(apt)}
                                  className="text-xs text-[var(--accent-rose)] hover:underline"
                                >
                                  {t.edit}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const dayApts = filteredAppointments.filter((a) => a.date === day);
            return (
              <div
                key={day}
                className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col gap-3 min-h-[240px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(day);
                      setViewMode('day');
                    }}
                    className="font-mono-nums text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-rose)]"
                  >
                    {day}
                  </button>
                  <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                    {dayApts.length}
                  </span>
                </div>
                <div className="space-y-2 flex-1">
                  {dayApts.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] pt-2">
                      {lang === 'ar' ? 'لا توجد مواعيد' : 'No bookings'}
                    </p>
                  ) : (
                    dayApts.map((apt) => (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => canEdit && openEditModal(apt)}
                        className="w-full text-start p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-rose)] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-nums text-xs font-semibold text-[var(--accent-rose)]">
                            {apt.startTime}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] truncate">
                            {t.statuses[apt.status]}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {apt.clientName[lang]}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Month View */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {monthDays.map((day) => {
            const count = filteredAppointments.filter((a) => a.date === day).length;
            const isSelected = day === selectedDate;
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  setSelectedDate(day);
                  setViewMode('day');
                }}
                className={`p-4 rounded-xl border text-start transition-colors min-h-[104px] flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[var(--bg-champagne)] border-[var(--accent-rose)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span className="font-mono-nums text-sm font-semibold text-[var(--text-primary)]">
                  {day.slice(8)} Dec
                </span>
                <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {count > 0
                    ? lang === 'ar'
                      ? `${count} مواعيد`
                      : `${count} bookings`
                    : lang === 'ar'
                    ? 'متاح'
                    : 'Open'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Waitlist Tab */}
      {viewMode === 'waitlist' && (
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          {waitlist.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
              {t.emptyResults}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {waitlist.map((entry) => {
                const srv = services.find((s) => s.id === entry.serviceId);
                return (
                  <div
                    key={entry.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {entry.clientName[lang]}
                        </span>
                        <span dir="ltr" className="text-xs font-mono-nums text-[var(--text-muted)]">
                          {entry.clientPhone}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                        <span>{srv?.name[lang]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums">{entry.preferredDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.preferredWindow[lang]}</span>
                      </div>
                    </div>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => onConvertWaitlist(entry.id, specialists[0]?.id || 'st-reem', '16:00')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium whitespace-nowrap shrink-0"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{t.calendar.convertWaitlist}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* New / Edit Booking Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {editingApt ? (lang === 'ar' ? 'تعديل الموعد' : 'Edit Appointment') : t.calendar.newBooking}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBooking} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.calendar.clientName}
                  </label>
                  <input
                    required
                    value={formClientName}
                    onChange={(e) => {
                      setFormClientName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder={lang === 'ar' ? 'حروف عربية أو إنجليزية فقط' : 'Arabic or English letters only'}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] min-h-[44px]"
                  />
                </div>
                <SaudiPhoneInput
                  lang={lang}
                  required
                  label={t.calendar.clientPhone}
                  value={formClientPhone}
                  onChange={(val) => {
                    setFormClientPhone(val);
                    if (formError) setFormError('');
                  }}
                  showError={Boolean(formError)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t.calendar.selectServices}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  {services.map((srv) => {
                    const checked = formServiceIds.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() =>
                          setFormServiceIds((prev) =>
                            prev.includes(srv.id)
                              ? prev.length > 1
                                ? prev.filter((x) => x !== srv.id)
                                : prev
                              : [...prev, srv.id]
                          )
                        }
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs text-start transition-colors ${
                          checked
                            ? 'bg-[var(--accent-rose-soft)] text-[var(--text-primary)] font-medium'
                            : 'hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span className="truncate">{srv.name[lang]}</span>
                        {checked && <Check className="w-3.5 h-3.5 text-[var(--accent-rose)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.calendar.selectStaff}
                  </label>
                  <select
                    value={formStaffId}
                    onChange={(e) => setFormStaffId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {specialists.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name[lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.calendar.date}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.calendar.time}
                  </label>
                  <select
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] font-mono-nums"
                  >
                    {TIME_SLOTS.map((ts) => (
                      <option key={ts} value={ts}>
                        {ts}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t.calendar.status}
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as BookingStatus)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                >
                  {(Object.keys(t.statuses) as BookingStatus[]).map((stKey) => (
                    <option key={stKey} value={stKey}>
                      {t.statuses[stKey]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Conflict Warning */}
              {conflictAppointment && (
                <div className="p-3.5 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs space-y-2">
                  <div className="flex items-start gap-2 font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t.calendar.conflictDetected}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono-nums">
                      {conflictAppointment.startTime} · {conflictAppointment.clientName[lang]}
                    </span>
                    <button
                      type="button"
                      onClick={handleMoveToWaitlist}
                      className="underline font-semibold"
                    >
                      {t.calendar.addToWaitlist}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)]">
                <div className="text-xs text-[var(--text-secondary)] font-mono-nums">
                  {formDuration} {t.minutes} · {formTotalPrice} {t.sar}
                </div>
                <div className="flex items-center gap-2">
                  {editingApt && canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteAppointment(editingApt.id);
                        setModalOpen(false);
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                    >
                      {t.delete}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] text-[var(--text-secondary)]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={Boolean(conflictAppointment)}
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] disabled:opacity-40"
                  >
                    {t.save}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
