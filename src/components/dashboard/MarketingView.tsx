import React, { useState } from 'react';
import { Copy, Check, Plus, X, Link2 } from 'lucide-react';
import type { Language, MarketingCampaign } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';

interface MarketingViewProps {
  lang: Language;
  campaigns: MarketingCampaign[];
  canCreate: boolean;
  canEdit: boolean;
  onAddCampaign: (cmp: MarketingCampaign) => void;
  onToggleCampaign: (id: string) => void;
}

export const MarketingView: React.FC<MarketingViewProps> = ({
  lang,
  campaigns,
  canCreate,
  canEdit,
  onAddCampaign,
  onToggleCampaign,
}) => {
  const t = UI_COPY[lang];
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [discountLabel, setDiscountLabel] = useState('');
  const [channel, setChannel] = useState('Instagram');
  const [segment, setSegment] = useState('');

  const handleCopy = (id: string, url: string) => {
    const resolved = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    navigator.clipboard?.writeText(resolved).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanCode = (code || 'LUX15').toUpperCase();
    onAddCampaign({
      id: `cmp-${Date.now()}`,
      name: { ar: name, en: name },
      code: cleanCode,
      discountLabel: { ar: discountLabel || 'عرض خاص ١٥٪', en: discountLabel || '15% Special Offer' },
      channel: { ar: channel, en: channel },
      targetSegment: { ar: segment || 'العميلات الجدد', en: segment || 'New Guests' },
      trackingUrl: `/booking?utm_source=${channel.toLowerCase()}&code=${cleanCode}`,
      clicks: 0,
      requests: 0,
      confirmedBookings: 0,
      estimatedCac: 0,
      revenueGenerated: 0,
      active: true,
    });
    setName('');
    setCode('');
    setDiscountLabel('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.marketing.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.marketing.subtitle}</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.marketing.newCampaign}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {campaigns.map((cmp) => (
          <div
            key={cmp.id}
            className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {cmp.channel[lang]} · {cmp.targetSegment[lang]}
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--text-primary)] mt-1">{cmp.name[lang]}</h2>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onToggleCampaign(cmp.id)}
                    className="text-xs font-medium shrink-0"
                    style={{
                      color: cmp.active ? 'var(--status-success-text)' : 'var(--text-muted)',
                    }}
                  >
                    {cmp.active ? t.staff.active : t.services.paused}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-nums font-semibold px-2.5 py-1 rounded bg-[var(--bg-champagne)] text-[var(--text-primary)]">
                  {cmp.code}
                </span>
                <span className="text-[var(--text-secondary)]">{cmp.discountLabel[lang]}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--border-hairline)] text-xs">
                <div>
                  <span className="text-[var(--text-muted)] block">{t.marketing.clicks}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">{cmp.clicks}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">{t.marketing.requests}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">{cmp.requests}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">{t.marketing.confirmed}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">{cmp.confirmedBookings}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">{t.marketing.cac}</span>
                  <span className="font-mono-nums font-semibold text-[var(--text-primary)]">
                    {cmp.estimatedCac} {t.sar}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] truncate">
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-mono-nums">{cmp.trackingUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(cmp.id, cmp.trackingUrl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] whitespace-nowrap shrink-0"
              >
                {copiedId === cmp.id ? <Check className="w-3.5 h-3.5 text-[var(--status-success-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === cmp.id ? t.marketing.copied : t.marketing.copyLink}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.marketing.newCampaign}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'اسم الحملة' : 'Campaign Name'}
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
                  {lang === 'ar' ? 'كود الخصم' : 'Promo Code'}
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SPRING20"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'القناة' : 'Channel'}
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Google">Google</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'وصف العرض' : 'Offer Details'}
              </label>
              <input
                value={discountLabel}
                onChange={(e) => setDiscountLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'الشريحة المستهدفة' : 'Target Segment'}
              </label>
              <input
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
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
