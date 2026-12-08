import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  Globe,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  Appointment,
  Branch,
  Language,
  PortalBookingOrder,
  SalonSettings,
  ServiceCategory,
  ServiceItem,
  StaffMember,
  ThemeMode,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { GENERATED_IMAGES } from '../../data/demoData';
import { LuxImage } from '../shared/LuxImage';
import { StatusLabel } from '../shared/StatusLabel';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validatePersonName, validateSaudiMobile } from '../../utils/validation';
import { api } from '../../services/api';

interface BusySlot {
  staffId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
}

interface ManagedBookingView {
  referenceCode: string;
  clientName: { ar: string; en: string };
  staffId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  totalPrice: number;
  status: Appointment['status'];
}

interface CustomerBookingPortalProps {
  lang: Language;
  theme: ThemeMode;
  settings: SalonSettings;
  branches: Branch[];
  categories: ServiceCategory[];
  services: ServiceItem[];
  staff: StaffMember[];
  busySlots: BusySlot[];
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSwitchToDashboard: () => void;
  onSwitchToFeedback?: () => void;
  onRefreshPortal?: () => Promise<void> | void;
}

type PortalView = 'storefront' | 'schedule' | 'review' | 'submitted' | 'manage';

const AVAILABLE_DATES = [
  { date: '2026-12-07', ar: 'اليوم · ٧ ديسمبر', en: 'Today · Dec 7' },
  { date: '2026-12-08', ar: 'الثلاثاء · ٨ ديسمبر', en: 'Tue · Dec 8' },
  { date: '2026-12-09', ar: 'الأربعاء · ٩ ديسمبر', en: 'Wed · Dec 9' },
  { date: '2026-12-10', ar: 'الخميس · ١٠ ديسمبر', en: 'Thu · Dec 10' },
  { date: '2026-12-11', ar: 'الجمعة · ١١ ديسمبر', en: 'Fri · Dec 11' },
];

const ALL_SLOTS = ['10:30', '11:30', '13:00', '14:30', '16:00', '17:30', '19:00', '20:30'];

export const CustomerBookingPortal: React.FC<CustomerBookingPortalProps> = ({
  lang,
  theme,
  settings,
  branches = [],
  categories = [],
  services = [],
  staff = [],
  busySlots = [],
  onToggleLanguage,
  onToggleTheme,
  onSwitchToDashboard,
  onSwitchToFeedback,
  onRefreshPortal,
}) => {
  const t = UI_COPY[lang];
  const [view, setView] = useState<PortalView>('storefront');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailService, setDetailService] = useState<ServiceItem | null>(null);

  // Booking basket & flow state (preserved on language/theme switch)
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    services?.[0]?.id ? [services[0].id] : []
  );
  const [selectedBranchId, setSelectedBranchId] = useState<string>(branches?.[0]?.id || 'br-1');
  const [selectedStaffId, setSelectedStaffId] = useState<string | 'any'>('any');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-08');
  const [selectedTime, setSelectedTime] = useState<string>('14:30');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [pdplConsent, setPdplConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Submitted order & manage lookup state
  const [lastOrder, setLastOrder] = useState<(PortalBookingOrder & { whatsappUrl?: string }) | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [lookupRef, setLookupRef] = useState('REQ-2026-4812');
  const [managedBooking, setManagedBooking] = useState<ManagedBookingView | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [manageFeedback, setManageFeedback] = useState('');
  const [manageError, setManageError] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('2026-12-09');
  const [rescheduleTime, setRescheduleTime] = useState('16:00');

  React.useEffect(() => {
    const safeServices = Array.isArray(services) ? services : [];
    const validIds = new Set(safeServices.filter((s) => s.published).map((s) => s.id));
    setSelectedServiceIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length > 0) return kept;
      const first = safeServices.find((s) => s.published);
      return first ? [first.id] : [];
    });
  }, [services]);

  React.useEffect(() => {
    const safeBranches = Array.isArray(branches) ? branches : [];
    if (safeBranches[0]?.id && !safeBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(safeBranches[0].id);
    }
  }, [branches, selectedBranchId]);

  const publishedServices = useMemo(() => services.filter((s) => s.published), [services]);

  const filteredServices = useMemo(() => {
    return publishedServices.filter((s) => {
      if (selectedCat !== 'all' && s.categoryId !== selectedCat) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.name.ar.toLowerCase().includes(q) ||
          s.name.en.toLowerCase().includes(q) ||
          s.description.ar.toLowerCase().includes(q) ||
          s.description.en.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [publishedServices, selectedCat, searchQuery]);

  const selectedServices = useMemo(
    () => publishedServices.filter((s) => selectedServiceIds.includes(s.id)),
    [publishedServices, selectedServiceIds]
  );

  const totalPrice = selectedServices.reduce((sum, s) => sum + (s.discountedPrice ?? s.price), 0);
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);

  const eligibleSpecialists = useMemo(() => {
    const specialists = staff.filter((m) => m.active && m.specialties.length > 0);
    if (selectedServices.length === 0) return specialists;
    return specialists.filter((sp) =>
      selectedServices.some((srv) => srv.qualifiedStaffIds.includes(sp.id))
    );
  }, [staff, selectedServices]);

  const toggleServiceSelection = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toMins = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const isSlotTaken = (slot: string) => {
    if (selectedStaffId === 'any') return false;
    const startA = toMins(slot);
    const endA = startA + Math.max(15, totalDuration || 60);
    return busySlots.some((b) => {
      if (b.date !== selectedDate || b.staffId !== selectedStaffId) return false;
      const startB = toMins(b.startTime);
      const endB = startB + b.durationMinutes;
      return startA < endB && endA > startB;
    });
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedServices.length === 0 || !selectedTime) {
      setFormError(t.portal.validationMissing);
      return;
    }

    const nameCheck = validatePersonName(clientName);
    if (!nameCheck.valid) {
      setFormError(getValidationMessage(nameCheck.error, lang));
      return;
    }

    const phoneCheck = validateSaudiMobile(clientPhone);
    if (!phoneCheck.valid) {
      setFormError(getValidationMessage(phoneCheck.error, lang));
      return;
    }

    if (!pdplConsent) {
      setFormError(
        lang === 'ar'
          ? 'يرجى الموافقة على إشعار الخصوصية لإرسال طلب الحجز.'
          : 'Please acknowledge the privacy notice to submit your booking request.'
      );
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await api.submitPublicBooking({
        clientName: nameCheck.value,
        clientPhone: phoneCheck.value,
        notes: clientNotes.trim(),
        branchId: selectedBranchId,
        staffId: selectedStaffId,
        date: selectedDate,
        startTime: selectedTime,
        serviceIds: selectedServices.map((s) => s.id),
        lang,
      });

      const newOrder: PortalBookingOrder & { whatsappUrl?: string } = {
        referenceCode: res.referenceCode,
        clientName: nameCheck.value,
        clientPhone: phoneCheck.value,
        notes: clientNotes.trim(),
        serviceIds: selectedServices.map((s) => s.id),
        staffId: res.staffId,
        branchId: selectedBranchId,
        date: res.date,
        startTime: res.startTime,
        totalPrice: res.totalPrice,
        totalDuration: res.totalDuration,
        status: res.status,
        createdAt: new Date().toISOString(),
        whatsappMessagePreview: res.whatsappMessagePreview,
        whatsappUrl: res.whatsappUrl,
      };

      setLastOrder(newOrder);
      setLookupRef(res.referenceCode);
      setView('submitted');
      await onRefreshPortal?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.portal.validationMissing);
      await onRefreshPortal?.();
    } finally {
      setSubmitting(false);
    }
  };

  const fetchLookupOrder = async (refCode: string) => {
    const clean = refCode.trim().toUpperCase();
    if (!clean) {
      setManagedBooking(null);
      return;
    }
    setLookupLoading(true);
    setManageError('');
    try {
      const data = await api.lookupPublicBooking(clean);
      setManagedBooking(data);
    } catch {
      setManagedBooking(null);
    } finally {
      setLookupLoading(false);
    }
  };

  React.useEffect(() => {
    if (view === 'manage' && lookupRef.trim()) {
      void fetchLookupOrder(lookupRef);
    }
  }, [view]);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-24 lg:pb-12">
      {/* Consumer Storefront Top Bar (3-zone clean contract) */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/92 backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setView('storefront')}
            className="font-editorial text-xl sm:text-2xl font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            {settings.salonName[lang]}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => setView('storefront')}
              className={`hover:text-[var(--text-primary)] whitespace-nowrap ${
                view === 'storefront' ? 'text-[var(--text-primary)] underline underline-offset-4' : ''
              }`}
            >
              {t.portal.browseServices}
            </button>
            <button
              type="button"
              onClick={() => setView('manage')}
              className={`hover:text-[var(--text-primary)] whitespace-nowrap ${
                view === 'manage' ? 'text-[var(--text-primary)] underline underline-offset-4' : ''
              }`}
            >
              {t.portal.manageOrder}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium min-h-[36px] whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.languageToggle}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? t.darkMode : t.lightMode}
              className="p-2 rounded-lg border border-[var(--border-hairline)] min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onSwitchToDashboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-champagne)] text-[var(--text-primary)] text-xs font-medium min-h-[36px] whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.switchToDashboard}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Public Single-Salon Bar */}
      <div className="bg-[var(--bg-champagne)] border-b border-[var(--border-hairline)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2 font-mono-nums">
            <span>{t.portal.publicLinkLabel}</span>
            <span dir="ltr" className="text-[var(--text-primary)] font-medium">
              {typeof window !== 'undefined' ? `${window.location.origin}/booking` : '/booking'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {onSwitchToFeedback && (
              <button
                type="button"
                onClick={onSwitchToFeedback}
                className="text-[var(--text-primary)] hover:text-[var(--accent-rose)] font-medium underline"
              >
                {t.switchToFeedback}
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('manage')}
              className="md:hidden text-[var(--accent-rose)] font-medium underline"
            >
              {t.portal.manageOrder}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        {/* Progress Indicator when inside booking steps */}
        {view !== 'manage' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            {(
              [
                { id: 'storefront', label: t.portal.stepServices },
                { id: 'schedule', label: t.portal.stepTime },
                { id: 'review', label: t.portal.stepDetails },
                { id: 'submitted', label: t.portal.stepConfirmed },
              ] as const
            ).map((step, idx) => {
              const active = view === step.id;
              return (
                <React.Fragment key={step.id}>
                  <span
                    className={`whitespace-nowrap px-2.5 py-1 rounded-md ${
                      active
                        ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] font-medium'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {step.label}
                  </span>
                  {idx < 3 && <span className="text-[var(--border-strong)]" aria-hidden="true">/</span>}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* VIEW 1: STOREFRONT & SERVICE BROWSER */}
        {view === 'storefront' && (
          <>
            {/* Editorial Luxury Hero */}
            <section className="rounded-2xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="text-xs text-[var(--accent-rose)] font-medium flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{settings.city[lang]}</span>
                  </div>
                  <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-[var(--text-primary)] leading-tight">
                    {settings.salonName[lang]}
                  </h1>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
                    {settings.about[lang]}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{settings.workingHoursSummary[lang]}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#portal-services"
                      className="px-5 py-3 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium inline-flex items-center gap-2 min-h-[44px]"
                    >
                      <span>{t.portal.bookNow}</span>
                      <ForwardIcon className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setView('manage')}
                      className="px-4 py-3 rounded-xl border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] min-h-[44px]"
                    >
                      {t.portal.manageOrder}
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 min-h-[240px] lg:min-h-[360px]">
                <LuxImage
                  src={GENERATED_IMAGES.hero}
                  alt={settings.salonName[lang]}
                  aspectClass="h-full w-full"
                />
              </div>
            </section>

            {/* Two-Column Boutique Catalog + Sticky Desktop Basket */}
            <section id="portal-services" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-5">
                {/* Category Filter & Search */}
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5 text-[var(--text-muted)]" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full ps-10 pe-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] min-h-[44px]"
                    />
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCat('all')}
                      className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] ${
                        selectedCat === 'all'
                          ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t.portal.allCategories}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCat(cat.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] ${
                          selectedCat === cat.id
                            ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                            : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {cat.name[lang]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Image-Led Service Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredServices.map((srv) => {
                    const isSelected = selectedServiceIds.includes(srv.id);
                    const cat = categories.find((c) => c.id === srv.categoryId);
                    return (
                      <article
                        key={srv.id}
                        className={`rounded-2xl bg-[var(--bg-surface)] border overflow-hidden flex flex-col justify-between transition-all ${
                          isSelected
                            ? 'border-[var(--accent-rose)] ring-1 ring-[var(--accent-rose)]'
                            : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setDetailService(srv)}
                            className="w-full block text-start"
                          >
                            <LuxImage src={srv.mainImage} alt={srv.name[lang]} aspectClass="aspect-[4/3]" />
                          </button>

                          <div className="p-4 sm:p-5 space-y-2.5">
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {cat?.name[lang]} · {srv.durationMinutes} {t.minutes}
                            </div>
                            <h2 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
                              {srv.name[lang]}
                            </h2>
                            <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                              {srv.description[lang]}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 sm:px-5 pb-4 pt-2 flex items-center justify-between gap-2">
                          <div className="font-mono-nums">
                            <span className="text-base font-semibold text-[var(--text-primary)]">
                              {srv.discountedPrice ?? srv.price} {t.sar}
                            </span>
                            {srv.discountedPrice && (
                              <span className="text-xs line-through text-[var(--text-muted)] ms-2">
                                {srv.price}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailService(srv)}
                              className="px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[40px]"
                            >
                              {t.portal.viewDetails}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleServiceSelection(srv.id)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium min-h-[42px] whitespace-nowrap ${
                                isSelected
                                  ? 'bg-[var(--accent-rose)] text-white'
                                  : 'bg-[var(--bg-champagne)] text-[var(--text-primary)] hover:bg-[var(--accent-rose-soft)]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                              <span>{isSelected ? t.portal.selected : t.portal.selectService}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* Desktop Sticky Summary Column */}
              <aside className="hidden lg:block lg:col-span-4 sticky top-20 p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    {t.portal.selectedServicesBar}
                  </h2>
                  <span className="font-mono-nums text-xs text-[var(--text-muted)]">
                    {selectedServices.length}
                  </span>
                </div>

                {selectedServices.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] py-4">
                    {lang === 'ar'
                      ? 'اختاري خدمة واحدة أو أكثر للمتابعة.'
                      : 'Select one or more rituals to continue.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {selectedServices.map((srv) => (
                      <div key={srv.id} className="py-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {srv.name[lang]}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] font-mono-nums">
                            {srv.durationMinutes} {t.minutes} · {srv.discountedPrice ?? srv.price} {t.sar}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleServiceSelection(srv.id)}
                          aria-label={t.delete}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger-text)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">{t.portal.totalDuration}</span>
                    <span className="font-mono-nums font-medium">{totalDuration} {t.minutes}</span>
                  </div>
                  <div className="flex items-center justify-between text-base font-semibold">
                    <span>{t.portal.total}</span>
                    <span className="font-mono-nums">{totalPrice} {t.sar}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={selectedServices.length === 0}
                  onClick={() => setView('schedule')}
                  className="w-full py-3.5 px-4 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-40 min-h-[48px]"
                >
                  <span>{t.portal.continueToSpecialist}</span>
                  <ForwardIcon className="w-4 h-4" />
                </button>
              </aside>
            </section>
          </>
        )}

        {/* VIEW 2: SPECIALIST & TIME SLOT SELECTION */}
        {view === 'schedule' && (
          <section className="max-w-3xl mx-auto space-y-6">
            <button
              type="button"
              onClick={() => setView('storefront')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[40px]"
            >
              <BackIcon className="w-4 h-4" />
              <span>{t.portal.stepServices}</span>
            </button>

            {settings.multiBranchEnabled && (
              <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.branchLabel}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {branches.filter((b) => b.active).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBranchId(b.id)}
                      className={`p-3.5 rounded-xl border text-start transition-colors min-h-[48px] ${
                        selectedBranchId === b.id
                          ? 'border-[var(--accent-rose)] bg-[var(--accent-rose-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="text-sm font-medium text-[var(--text-primary)]">{b.name[lang]}</div>
                      <div className="text-xs text-[var(--text-muted)]">{b.address[lang]}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Specialist Choice */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.portal.chooseSpecialist}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedStaffId('any')}
                  className={`p-4 rounded-xl border text-start flex items-center gap-3 min-h-[56px] ${
                    selectedStaffId === 'any'
                      ? 'border-[var(--accent-rose)] bg-[var(--accent-rose-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[var(--bg-champagne)] flex items-center justify-center text-[var(--accent-rose)] shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    {t.portal.anySpecialist}
                  </div>
                </button>

                {eligibleSpecialists.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedStaffId(sp.id)}
                    className={`p-4 rounded-xl border text-start flex items-center gap-3 min-h-[56px] ${
                      selectedStaffId === sp.id
                        ? 'border-[var(--accent-rose)] bg-[var(--accent-rose-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                      style={{ backgroundColor: sp.avatarTone }}
                    >
                      {sp.avatarInitials[lang]}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">{sp.name[lang]}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{sp.title[lang]}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Date & Time Slots */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-5">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">{t.portal.chooseDate}</h2>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {AVAILABLE_DATES.map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setSelectedDate(d.date)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px] ${
                        selectedDate === d.date
                          ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                          : 'bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                      }`}
                    >
                      {d[lang]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">{t.portal.chooseTime}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ALL_SLOTS.map((slot) => {
                    const taken = isSlotTaken(slot);
                    const active = selectedTime === slot && !taken;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => setSelectedTime(slot)}
                        className={`py-3 px-3 rounded-xl font-mono-nums text-xs font-medium border min-h-[46px] transition-colors ${
                          taken
                            ? 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-muted)] line-through opacity-50 cursor-not-allowed'
                            : active
                            ? 'bg-[var(--accent-rose)] border-[var(--accent-rose)] text-white'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-rose)]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setView('review')}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <span>{t.portal.stepDetails}</span>
                  <ForwardIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 3: DETAILS, REVIEW & WHATSAPP SUBMISSION */}
        {view === 'review' && (
          <form onSubmit={handleSubmitOrder} className="max-w-3xl mx-auto space-y-6">
            <button
              type="button"
              onClick={() => setView('schedule')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[40px]"
            >
              <BackIcon className="w-4 h-4" />
              <span>{t.portal.stepTime}</span>
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Contact Form */}
              <div className="md:col-span-7 p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t.portal.yourDetails}</h2>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.portal.fullName}
                  </label>
                  <input
                    required
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder={lang === 'ar' ? 'الاسم الكامل (حروف فقط)' : 'Your full name (letters only)'}
                    className="w-full px-3.5 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[46px]"
                  />
                </div>

                <SaudiPhoneInput
                  lang={lang}
                  required
                  label={t.portal.mobileNumber}
                  value={clientPhone}
                  onChange={(val) => {
                    setClientPhone(val);
                    if (formError) setFormError('');
                  }}
                  showError={Boolean(formError)}
                />

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.portal.specialNotes}
                  </label>
                  <textarea
                    rows={3}
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={pdplConsent}
                    onChange={(e) => setPdplConsent(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-rose)]"
                  />
                  <span>
                    {lang === 'ar'
                      ? 'أوافق على معالجة اسمي ورقم جوالي لتنسيق وتأكيد موعدي لدى الصالون فقط وفق سياسة الخصوصية.'
                      : 'I consent to sharing my name and phone number with the salon solely to coordinate this booking.'}
                  </span>
                </label>

                {formError && (
                  <p className="text-xs text-[var(--status-danger-text)]">{formError}</p>
                )}
              </div>

              {/* Order Summary & WhatsApp Action */}
              <div className="md:col-span-5 p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.portal.reviewSummary}</h2>

                  <div className="divide-y divide-[var(--border-hairline)] text-xs">
                    {selectedServices.map((s) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                        <span className="text-[var(--text-primary)] font-medium">{s.name[lang]}</span>
                        <span className="font-mono-nums text-[var(--text-secondary)] shrink-0">
                          {s.discountedPrice ?? s.price} {t.sar}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">{t.portal.specialistLabel}</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {selectedStaffId === 'any'
                          ? t.portal.anySpecialist
                          : staff.find((s) => s.id === selectedStaffId)?.name[lang]}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">{t.portal.dateTimeLabel}</span>
                      <span className="font-mono-nums font-medium text-[var(--text-primary)]">
                        {selectedDate} · {selectedTime}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">{t.portal.totalDuration}</span>
                      <span className="font-mono-nums text-[var(--text-primary)]">
                        {totalDuration} {t.minutes}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[var(--border-hairline)] text-sm font-semibold">
                      <span>{t.portal.total}</span>
                      <span className="font-mono-nums">{totalPrice} {t.sar}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {t.portal.whatsappNotice}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#256D4B] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 min-h-[48px] disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{submitting ? '...' : t.portal.sendViaWhatsapp}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* VIEW 4: SUBMITTED & AWAITING CONFIRMATION */}
        {view === 'submitted' && lastOrder && (
          <section className="max-w-2xl mx-auto p-6 sm:p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-6">
            <div className="space-y-2">
              <StatusLabel status="awaiting_confirmation" lang={lang} />
              <h1 className="text-2xl font-semibold text-[var(--text-primary)] pt-1">
                {t.portal.requestSentTitle}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {t.portal.requestSentDesc}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-champagne)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-[var(--text-muted)] block">{t.portal.referenceCode}</span>
                <span className="text-lg font-mono-nums font-semibold text-[var(--text-primary)]">
                  {lastOrder.referenceCode}
                </span>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">{t.portal.whatsappFutureNotice}</span>
            </div>

            {/* Prepared WhatsApp Message Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {lang === 'ar' ? 'نص رسالة واتساب الجاهزة (Click to Chat):' : 'Prepared WhatsApp Message:'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(lastOrder.whatsappMessagePreview).catch(() => {});
                    setCopiedMsg(true);
                    setTimeout(() => setCopiedMsg(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-rose)]"
                >
                  {copiedMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMsg ? t.marketing.copied : t.portal.copyMessage}</span>
                </button>
              </div>
              <pre className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] whitespace-pre-wrap font-sans leading-relaxed">
                {lastOrder.whatsappMessagePreview}
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={
                  lastOrder.whatsappUrl ||
                  `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
                    lastOrder.whatsappMessagePreview
                  )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#256D4B] text-white text-xs font-semibold min-h-[46px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.portal.openWhatsappPreview}</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setLookupRef(lastOrder.referenceCode);
                  setView('manage');
                }}
                className="px-4 py-3 rounded-xl border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] min-h-[46px]"
              >
                {t.portal.manageMyRequest}
              </button>

              {onSwitchToFeedback && (
                <button
                  type="button"
                  onClick={onSwitchToFeedback}
                  className="px-4 py-3 rounded-xl border border-[var(--border-strong)] text-xs font-medium text-[var(--accent-rose)] min-h-[46px]"
                >
                  {t.switchToFeedback}
                </button>
              )}

              <button
                type="button"
                onClick={() => setView('storefront')}
                className="px-4 py-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {t.portal.newBookingStart}
              </button>
            </div>
          </section>
        )}

        {/* VIEW 5: MANAGE / CANCEL BOOKING REQUEST */}
        {view === 'manage' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <button
              type="button"
              onClick={() => setView('storefront')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[40px]"
            >
              <BackIcon className="w-4 h-4" />
              <span>{t.portal.browseServices}</span>
            </button>

            <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-5">
              <div>
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">{t.portal.manageOrder}</h1>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {t.portal.policyLabel} {settings.cancellationPolicy[lang]}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  value={lookupRef}
                  onChange={(e) => {
                    setLookupRef(e.target.value);
                    setManageFeedback('');
                    setManageError('');
                  }}
                  placeholder={t.portal.lookupPlaceholder}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[44px]"
                />
                <button
                  type="button"
                  disabled={lookupLoading}
                  onClick={() => void fetchLookupOrder(lookupRef)}
                  className="px-5 py-2.5 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold min-h-[44px]"
                >
                  {lookupLoading ? '...' : lang === 'ar' ? 'بحث' : 'Lookup'}
                </button>
              </div>

              {manageFeedback && (
                <div className="p-3.5 rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success-text)] text-xs font-medium">
                  {manageFeedback}
                </div>
              )}

              {manageError && (
                <div className="p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium">
                  {manageError}
                </div>
              )}

              {!managedBooking ? (
                <div className="p-6 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center text-xs text-[var(--text-secondary)]">
                  {t.emptyResults} (REQ-2026-4812 / REQ-2026-4813)
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono-nums text-sm font-semibold text-[var(--text-primary)]">
                        {managedBooking.referenceCode}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {managedBooking.clientName[lang]}
                      </div>
                    </div>
                    <StatusLabel status={managedBooking.status} lang={lang} />
                  </div>

                  <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-3 font-mono-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {managedBooking.date} · {managedBooking.startTime}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {staff.find((s) => s.id === managedBooking.staffId)?.name[lang] || t.portal.anySpecialist}
                    </span>
                    <span>
                      {managedBooking.totalPrice} {t.sar}
                    </span>
                  </div>

                  {managedBooking.status !== 'cancelled' &&
                    managedBooking.status !== 'completed' && (
                      <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
                        <div className="grid grid-cols-2 gap-2.5">
                          <select
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs"
                          >
                            {AVAILABLE_DATES.map((d) => (
                              <option key={d.date} value={d.date}>
                                {d[lang]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={rescheduleTime}
                            onChange={(e) => setRescheduleTime(e.target.value)}
                            className="px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-mono-nums"
                          >
                            {ALL_SLOTS.map((sl) => (
                              <option key={sl} value={sl}>
                                {sl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={async () => {
                              setManageError('');
                              setManageFeedback('');
                              try {
                                await api.updatePublicBooking(managedBooking.referenceCode, {
                                  action: 'reschedule',
                                  date: rescheduleDate,
                                  startTime: rescheduleTime,
                                });
                                setManageFeedback(
                                  lang === 'ar'
                                    ? 'تم تحديث الموعد المطلوب وبقي بانتظار تأكيد الصالون.'
                                    : 'Requested slot updated; awaiting salon confirmation.'
                                );
                                await fetchLookupOrder(managedBooking.referenceCode);
                                await onRefreshPortal?.();
                              } catch (err) {
                                setManageError(err instanceof Error ? err.message : 'Unable to reschedule');
                              }
                            }}
                            className="px-4 py-2.5 rounded-xl border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] min-h-[42px]"
                          >
                            {t.portal.rescheduleBtn}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              setManageError('');
                              setManageFeedback('');
                              try {
                                await api.updatePublicBooking(managedBooking.referenceCode, {
                                  action: 'cancel',
                                });
                                setManageFeedback(t.portal.cancelledSuccess);
                                await fetchLookupOrder(managedBooking.referenceCode);
                                await onRefreshPortal?.();
                              } catch (err) {
                                setManageError(err instanceof Error ? err.message : 'Unable to cancel');
                              }
                            }}
                            className="px-4 py-2.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium min-h-[42px]"
                          >
                            {t.portal.cancelBookingBtn}
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Sticky Bottom Basket Bar (<= 15% mobile viewport height) */}
      {view === 'storefront' && selectedServices.length > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-strong)] px-4 py-2.5">
          <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] font-mono-nums">
                {selectedServices.length} · {totalPrice} {t.sar}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] font-mono-nums">
                {totalDuration} {t.minutes}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setView('schedule')}
              className="px-4 py-2.5 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>{t.portal.continueToSpecialist}</span>
              <ForwardIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Service Detail & Gallery Modal */}
      {detailService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="relative">
              <LuxImage src={detailService.mainImage} alt={detailService.name[lang]} aspectClass="aspect-[4/3]" />
              <button
                type="button"
                onClick={() => setDetailService(null)}
                aria-label={t.close}
                className="absolute top-3 end-3 p-2.5 rounded-full bg-black/55 text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <div className="text-xs text-[var(--accent-rose)] font-medium">
                {categories.find((c) => c.id === detailService.categoryId)?.name[lang]} ·{' '}
                {detailService.durationMinutes} {t.minutes}
              </div>
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">{detailService.name[lang]}</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {detailService.description[lang]}
              </p>

              {detailService.gallery.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {detailService.gallery.map((g) => (
                    <div key={g.id} className="rounded-xl overflow-hidden">
                      <LuxImage src={g.url} alt={g.caption[lang]} aspectClass="aspect-[4/3]" />
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <div className="font-mono-nums">
                  <span className="text-lg font-semibold text-[var(--text-primary)]">
                    {detailService.discountedPrice ?? detailService.price} {t.sar}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedServiceIds.includes(detailService.id)) {
                      toggleServiceSelection(detailService.id);
                    }
                    setDetailService(null);
                  }}
                  className="px-5 py-3 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold min-h-[44px]"
                >
                  {selectedServiceIds.includes(detailService.id) ? t.portal.selected : t.portal.selectService}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
