import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  MessageSquareHeart,
} from 'lucide-react';
import type {
  FeedbackComplaintStatus,
  FeedbackDashboardData,
  FeedbackSurveyRecord,
  Language,
  SalonSettings,
  ServiceItem,
  StaffMember,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { COMPLAINT_CATEGORIES, getReactionOptionForScore } from '../../data/feedbackQuestions';
import { api } from '../../services/api';

interface FeedbackReviewsViewProps {
  lang: Language;
  staff: StaffMember[];
  services: ServiceItem[];
  settings: SalonSettings;
  canEdit: boolean;
  onOpenPublicFeedback: () => void;
  onToggleFeedbackEnabled?: (enabled: boolean) => void;
}

export const FeedbackReviewsView: React.FC<FeedbackReviewsViewProps> = ({
  lang,
  staff,
  services,
  settings,
  canEdit,
  onOpenPublicFeedback,
  onToggleFeedbackEnabled,
}) => {
  const t = UI_COPY[lang];
  const [data, setData] = useState<FeedbackDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedSurvey, setCopiedSurvey] = useState(false);

  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [staffFilter, setStaffFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Inline resolution editing per response
  const [drafts, setDrafts] = useState<
    Record<string, { status: FeedbackComplaintStatus; category: string; note: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const activeFilters = {
    from: fromDate || undefined,
    to: toDate || undefined,
    staffId: staffFilter || undefined,
    serviceId: serviceFilter || undefined,
    complaintStatus: statusFilter || undefined,
    complaintCategory: categoryFilter || undefined,
  };

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.fetchDashboardFeedback({
        from: fromDate || undefined,
        to: toDate || undefined,
        staffId: staffFilter || undefined,
        serviceId: serviceFilter || undefined,
        complaintStatus: statusFilter || undefined,
        complaintCategory: categoryFilter || undefined,
      });
      setData(res);
      const nextDrafts: Record<string, { status: FeedbackComplaintStatus; category: string; note: string }> = {};
      for (const r of res.responses) {
        nextDrafts[r.id] = {
          status: r.complaintStatus,
          category: r.complaintCategory,
          note: r.complaintNote,
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feedback analytics.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, staffFilter, serviceFilter, statusFilter, categoryFilter]);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const surveyUrl = typeof window !== 'undefined' ? `${window.location.origin}/feedback` : '/feedback';
  const waDigits = settings.whatsappNumber.replace(/\D/g, '');
  const waShareMessage =
    lang === 'ar'
      ? `سعدنا بزيارتكِ اليوم في ${settings.salonName.ar}. يسعدنا سماع رأيكِ في ١–٢ دقيقة عبر الرابط: ${surveyUrl}`
      : `Thank you for visiting ${settings.salonName.en} today! We would love your 1–2 min feedback: ${surveyUrl}`;

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(surveyUrl).catch(() => {});
    setCopiedSurvey(true);
    setTimeout(() => setCopiedSurvey(false), 1800);
  };

  const handleExport = async (format: 'csv' | 'excel') => {
    try {
      await api.downloadFeedbackExport(format, activeFilters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleSaveResolution = async (record: FeedbackSurveyRecord) => {
    const draft = drafts[record.id];
    if (!draft) return;
    setSavingId(record.id);
    setError('');
    try {
      await api.updateFeedbackComplaint(record.id, {
        complaintStatus: draft.status,
        complaintCategory: draft.category,
        complaintNote: draft.note,
      });
      await loadFeedback();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update complaint resolution.');
    } finally {
      setSavingId(null);
    }
  };

  const statusLabels: Record<FeedbackComplaintStatus, { ar: string; en: string; color: string }> = {
    none: { ar: 'بلا شكوى', en: 'No Complaint', color: 'var(--text-muted)' },
    open: { ar: 'مفتوحة', en: 'Open', color: 'var(--status-danger-text)' },
    in_progress: { ar: 'قيد المتابعة', en: 'In Progress', color: 'var(--status-warning-text)' },
    resolved: { ar: 'تمت المعالجة', en: 'Resolved', color: 'var(--status-success-text)' },
  };

  const specialists = staff.filter((s) => s.specialties.length > 0);
  const kpis = data?.kpis;
  const isEnabled = data?.feedbackEnabled ?? settings.feedbackEnabled !== false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.feedback.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.feedback.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.feedback.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExport('excel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.feedback.exportExcel}</span>
          </button>
        </div>
      </div>

      {/* Survey Sharing Bar */}
      <section className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <MessageSquareHeart className="w-4 h-4 text-[var(--accent-rose)]" />
            <span>{t.feedback.shareSurveyTitle}</span>
            <span aria-hidden="true">·</span>
            <span
              style={{
                color: isEnabled ? 'var(--status-success-text)' : 'var(--status-danger-text)',
              }}
            >
              {isEnabled ? t.feedback.surveyEnabledLabel : t.feedback.surveyDisabledLabel}
            </span>
          </div>
          <div dir="ltr" className="text-xs font-mono-nums text-[var(--text-muted)] truncate">
            {surveyUrl}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canEdit && onToggleFeedbackEnabled && (
            <button
              type="button"
              onClick={() => onToggleFeedbackEnabled(!isEnabled)}
              className="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] min-h-[38px]"
            >
              {isEnabled
                ? lang === 'ar'
                  ? 'إيقاف الاستبيان مؤقتاً'
                  : 'Pause Survey'
                : lang === 'ar'
                ? 'تفعيل الاستبيان'
                : 'Enable Survey'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] min-h-[38px]"
          >
            {copiedSurvey ? <Check className="w-3.5 h-3.5 text-[var(--status-success-text)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSurvey ? t.marketing.copied : t.feedback.copySurveyLink}</span>
          </button>
          <a
            href={`https://wa.me/${waDigits}?text=${encodeURIComponent(waShareMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#256D4B] text-white text-xs font-medium min-h-[38px]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{t.feedback.whatsappSurveyTemplate}</span>
          </a>
          <button
            type="button"
            onClick={onOpenPublicFeedback}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent-rose)] text-white text-xs font-medium min-h-[38px]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.feedback.openSurveyPreview}</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-secondary)]">{t.feedback.totalResponses}</div>
          <div className="mt-2 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {kpis?.totalResponses ?? 0}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-secondary)]">{t.feedback.avgOverall}</div>
          <div className="mt-2 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {kpis?.avgOverall !== null && kpis?.avgOverall !== undefined ? `${kpis.avgOverall}/5` : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-secondary)]">{t.feedback.npsScore}</div>
          <div className="mt-2 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {kpis?.npsScore !== null && kpis?.npsScore !== undefined ? kpis.npsScore : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-secondary)]">{t.feedback.openComplaints}</div>
          <div
            className="mt-2 text-2xl font-semibold font-mono-nums"
            style={{
              color: (kpis?.openComplaintsCount || 0) > 0 ? 'var(--status-danger-text)' : 'var(--text-primary)',
            }}
          >
            {kpis?.openComplaintsCount ?? 0}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="text-xs text-[var(--text-secondary)]">{t.feedback.lowRatingAlerts}</div>
          <div className="mt-2 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {kpis?.lowRatingAlertsCount ?? 0}
          </div>
        </div>
      </section>

      {/* Category Averages */}
      {kpis && kpis.totalResponses > 0 && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: lang === 'ar' ? 'النظافة والتعقيم' : 'Cleanliness', val: kpis.avgCleanliness },
            { label: lang === 'ar' ? 'الموظفات والاحترافية' : 'Specialists', val: kpis.avgStaff },
            { label: lang === 'ar' ? 'جودة الخدمة والنتيجة' : 'Service Quality', val: kpis.avgQuality },
            { label: lang === 'ar' ? 'تجربة العميلة' : 'Guest Experience', val: kpis.avgExperience },
          ].map((cat, idx) => {
            const reaction = cat.val !== null && cat.val !== undefined ? getReactionOptionForScore(cat.val) : null;
            return (
              <div key={idx} className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-secondary)] truncate">{cat.label}</div>
                  {reaction && (
                    <div className="text-[11px] font-semibold text-[#06684B] dark:text-emerald-300 mt-0.5">
                      {reaction.label[lang]} · <span className="font-mono-nums">{cat.val}/5</span>
                    </div>
                  )}
                </div>
                {reaction ? (
                  <img
                    src={reaction.image}
                    alt={reaction.label[lang]}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-contain bg-[var(--bg-canvas)] p-0.5 border border-[var(--border-hairline)] shrink-0"
                  />
                ) : (
                  <span className="font-mono-nums text-sm text-[var(--text-muted)]">—</span>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Breakdowns by Staff & Service */}
      {data && (data.staffBreakdown.length > 0 || data.serviceBreakdown.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.staffBreakdown.length > 0 && (
            <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'ar' ? 'الأداء حسب الأخصائية' : 'Breakdown by Specialist'}
              </h2>
              <div className="divide-y divide-[var(--border-hairline)] text-xs">
                {data.staffBreakdown.map((item) => {
                  const member = staff.find((s) => s.id === item.staffId);
                  return (
                    <div key={item.staffId} className="py-2.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {member ? member.name[lang] : item.staffId}
                      </span>
                      <span className="font-mono-nums text-[var(--text-secondary)]">
                        {item.responsesCount} · {item.avgOverall}/5 ({lang === 'ar' ? 'أخصائية' : 'Staff'}: {item.avgStaffRating})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data.serviceBreakdown.length > 0 && (
            <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'ar' ? 'الأداء حسب الخدمة' : 'Breakdown by Service'}
              </h2>
              <div className="divide-y divide-[var(--border-hairline)] text-xs">
                {data.serviceBreakdown.map((item) => {
                  const srv = services.find((s) => s.id === item.serviceId);
                  return (
                    <div key={item.serviceId} className="py-2.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {srv ? srv.name[lang] : item.serviceId}
                      </span>
                      <span className="font-mono-nums text-[var(--text-secondary)]">
                        {item.responsesCount} · {item.avgOverall}/5 ({lang === 'ar' ? 'جودة' : 'Quality'}: {item.avgQualityRating})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filter Toolbar */}
      <section className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">
            {lang === 'ar' ? 'من تاريخ' : 'From'}
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-mono-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">
            {lang === 'ar' ? 'إلى تاريخ' : 'To'}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-mono-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">{t.portal.specialistLabel}</label>
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="">{t.calendar.allStaff}</option>
            {specialists.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name[lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">{t.services.category}</label>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="">{t.calendar.allServices}</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name[lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">{t.feedback.complaintStatusLabel}</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="open">{statusLabels.open[lang]}</option>
            <option value="in_progress">{statusLabels.in_progress[lang]}</option>
            <option value="resolved">{statusLabels.resolved[lang]}</option>
            <option value="none">{statusLabels.none[lang]}</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">
            {lang === 'ar' ? 'تصنيف الشكوى' : 'Category'}
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="">{lang === 'ar' ? 'كل التصنيفات' : 'All Categories'}</option>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c[lang]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setFromDate('');
            setToDate('');
            setStaffFilter('');
            setServiceFilter('');
            setStatusFilter('');
            setCategoryFilter('');
          }}
          className="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {t.clearFilters}
        </button>
      </section>

      {/* Responses Feed or Clean Empty State */}
      {loading ? (
        <div className="p-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-sm text-[var(--text-secondary)]">
          {t.loadingPreview}
        </div>
      ) : !data || data.responses.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-3">
          <MessageSquareHeart className="w-8 h-8 text-[var(--accent-rose)] mx-auto" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.feedback.noReviewsTitle}</h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-lg mx-auto leading-relaxed">
            {t.feedback.noReviewsDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.responses.map((rec) => {
            const member = staff.find((s) => s.id === rec.staffId);
            const srv = services.find((s) => s.id === rec.serviceId);
            const draft = drafts[rec.id] || {
              status: rec.complaintStatus,
              category: rec.complaintCategory,
              note: rec.complaintNote,
            };
            const isAlert = rec.overallRating <= 2 || Boolean(rec.facedIssue);
            const reaction = getReactionOptionForScore(rec.overallRating);

            return (
              <article
                key={rec.id}
                className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={reaction.image}
                      alt={reaction.label[lang]}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-2xl object-contain bg-[var(--bg-canvas)] p-1 border border-[var(--border-hairline)] shrink-0"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] font-mono-nums">
                        <span>{rec.createdAt.slice(0, 16).replace('T', ' ')}</span>
                        {rec.bookingRef && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{rec.bookingRef}</span>
                          </>
                        )}
                        {member && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--text-primary)] font-sans">{member.name[lang]}</span>
                          </>
                        )}
                        {srv && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--text-secondary)] font-sans">{srv.name[lang]}</span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-[var(--text-primary)] font-mono-nums">
                        <span className="font-sans text-[#06684B] dark:text-emerald-300">
                          {reaction.label[lang]} ({rec.overallRating}/5)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>NPS: {rec.npsScore}/10</span>
                        {isAlert && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-xs text-[var(--status-danger-text)] font-sans">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {lang === 'ar' ? 'يحتاج متابعة' : 'Attention Required'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className="text-xs font-semibold shrink-0"
                    style={{ color: statusLabels[rec.complaintStatus].color }}
                  >
                    {statusLabels[rec.complaintStatus][lang]}
                  </span>
                </div>

                {/* Sub-averages */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-lg bg-[var(--bg-canvas)] text-xs font-mono-nums">
                  <div>
                    <span className="text-[var(--text-muted)] font-sans">{lang === 'ar' ? 'النظافة:' : 'Clean:'}</span>{' '}
                    {rec.cleanlinessAvg}/5
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] font-sans">{lang === 'ar' ? 'الأخصائية:' : 'Staff:'}</span>{' '}
                    {rec.staffAvg}/5
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] font-sans">{lang === 'ar' ? 'الجودة:' : 'Quality:'}</span>{' '}
                    {rec.qualityAvg}/5
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] font-sans">{lang === 'ar' ? 'التجربة:' : 'Exp:'}</span>{' '}
                    {rec.experienceAvg}/5
                  </div>
                </div>

                {/* Open-Ended Qualitative Insights */}
                {(rec.likedMost || rec.needsImprovement || rec.facedIssue || rec.suggestions) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {rec.likedMost && (
                      <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <div className="text-[11px] font-semibold text-[var(--status-success-text)] mb-1">
                          {lang === 'ar' ? 'أكثر ما أعجب العميلة:' : 'Liked Most:'}
                        </div>
                        <p className="text-[var(--text-primary)]">{rec.likedMost}</p>
                      </div>
                    )}
                    {rec.needsImprovement && (
                      <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <div className="text-[11px] font-semibold text-[var(--status-warning-text)] mb-1">
                          {lang === 'ar' ? 'يحتاج تحسين:' : 'Needs Improvement:'}
                        </div>
                        <p className="text-[var(--text-primary)]">{rec.needsImprovement}</p>
                      </div>
                    )}
                    {rec.facedIssue && (
                      <div className="p-3 rounded-lg bg-[var(--status-danger-bg)]/50 border border-[var(--border-hairline)]">
                        <div className="text-[11px] font-semibold text-[var(--status-danger-text)] mb-1">
                          {lang === 'ar' ? 'مشكلة مذكورة:' : 'Reported Issue:'}
                        </div>
                        <p className="text-[var(--text-primary)]">{rec.facedIssue}</p>
                      </div>
                    )}
                    {rec.suggestions && (
                      <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                          {lang === 'ar' ? 'اقتراحات:' : 'Suggestions:'}
                        </div>
                        <p className="text-[var(--text-primary)]">{rec.suggestions}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Optional Guest Identity */}
                {(rec.clientName || rec.clientPhone) && (
                  <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">{rec.clientName}</span>
                    {rec.clientPhone && (
                      <span dir="ltr" className="font-mono-nums">
                        {rec.clientPhone}
                      </span>
                    )}
                    <span>·</span>
                    <span>{lang === 'ar' ? 'بموافقة PDPL' : 'PDPL Consented'}</span>
                  </div>
                )}

                {/* Complaint Resolution Workflow */}
                {canEdit && (
                  <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {t.feedback.complaintStatusLabel}
                      </label>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rec.id]: { ...draft, status: e.target.value as FeedbackComplaintStatus },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
                      >
                        <option value="none">{statusLabels.none[lang]}</option>
                        <option value="open">{statusLabels.open[lang]}</option>
                        <option value="in_progress">{statusLabels.in_progress[lang]}</option>
                        <option value="resolved">{statusLabels.resolved[lang]}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {lang === 'ar' ? 'تصنيف الملاحظة' : 'Category'}
                      </label>
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rec.id]: { ...draft, category: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
                      >
                        {COMPLAINT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c[lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {t.feedback.complaintNoteLabel}
                      </label>
                      <input
                        value={draft.note}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rec.id]: { ...draft, note: e.target.value },
                          }))
                        }
                        placeholder={lang === 'ar' ? 'إجراء المتابعة...' : 'Follow-up note...'}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        disabled={savingId === rec.id}
                        onClick={() => void handleSaveResolution(rec)}
                        className="w-full px-3 py-2 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium disabled:opacity-50"
                      >
                        {savingId === rec.id ? '...' : t.feedback.saveResolution}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
