import React, { useState } from 'react';
import { ArrowUpRight, Calendar, TrendingUp, AlertCircle, Users, Clock } from 'lucide-react';
import type {
  Appointment,
  ClientProfile,
  DashboardSection,
  Language,
  ServiceItem,
  StaffMember,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { InteractiveTrendSvg } from '../shared/InteractiveCharts';
import { StatusLabel } from '../shared/StatusLabel';

interface CommandCenterViewProps {
  lang: Language;
  canViewFinancials: boolean;
  appointments: Appointment[];
  services: ServiceItem[];
  staff: StaffMember[];
  clients: ClientProfile[];
  onNavigate: (section: DashboardSection) => void;
}

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  lang,
  canViewFinancials,
  appointments,
  services,
  staff,
  clients,
  onNavigate,
}) => {
  const t = UI_COPY[lang];
  const [period, setPeriod] = useState<'30d' | '7d' | '90d'>('30d');

  const confirmedOrCompleted = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'completed'
  );
  const grossRevenue = confirmedOrCompleted.reduce((sum, a) => sum + a.totalPrice, 0);
  const totalBookings = appointments.length;
  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'no_show'
  ).length;
  const awaitingCount = appointments.filter(
    (a) => a.status === 'awaiting_confirmation' || a.status === 'request_sent'
  ).length;

  const avgValue = confirmedOrCompleted.length
    ? Math.round(grossRevenue / confirmedOrCompleted.length)
    : 0;
  const returningCount = clients.filter(
    (c) => c.segment === 'returning' || c.segment === 'vip'
  ).length;
  const newCount = clients.filter((c) => c.segment === 'new').length;
  const repeatRate =
    clients.length > 0 ? Math.round((returningCount / clients.length) * 1000) / 10 : 0;

  const multiplier = period === '7d' ? 0.3 : period === '90d' ? 1 : 0.7;
  const baseRev = Math.max(grossRevenue, 0);
  const trendPoints =
    lang === 'ar'
      ? [
          { label: 'أسبوع ١', revenue: Math.round(baseRev * 0.2 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.2)) },
          { label: 'أسبوع ٢', revenue: Math.round(baseRev * 0.24 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.25)) },
          { label: 'أسبوع ٣', revenue: Math.round(baseRev * 0.26 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.25)) },
          { label: 'أسبوع ٤', revenue: Math.round(baseRev * 0.3 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.3)) },
        ]
      : [
          { label: 'Week 1', revenue: Math.round(baseRev * 0.2 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.2)) },
          { label: 'Week 2', revenue: Math.round(baseRev * 0.24 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.25)) },
          { label: 'Week 3', revenue: Math.round(baseRev * 0.26 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.25)) },
          { label: 'Week 4', revenue: Math.round(baseRev * 0.3 * multiplier), bookings: Math.max(0, Math.round(totalBookings * 0.3)) },
        ];

  const topServices = [...services]
    .filter((s) => s.published)
    .sort((a, b) => b.popularityScore - a.popularityScore)
    .slice(0, 4);

  const activeSpecialists = staff.filter((m) => m.monthlyBookings > 0).slice(0, 4);

  return (
    <div className="space-y-7">
      {/* Header & Period Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--text-muted)] mb-1">
            {t.commandCenter.periodComparison}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            {t.commandCenter.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {t.commandCenter.subtitle}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[var(--bg-champagne)] border border-[var(--border-hairline)] self-start">
          {(
            [
              { id: '7d', ar: '٧ أيام', en: '7 Days' },
              { id: '30d', ar: '٣٠ يوماً', en: '30 Days' },
              { id: '90d', ar: '٩٠ يوماً', en: '90 Days' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                period === item.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item[lang]}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {canViewFinancials ? (
          <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{t.commandCenter.totalRevenue}</span>
              <span className="font-mono-nums text-[var(--status-success-text)]">+11.4%</span>
            </div>
            <div className="mt-3 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
              {grossRevenue.toLocaleString('en-US')} <span className="text-sm font-normal text-[var(--text-secondary)]">{t.sar}</span>
            </div>
            <div className="mt-2 text-xs text-[var(--text-muted)]">
              {lang === 'ar' ? 'لا يمثل صافي ربح (بدون تكاليف ثابتة)' : 'Gross revenue only (excludes fixed costs)'}
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-xs text-[var(--text-secondary)]">
              {lang === 'ar' ? 'حجوزات بانتظار التأكيد' : 'Awaiting Confirmation'}
            </div>
            <div className="mt-3 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
              {awaitingCount}
            </div>
            <div className="mt-2 text-xs text-[var(--text-muted)]">
              {lang === 'ar' ? 'طلبات واردة عبر واتساب' : 'Incoming WhatsApp requests'}
            </div>
          </div>
        )}

        <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{t.commandCenter.totalBookings}</span>
            <span className="font-mono-nums text-[var(--status-success-text)]">+8.2%</span>
          </div>
          <div className="mt-3 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {totalBookings.toLocaleString('en-US')}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
            <span>{lang === 'ar' ? `مؤكد ${confirmedCount}` : `${confirmedCount} confirmed`}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'ar' ? `مكتمل ${completedCount}` : `${completedCount} done`}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'ar' ? `ملغى ${cancelledCount}` : `${cancelledCount} cancel`}</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{canViewFinancials ? t.commandCenter.avgBookingValue : t.commandCenter.clientsMix}</span>
            <span className="font-mono-nums text-[var(--status-success-text)]">+4.1%</span>
          </div>
          <div className="mt-3 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {canViewFinancials ? (
              <>
                {avgValue.toLocaleString('en-US')} <span className="text-sm font-normal text-[var(--text-secondary)]">{t.sar}</span>
              </>
            ) : (
              `${newCount} / ${returningCount}`
            )}
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
            {lang === 'ar'
              ? `${newCount} عميلة جديدة · ${returningCount} عائدة`
              : `${newCount} new · ${returningCount} returning guests`}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>{t.commandCenter.repeatVisitRate}</span>
            <span className="font-mono-nums text-[var(--accent-rose)]">{repeatRate}%</span>
          </div>
          <div className="mt-3 text-2xl font-semibold font-mono-nums text-[var(--text-primary)]">
            {repeatRate}%
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)]">
            {lang === 'ar' ? 'نسبة العميلات العائدات وVIP من قاعدة الصالون' : 'Returning & VIP share of tenant database'}
          </div>
        </div>
      </div>

      {/* Main Split: Revenue Trend + Priority Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t.commandCenter.revenueTrend}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {lang === 'ar' ? 'انقري أو مرري على النقاط لاستعراض تفاصيل كل أسبوع' : 'Hover or tap points to inspect weekly figures'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-rose)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>{t.commandCenter.openAnalytics}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <InteractiveTrendSvg points={trendPoints} lang={lang} />
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.commandCenter.importantAlerts}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-[var(--accent-rose)] hover:underline whitespace-nowrap shrink-0"
            >
              {t.commandCenter.openCalendar}
            </button>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            <div className="py-3 first:pt-0 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <Clock className="w-4 h-4 text-[var(--status-warning-text)] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? `${awaitingCount} طلبات بانتظار تأكيد الاستقبال`
                      : `${awaitingCount} booking requests awaiting confirmation`}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? 'وصلت عبر بوابة واتساب ولم يتم تأكيدها نهائياً بعد.'
                    : 'Submitted via WhatsApp portal; awaiting final desk confirmation.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'مراجعة' : 'Review'}
              </button>
            </div>

            <div className="py-3 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <Users className="w-4 h-4 text-[var(--accent-mauve)] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? '١٤ عميلة منتظمة منقطعة (+٥٠ يوماً)'
                      : '14 loyal guests overdue (50+ days)'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? 'مرشحات لحملة الاستعادة الهادئة عبر واتساب.'
                    : 'Ready for concierge win-back invitation.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('clients')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'عرض' : 'Inspect'}
              </button>
            </div>

            <div className="py-3 last:pb-0 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <AlertCircle className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'قائمة انتظار نشطة لموعد اليوم'
                      : 'Active waitlist requests for today'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? 'لولوة الرشيد تنتظر شاغراً لخدمة حرير الشعر بعد ٤ عصراً.'
                    : 'Lulwah Al-Rashid waiting for Hair Elixir slot after 4 PM.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'جدولة' : 'Schedule'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Top Services, Staff Performance, Today's Live Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Requested Services */}
        <div className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.commandCenter.topServices}
            </h2>
            <TrendingUp className="w-4 h-4 text-[var(--text-muted)]" />
          </div>
          <div className="space-y-3.5">
            {topServices.map((srv) => (
              <div key={srv.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {srv.name[lang]}
                  </span>
                  <span className="font-mono-nums text-xs text-[var(--text-secondary)] shrink-0">
                    {srv.discountedPrice ?? srv.price} {t.sar}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--bg-champagne)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent-rose)]"
                    style={{ width: `${srv.popularityScore}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Staff Performance */}
        <div className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.commandCenter.staffSnapshot}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-xs text-[var(--accent-rose)] hover:underline whitespace-nowrap shrink-0"
            >
              {lang === 'ar' ? 'الفريق' : 'Team'}
            </button>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {activeSpecialists.map((member) => (
              <div key={member.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                    style={{ backgroundColor: member.avatarTone }}
                  >
                    {member.avatarInitials[lang]}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {member.name[lang]}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] tabular-nums">
                      {member.monthlyBookings} {lang === 'ar' ? 'حجز' : 'bookings'} · {member.utilizationPercent}%
                    </div>
                  </div>
                </div>
                {canViewFinancials && (
                  <div className="text-xs font-mono-nums text-[var(--text-primary)] shrink-0">
                    {member.revenuePerHour} {t.sar}/{lang === 'ar' ? 'س' : 'h'}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Recent / Today Bookings Snapshot */}
        <div className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {lang === 'ar' ? 'أحدث المواعيد والطلبات' : 'Latest Appointments & Requests'}
            </h2>
            <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {appointments.slice(0, 4).map((apt) => (
              <div key={apt.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {apt.clientName[lang]}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] font-mono-nums">
                    {apt.date} · {apt.startTime}
                  </div>
                </div>
                <StatusLabel status={apt.status} lang={lang} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
