import React, { useState } from 'react';
import { MapPin, Phone, Plus, X, Building2 } from 'lucide-react';
import type { Branch, Language, StaffMember } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';

interface BranchesViewProps {
  lang: Language;
  branches: Branch[];
  staff: StaffMember[];
  multiBranchEnabled: boolean;
  canCreate: boolean;
  canEdit: boolean;
  onToggleMultiBranch: () => void;
  onAddBranch: (branch: Branch) => void;
  onToggleBranchActive: (id: string) => void;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  lang,
  branches,
  staff,
  multiBranchEnabled,
  canCreate,
  canEdit,
  onToggleMultiBranch,
  onAddBranch,
  onToggleBranchActive,
}) => {
  const t = UI_COPY[lang];
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [roomsCount, setRoomsCount] = useState(4);

  const visibleBranches = multiBranchEnabled ? branches : branches.slice(0, 1);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddBranch({
      id: `br-${Date.now()}`,
      name: { ar: name, en: name },
      city: { ar: city || 'الرياض', en: city || 'Riyadh' },
      address: { ar: address || 'حي الورود', en: address || 'Al Worood District' },
      phone: '+966 11 490 2200',
      hours: { ar: '١٠:٠٠ ص – ١٠:٠٠ م', en: '10:00 AM – 10:00 PM' },
      roomsCount,
      active: true,
      isPrimary: false,
    });
    setName('');
    setCity('');
    setAddress('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.branches.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.branches.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canEdit && (
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={multiBranchEnabled}
                onChange={onToggleMultiBranch}
                className="accent-[var(--accent-rose)]"
              />
              <span>{t.branches.multiBranchToggle}</span>
            </label>
          )}
          {canCreate && multiBranchEnabled && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t.branches.addBranch}</span>
            </button>
          )}
        </div>
      </div>

      {!multiBranchEnabled && (
        <div className="p-4 rounded-xl bg-[var(--bg-champagne)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] flex items-center gap-2.5">
          <Building2 className="w-4 h-4 text-[var(--accent-rose)] shrink-0" />
          <span>
            {lang === 'ar'
              ? 'يعمل هذا الصالون حالياً بوضع الفرع الواحد المستقل. يمكنكِ إضافة فروع متعددة للصالون نفسه أعلاه متى ما توسّع النشاط.'
              : 'This single-salon workspace currently operates in single-branch mode. Enable Multi-Branch mode above whenever you expand locations.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleBranches.map((branch) => {
          const staffCount = staff.filter((s) => s.branchId === branch.id).length;
          return (
            <div
              key={branch.id}
              className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  {branch.isPrimary && (
                    <span className="text-[11px] font-medium text-[var(--accent-rose)] block mb-1">
                      {t.branches.primaryBranch}
                    </span>
                  )}
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">{branch.name[lang]}</h2>
                </div>
                {canEdit && !branch.isPrimary && (
                  <button
                    type="button"
                    onClick={() => onToggleBranchActive(branch.id)}
                    className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {branch.active ? (lang === 'ar' ? 'نشط' : 'Active') : (lang === 'ar' ? 'متوقف' : 'Paused')}
                  </button>
                )}
              </div>

              <div className="space-y-2 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>{branch.city[lang]} · {branch.address[lang]}</span>
                </div>
                <div className="flex items-center gap-2 font-mono-nums">
                  <Phone className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>{branch.phone}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[var(--text-muted)] block">{t.branches.roomsCount}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">{branch.roomsCount}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">{lang === 'ar' ? 'فريق العمل' : 'Staff'}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">{staffCount}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">{t.staff.workingHours}</span>
                  <span className="font-mono-nums text-[var(--text-primary)]">{branch.hours[lang]}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.branches.addBranch}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'اسم الفرع' : 'Branch Name'}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'المدينة' : 'City'}
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">{t.branches.roomsCount}</label>
                <input
                  type="number"
                  min={1}
                  value={roomsCount}
                  onChange={(e) => setRoomsCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'العنوان' : 'Address'}
              </label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-strong)]">
                {t.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]">
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
