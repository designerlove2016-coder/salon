import React, { useEffect, useState } from 'react';
import {
  Check,
  Sun,
  Moon,
  Globe,
  Shield,
  Download,
  KeyRound,
  FileText,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { DashboardSection, Language, SalonSettings, ThemeMode } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { GENERATED_IMAGES } from '../../data/demoData';
import { LuxImage } from '../shared/LuxImage';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validateSaudiMobile } from '../../utils/validation';
import { api, type AuthUser } from '../../services/api';

interface SettingsViewProps {
  lang: Language;
  theme: ThemeMode;
  settings: SalonSettings;
  authUser: AuthUser | null;
  canEdit: boolean;
  onUpdateSettings: (next: SalonSettings) => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onNavigate: (sec: DashboardSection) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  theme,
  settings,
  authUser,
  canEdit,
  onUpdateSettings,
  onToggleLanguage,
  onToggleTheme,
  onNavigate,
}) => {
  const t = UI_COPY[lang];
  const [draft, setDraft] = useState<SalonSettings>(settings);
  const [savedToast, setSavedToast] = useState(false);
  const [formError, setFormError] = useState('');

  // Security & Governance state
  const [mfaEnabled, setMfaEnabled] = useState<boolean>(Boolean(authUser?.mfaEnabled));
  const [emailVerified, setEmailVerified] = useState<boolean>(Boolean(authUser?.emailVerified));
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyPreview, setVerifyPreview] = useState('');
  const [securityFeedback, setSecurityFeedback] = useState('');
  const [backupChecksum, setBackupChecksum] = useState('');
  const [auditLogs, setAuditLogs] = useState<
    { id: string; actor_role: string; action: string; resource_type: string; resource_id: string; created_at: string }[]
  >([]);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    setMfaEnabled(Boolean(authUser?.mfaEnabled));
    setEmailVerified(Boolean(authUser?.emailVerified));
  }, [authUser]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const phoneCheck = validateSaudiMobile(draft.whatsappNumber);
    if (!phoneCheck.valid) {
      setFormError(getValidationMessage(phoneCheck.error, lang));
      return;
    }

    onUpdateSettings({
      ...draft,
      whatsappNumber: phoneCheck.value,
      feedbackEnabled: draft.feedbackEnabled !== false,
      dataRetentionDays: draft.dataRetentionDays ?? 365,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  const handleToggleMfa = async () => {
    try {
      const res = await api.toggleMfa(!mfaEnabled);
      setMfaEnabled(res.mfaEnabled);
      setSecurityFeedback(
        res.mfaEnabled
          ? lang === 'ar'
            ? 'تم تفعيل التحقق بخطوتين (2FA) لحسابكِ.'
            : 'Two-factor authentication enabled for your account.'
          : lang === 'ar'
          ? 'تم إيقاف التحقق بخطوتين.'
          : 'Two-factor authentication disabled.'
      );
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Failed to update 2FA');
    }
  };

  const handleRequestVerification = async () => {
    try {
      const res = await api.requestVerification();
      setVerifyPreview(res.stagingVerificationCode || '');
      setSecurityFeedback(
        res.stagingVerificationCode
          ? `${lang === 'ar' ? 'رمز التحقق:' : 'Verification code:'} ${res.stagingVerificationCode}`
          : lang === 'ar'
          ? 'تم إرسال رمز التحقق.'
          : 'Verification code dispatched.'
      );
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Verification request failed');
    }
  };

  const handleVerifyContact = async () => {
    if (!verifyCode.trim()) return;
    try {
      await api.verifyContact(verifyCode.trim());
      setEmailVerified(true);
      setVerifyCode('');
      setVerifyPreview('');
      setSecurityFeedback(lang === 'ar' ? 'تم توثيق البريد الإلكتروني بنجاح.' : 'Contact verified successfully.');
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Invalid code');
    }
  };

  const handleExportBackup = async () => {
    try {
      const res = await api.exportBackup();
      setBackupChecksum(res.checksum);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `serene-backup-${settings.slug}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSecurityFeedback(
        lang === 'ar'
          ? 'تم تصدير النسخة الاحتياطية مع بصمة التحقق SHA-256.'
          : 'Salon backup exported with SHA-256 checksum.'
      );
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Backup export failed');
    }
  };

  const handleVerifyBackupIntegrity = async () => {
    try {
      const res = await api.exportBackup();
      const verify = await api.verifyBackupIntegrity(res.checksum, res.snapshot);
      setBackupChecksum(verify.checksum);
      setSecurityFeedback(
        lang === 'ar'
          ? `تم التحقق من سلامة الاستعادة بنجاح (${verify.counts.services || 0} خدمة · ${verify.counts.bookings || 0} حجز).`
          : `Backup integrity verified (${verify.counts.services || 0} services · ${verify.counts.bookings || 0} bookings).`
      );
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleRunRetention = async () => {
    try {
      const res = await api.runRetentionCleanup();
      setSecurityFeedback(
        lang === 'ar'
          ? `تم تنفيذ سياسة الاحتفاظ بالبيانات (${res.retentionDays} يوماً) — سجلات منقّحة: ${res.anonymizedCount}`
          : `PDPL retention cleanup complete (${res.retentionDays} days) — anonymized records: ${res.anonymizedCount}`
      );
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Retention cleanup failed');
    }
  };

  const handleLoadAuditLogs = async () => {
    try {
      const res = await api.fetchAuditLogs();
      setAuditLogs(res.logs);
    } catch (err) {
      setSecurityFeedback(err instanceof Error ? err.message : 'Unable to load audit logs');
    }
  };

  const bookingOriginUrl = typeof window !== 'undefined' ? `${window.location.origin}/booking` : '/booking';
  const feedbackOriginUrl = typeof window !== 'undefined' ? `${window.location.origin}/feedback` : '/feedback';

  return (
    <div className="space-y-6 max-w-4xl">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.settings.title}</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">{t.settings.subtitle}</p>
          </div>
          {canEdit && (
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium self-start min-h-[42px]"
            >
              {t.save}
            </button>
          )}
        </div>

        {formError && (
          <div className="p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium">
            {formError}
          </div>
        )}

        {savedToast && (
          <div className="p-3.5 rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success-text)] text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{t.settings.savedSuccess}</span>
          </div>
        )}

        {/* Salon Profile & Single-Salon Public Routes */}
        <section className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings.salonProfile}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'اسم الصالون (عربي)' : 'Salon Name (Arabic)'}
              </label>
              <input
                disabled={!canEdit}
                value={draft.salonName.ar}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    salonName: { ...draft.salonName, ar: e.target.value },
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'اسم الصالون (إنجليزي)' : 'Salon Name (English)'}
              </label>
              <input
                disabled={!canEdit}
                value={draft.salonName.en}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    salonName: { ...draft.salonName, en: e.target.value },
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'رابط بوابة الحجز العام' : 'Public Booking Route'}
              </label>
              <div dir="ltr" className="px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-champagne)] text-xs font-mono-nums text-[var(--text-primary)] truncate">
                {bookingOriginUrl}
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'رابط استبيان رضا العميلات' : 'Public Feedback Survey Route'}
              </label>
              <div dir="ltr" className="px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-champagne)] text-xs font-mono-nums text-[var(--text-primary)] truncate">
                {feedbackOriginUrl}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              {lang === 'ar' ? 'النبذة التعريفية' : 'About Salon'}
            </label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={draft.about[lang]}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  about: { ...draft.about, [lang]: e.target.value },
                })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
            />
          </div>

          <div>
            <span className="block text-xs text-[var(--text-secondary)] mb-2">
              {lang === 'ar' ? 'معرض صور الصالون' : 'Salon Sanctuary Gallery'}
            </span>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl overflow-hidden">
                <LuxImage src={GENERATED_IMAGES.hero} alt={draft.salonName[lang]} aspectClass="aspect-[16/9]" />
              </div>
              <div className="rounded-xl overflow-hidden">
                <LuxImage src={GENERATED_IMAGES.skincare} alt="Skincare suite" aspectClass="aspect-[16/9]" />
              </div>
              <div className="rounded-xl overflow-hidden">
                <LuxImage src={GENERATED_IMAGES.spa} alt="Spa suite" aspectClass="aspect-[16/9]" />
              </div>
            </div>
          </div>
        </section>

        {/* Booking & Cancellation Rules */}
        <section className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings.bookingRules}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'ساعات العمل' : 'Operating Hours'}
              </label>
              <input
                disabled={!canEdit}
                value={draft.workingHoursSummary[lang]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    workingHoursSummary: { ...draft.workingHoursSummary, [lang]: e.target.value },
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'الفاصل بين المواعيد (دقيقة)' : 'Buffer Between Bookings (min)'}
              </label>
              <input
                type="number"
                disabled={!canEdit}
                value={draft.bookingBufferMinutes}
                onChange={(e) => setDraft({ ...draft, bookingBufferMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              {lang === 'ar' ? 'سياسة الإلغاء والتعديل' : 'Cancellation Policy'}
            </label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={draft.cancellationPolicy[lang]}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cancellationPolicy: { ...draft.cancellationPolicy, [lang]: e.target.value },
                })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
            />
          </div>
        </section>

        {/* WhatsApp, Feedback Survey & PDPL Retention */}
        <section className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings.whatsappIntegration}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <SaudiPhoneInput
              lang={lang}
              required
              disabled={!canEdit}
              label={lang === 'ar' ? 'رقم واتساب استقبال الطلبات' : 'Salon WhatsApp Number'}
              value={draft.whatsappNumber}
              onChange={(val) => {
                setDraft({ ...draft, whatsappNumber: val });
                if (formError) setFormError('');
              }}
              showError={Boolean(formError)}
            />
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                {lang === 'ar' ? 'فترة الاحتفاظ ببيانات الاستبيانات (PDPL)' : 'Feedback Data Retention (PDPL)'}
              </label>
              <select
                disabled={!canEdit}
                value={draft.dataRetentionDays ?? 365}
                onChange={(e) => setDraft({ ...draft, dataRetentionDays: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
              >
                <option value={90}>{lang === 'ar' ? '٩٠ يوماً' : '90 Days'}</option>
                <option value={180}>{lang === 'ar' ? '١٨٠ يوماً' : '180 Days'}</option>
                <option value={365}>{lang === 'ar' ? '٣٦٥ يوماً (سنة)' : '365 Days (1 Year)'}</option>
                <option value={730}>{lang === 'ar' ? '٧٣٠ يوماً (سنتان)' : '730 Days (2 Years)'}</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer gap-4">
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {lang === 'ar' ? 'تفعيل رابط استبيان رضا العميلات (/feedback)' : 'Enable Public Customer Feedback Survey (/feedback)'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {lang === 'ar'
                  ? 'عند الإيقاف، تظهر رسالة إغلاق مهذبة في /feedback ولا تُقبل ردود جديدة.'
                  : 'When disabled, /feedback shows a polite closed notice and rejects new submissions.'}
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draft.feedbackEnabled !== false}
              onChange={(e) => setDraft({ ...draft, feedbackEnabled: e.target.checked })}
              className="w-4 h-4 accent-[var(--accent-rose)] shrink-0"
            />
          </label>
        </section>
      </form>

      {/* Account Security, Backups & Audit Logs */}
      {authUser && (
        <section className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {lang === 'ar' ? 'الأمان والنسخ الاحتياطي وسجل التدقيق' : 'Security, Backups & Audit Logs'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {authUser.email} · {t.roles[authUser.roleKey]}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleMfa()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                <span>
                  {mfaEnabled
                    ? lang === 'ar'
                      ? 'إيقاف التحقق بخطوتين (مفعّل)'
                      : 'Disable 2FA (Active)'
                    : lang === 'ar'
                    ? 'تفعيل التحقق بخطوتين (2FA)'
                    : 'Enable 2FA'}
                </span>
              </button>

              {authUser.roleKey === 'owner' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleExportBackup()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تصدير نسخة احتياطية' : 'Export Backup'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleVerifyBackupIntegrity()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success-text)]" />
                    <span>{lang === 'ar' ? 'فحص سلامة النسخة' : 'Verify Restore'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRunRetention()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                    <span>{lang === 'ar' ? 'تنفيذ تنقيح PDPL' : 'Run PDPL Cleanup'}</span>
                  </button>
                </>
              )}

              {(authUser.roleKey === 'owner' || authUser.roleKey === 'manager') && (
                <button
                  type="button"
                  onClick={() => void handleLoadAuditLogs()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)]"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'عرض سجل التدقيق' : 'View Audit Log'}</span>
                </button>
              )}
            </div>
          </div>

          {!emailVerified && (
            <div className="p-3.5 rounded-lg bg-[var(--bg-champagne)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-primary)]">
                {lang === 'ar' ? 'حالة التحقق من جهة الاتصال: بانتظار التوثيق' : 'Contact verification status: Pending'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRequestVerification()}
                  className="px-3 py-1.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]"
                >
                  {lang === 'ar' ? 'طلب رمز تحقق' : 'Send Code'}
                </button>
                {verifyPreview && (
                  <>
                    <input
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                      placeholder="123456"
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-nums"
                    />
                    <button
                      type="button"
                      onClick={() => void handleVerifyContact()}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent-rose)] text-white"
                    >
                      {lang === 'ar' ? 'تأكيد' : 'Verify'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {securityFeedback && (
            <div className="p-3 rounded-lg bg-[var(--status-info-bg)] text-[var(--status-info-text)] text-xs">
              {securityFeedback}
            </div>
          )}

          {backupChecksum && (
            <div dir="ltr" className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-mono-nums break-all">
              SHA-256: {backupChecksum}
            </div>
          )}

          {auditLogs.length > 0 && (
            <div className="rounded-lg border border-[var(--border-hairline)] overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الوقت' : 'Timestamp'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الدور' : 'Role'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'العملية' : 'Action'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المورد' : 'Resource'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 font-mono-nums text-[var(--text-muted)]">
                        {log.created_at.replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="py-2 px-3">{log.actor_role}</td>
                      <td className="py-2 px-3 font-medium">{log.action}</td>
                      <td className="py-2 px-3 font-mono-nums text-[var(--text-secondary)]">
                        {log.resource_type} {log.resource_id ? `· ${log.resource_id}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Appearance, Language & RBAC Shortcut */}
      <section className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.settings.appearanceLanguage}</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {lang === 'ar' ? 'تخصيص اللغة والوضع الليلي وصلاحيات المستخدمات' : 'Language, appearance mode & RBAC access'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)]"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.languageToggle}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)]"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{theme === 'light' ? t.darkMode : t.lightMode}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('staff')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--accent-rose)]"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{t.staff.rbacTab}</span>
          </button>
        </div>
      </section>
    </div>
  );
};

