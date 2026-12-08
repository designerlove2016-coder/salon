import React, { useState } from 'react';
import { Search, X, Phone, Calendar, Heart, Pencil } from 'lucide-react';
import type { Appointment, ClientProfile, Language, ServiceItem } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { StatusLabel } from '../shared/StatusLabel';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validatePersonName, validateSaudiMobile } from '../../utils/validation';

interface ClientsViewProps {
  lang: Language;
  clients: ClientProfile[];
  appointments: Appointment[];
  services: ServiceItem[];
  canEdit: boolean;
  onUpdateClientNotes: (clientId: string, note: string) => void;
  onUpdateClient?: (
    clientId: string,
    payload: {
      name: { ar: string; en: string };
      phone: string;
      email?: string;
      notes: { ar: string; en: string };
    }
  ) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  lang,
  clients,
  appointments,
  services,
  canEdit,
  onUpdateClientNotes,
  onUpdateClient,
}) => {
  const t = UI_COPY[lang];
  const [segmentFilter, setSegmentFilter] = useState<'all' | ClientProfile['segment']>('all');
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState('');

  const filtered = clients.filter((c) => {
    if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.name.ar.toLowerCase().includes(q) ||
        c.name.en.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    }
    return true;
  });

  const openProfile = (c: ClientProfile) => {
    setSelectedClient(c);
    setNoteDraft(c.notes[lang]);
    setEditMode(false);
    setEditNameAr(c.name.ar);
    setEditNameEn(c.name.en);
    setEditPhone(c.phone);
    setEditEmail(c.email || '');
    setEditError('');
  };

  const handleSaveClientEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !onUpdateClient) return;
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

    const nextNotes = {
      ...selectedClient.notes,
      [lang]: noteDraft,
    };

    onUpdateClient(selectedClient.id, {
      name: { ar: cAr.value, en: cEn.value },
      phone: phoneCheck.value,
      email: editEmail.trim() || undefined,
      notes: nextNotes,
    });

    setSelectedClient({
      ...selectedClient,
      name: { ar: cAr.value, en: cEn.value },
      phone: phoneCheck.value,
      email: editEmail.trim() || undefined,
      notes: nextNotes,
    });
    setEditMode(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.clients.title}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t.clients.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'all', label: t.clients.allSegments },
              { id: 'vip', label: t.clients.vip },
              { id: 'returning', label: t.clients.returning },
              { id: 'new', label: t.clients.new },
              { id: 'at_risk', label: t.clients.at_risk },
            ] as const
          ).map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSegmentFilter(seg.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                segmentFilter === seg.id
                  ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              {seg.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] min-h-[40px]"
          />
        </div>
      </div>

      {/* Clients Table */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-secondary)]">{t.emptyResults}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                <th className="text-start py-3.5 px-4 font-semibold">{lang === 'ar' ? 'العميلة' : 'Client'}</th>
                <th className="text-start py-3.5 px-4 font-semibold">{lang === 'ar' ? 'الشريحة' : 'Segment'}</th>
                <th className="text-end py-3.5 px-4 font-semibold">{t.clients.visitsCount}</th>
                <th className="text-end py-3.5 px-4 font-semibold">{t.clients.totalSpend}</th>
                <th className="text-start py-3.5 px-4 font-semibold">{t.clients.lastVisit}</th>
                <th className="text-end py-3.5 px-4 font-semibold">{t.clients.cancellationsAndNoShow}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.map((client) => (
                <tr
                  key={client.id}
                  onClick={() => openProfile(client)}
                  className="hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[var(--text-primary)]">{client.name[lang]}</div>
                    <div dir="ltr" className="text-xs text-[var(--text-muted)] font-mono-nums inline-block">
                      {client.phone}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)]">
                    {client.rfmLabel[lang]}
                  </td>
                  <td className="py-3.5 px-4 text-end font-mono-nums text-[var(--text-primary)]">
                    {client.visitsCount}
                  </td>
                  <td className="py-3.5 px-4 text-end font-mono-nums font-medium text-[var(--text-primary)]">
                    {client.totalSpend.toLocaleString('en-US')} {t.sar}
                  </td>
                  <td className="py-3.5 px-4 font-mono-nums text-xs text-[var(--text-secondary)]">
                    {client.lastVisitDate}
                  </td>
                  <td className="py-3.5 px-4 text-end font-mono-nums text-xs text-[var(--text-secondary)]">
                    {client.cancellationsCount} / {client.noShowCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Client Profile Modal / Drawer */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-[var(--border-hairline)] flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{selectedClient.name[lang]}</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mt-1">
                  <span dir="ltr" className="inline-flex items-center gap-1 font-mono-nums">
                    <Phone className="w-3.5 h-3.5" />
                    {selectedClient.phone}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedClient.rfmLabel[lang]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedClient.acquisitionSource[lang]}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {canEdit && onUpdateClient && (
                  <button
                    type="button"
                    onClick={() => setEditMode((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t.edit}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedClient(null)}
                  className="p-2 rounded-lg hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {editMode && canEdit && onUpdateClient && (
                <form
                  onSubmit={handleSaveClientEdit}
                  className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] space-y-3"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {lang === 'ar' ? 'تعديل بيانات العميلة' : 'Edit Client Profile'}
                  </div>
                  {editError && (
                    <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">
                      {editError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                        {lang === 'ar' ? 'الاسم (عربي)' : 'Name (Arabic)'}
                      </label>
                      <input
                        required
                        value={editNameAr}
                        onChange={(e) => setEditNameAr(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                        {lang === 'ar' ? 'الاسم (إنجليزي)' : 'Name (English)'}
                      </label>
                      <input
                        required
                        value={editNameEn}
                        onChange={(e) => setEditNameEn(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm min-h-[40px]"
                      />
                    </div>
                  </div>
                  <SaudiPhoneInput
                    lang={lang}
                    required
                    label={t.calendar.clientPhone}
                    value={editPhone}
                    onChange={setEditPhone}
                    showError={Boolean(editError)}
                  />
                  <div>
                    <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                      {lang === 'ar' ? 'البريد الإلكتروني (اختياري)' : 'Email (optional)'}
                    </label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-mono-nums min-h-[40px]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium"
                    >
                      {t.save}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">{t.clients.totalSpend}</span>
                  <span className="text-base font-semibold font-mono-nums text-[var(--text-primary)]">
                    {selectedClient.totalSpend.toLocaleString('en-US')} {t.sar}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">{t.clients.visitsCount}</span>
                  <span className="text-base font-semibold font-mono-nums text-[var(--text-primary)]">
                    {selectedClient.visitsCount}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] block">{t.clients.cancellationsAndNoShow}</span>
                  <span className="text-base font-semibold font-mono-nums text-[var(--text-primary)]">
                    {selectedClient.cancellationsCount} / {selectedClient.noShowCount}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                  <span>{t.clients.favoriteServices}</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedClient.favoriteServiceIds.map((sid) => {
                    const srv = services.find((s) => s.id === sid);
                    return (
                      <span
                        key={sid}
                        className="text-xs text-[var(--text-primary)] px-3 py-1.5 rounded-lg bg-[var(--bg-champagne)]"
                      >
                        {srv?.name[lang]}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">{t.clients.careNotes}</h3>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateClientNotes(selectedClient.id, noteDraft);
                      setSelectedClient({
                        ...selectedClient,
                        notes: { ...selectedClient.notes, [lang]: noteDraft },
                      });
                    }}
                    className="mt-2 px-3.5 py-1.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium"
                  >
                    {t.clients.saveNotes}
                  </button>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t.clients.bookingHistory}</span>
                </h3>
                <div className="space-y-2">
                  {appointments
                    .filter((a) => a.clientId === selectedClient.id)
                    .map((apt) => (
                      <div
                        key={apt.id}
                        className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-mono-nums text-[var(--text-primary)]">
                            {apt.date} · {apt.startTime} · {apt.referenceCode}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {apt.totalPrice} {t.sar}
                          </div>
                        </div>
                        <StatusLabel status={apt.status} lang={lang} />
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

