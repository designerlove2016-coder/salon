import React, { useEffect, useState } from 'react';
import { ArrowUpRight, HelpCircle, Lightbulb, Activity, Database, CalendarClock, AlertCircle } from 'lucide-react';
import type { AnalyticsUnitId, DashboardSection, Language } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { ANALYTICS_MODULES } from '../../data/demoData';
import { InteractiveBarChart } from '../shared/InteractiveCharts';
import { api } from '../../services/api';

interface AnalyticsCenterViewProps {
  lang: Language;
  initialModule?: AnalyticsUnitId;
  onNavigate: (section: DashboardSection) => void;
}

export const AnalyticsCenterView: React.FC<AnalyticsCenterViewProps> = ({
  lang,
  initialModule,
  onNavigate,
}) => {
  const t = UI_COPY[lang];
  const [selectedId, setSelectedId] = useState<AnalyticsUnitId>(initialModule || 'acquisition');
  const [isLoadingSkeleton, setIsLoadingSkeleton] = useState(false);
  const [liveSql, setLiveSql] = useState<{
    bookings: Record<string, number>;
    financials: Record<string, number> | null;
    costCoverage: { with_cost: number; total_srv: number };
  } | null>(null);

  useEffect(() => {
    if (initialModule) {
      setSelectedId(initialModule);
    }
  }, [initialModule]);

  useEffect(() => {
    api
      .fetchRealAnalytics()
      .then((res) => setLiveSql({ bookings: res.bookings, financials: res.financials, costCoverage: res.costCoverage }))
      .catch(() => setLiveSql(null));
  }, []);

  const activeModule = ANALYTICS_MODULES.find((m) => m.id === selectedId) || ANALYTICS_MODULES[0];

  const handleSelectModule = (id: AnalyticsUnitId) => {
    if (id === selectedId) return;
    setIsLoadingSkeleton(true);
    setSelectedId(id);
    setTimeout(() => setIsLoadingSkeleton(false), 180);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.analytics.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.analytics.subtitle}</p>
        </div>
        <div className="text-xs text-[var(--text-muted)] max-w-md">
          {t.analytics.revenueVsCostNote}
        </div>
      </div>

      {/* Live SQLite Database Snapshot */}
      {liveSql && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-xl bg-[var(--bg-champagne)] border border-[var(--border-hairline)]">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'طلبات بانتظار التأكيد' : 'Requested (Pending)'}
            </div>
            <div className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
              {liveSql.bookings.requested_count || 0}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'حجوزات مؤكدة / مكتملة' : 'Confirmed / Completed'}
            </div>
            <div className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
              {(liveSql.bookings.confirmed_count || 0) + (liveSql.bookings.completed_count || 0)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'عميلات فريدات (مقابل الزيارات)' : 'Unique Guests (vs Visits)'}
            </div>
            <div className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
              {liveSql.bookings.unique_customers || 0} / {liveSql.bookings.total_rows || 0}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'تغطية بيانات التكلفة' : 'Direct Cost Coverage'}
            </div>
            <div className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
              {liveSql.costCoverage.with_cost} / {liveSql.costCoverage.total_srv}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {lang === 'ar' ? 'المقبوضات المسجلة (SQL)' : 'Recorded Receipts (SQL)'}
            </div>
            <div className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
              {liveSql.financials
                ? `${Number(liveSql.financials.received_total || 0).toLocaleString('en-US')} ${t.sar}`
                : lang === 'ar'
                ? 'مقيّد بالصلاحية'
                : 'Restricted'}
            </div>
          </div>
        </div>
      )}

      {/* 12-Module Navigator Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
        {ANALYTICS_MODULES.map((mod) => {
          const active = mod.id === selectedId;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleSelectModule(mod.id)}
              className={`p-3 rounded-xl border text-start transition-colors min-h-[68px] flex flex-col justify-between ${
                active
                  ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] border-transparent'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-rose)]'
              }`}
            >
              <span className="text-xs font-semibold leading-snug line-clamp-2">{mod.title[lang]}</span>
              <span
                className={`text-[10px] truncate mt-1 ${
                  active ? 'opacity-80' : 'text-[var(--text-muted)]'
                }`}
              >
                {mod.kpis[0]?.value}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Module Detail */}
      {isLoadingSkeleton ? (
        <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-5 animate-pulse">
          <div className="h-6 w-64 rounded bg-[var(--bg-champagne)]" />
          <div className="grid grid-cols-3 gap-4">
            <div className="h-20 rounded-xl bg-[var(--bg-champagne)]" />
            <div className="h-20 rounded-xl bg-[var(--bg-champagne)]" />
            <div className="h-20 rounded-xl bg-[var(--bg-champagne)]" />
          </div>
          <div className="h-44 rounded-xl bg-[var(--bg-champagne)]" />
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          {/* Module Header */}
          <div className="p-6 border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">{activeModule.title[lang]}</h2>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">{activeModule.subtitle[lang]}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>{t.analytics.periodMetric}: {activeModule.periodAndMetric[lang]}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                <span>{t.analytics.dataSource}: {activeModule.dataSource[lang]}</span>
              </span>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Module KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {activeModule.kpis.map((kpi, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span>{kpi.label[lang]}</span>
                    {kpi.delta && (
                      <span className="font-mono-nums text-[var(--status-success-text)]">{kpi.delta}</span>
                    )}
                  </div>
                  <div className="mt-2 text-xl font-semibold font-mono-nums text-[var(--text-primary)]">
                    {kpi.value}
                  </div>
                  {kpi.note && (
                    <div className="mt-1 text-[11px] text-[var(--text-muted)]">{kpi.note[lang]}</div>
                  )}
                </div>
              ))}
            </div>

            {/* Chart + 4 Structured Analytical Questions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 p-5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <h3 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  {lang === 'ar' ? 'التوزيع والمؤشرات (تفاعلي)' : 'Distribution & Breakdown (Interactive)'}
                </h3>
                <InteractiveBarChart data={activeModule.chartSeries} lang={lang} />
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Activity className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                    <span>{t.analytics.whatHappened}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {activeModule.whatHappened[lang]}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-mauve)]" />
                    <span>{t.analytics.whyItHappened}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {activeModule.whyItHappened[lang]}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                    <span>{t.analytics.impact}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {activeModule.operationalFinancialImpact[lang]}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-champagne)] border border-[var(--border-hairline)] flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
                      <span>{t.analytics.recommendedAction}</span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      {activeModule.recommendedAction[lang]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(activeModule.actionTargetSection)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-rose)] hover:underline self-start"
                  >
                    <span>{t.analytics.executeAction}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {activeModule.disclaimer && (
              <div className="p-3.5 rounded-lg bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{activeModule.disclaimer[lang]}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
