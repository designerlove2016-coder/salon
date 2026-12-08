import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Globe,
  Heart,
  Lock,
  MessageSquareHeart,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Language, ThemeMode } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import {
  FEEDBACK_REACTION_OPTIONS,
  QUICK_DISLIKE_REASONS,
  SURVEY_CATEGORY_TITLES,
  SURVEY_OPEN_QUESTIONS,
  SURVEY_RATED_QUESTIONS,
  getReactionOptionForScore,
  type FeedbackCategoryKey,
  type FeedbackReactionOption,
  type SurveyOpenQuestionItem,
  type SurveyQuestionItem,
} from '../../data/feedbackQuestions';
import { api } from '../../services/api';
import { SaudiPhoneInput } from '../shared/SaudiPhoneInput';
import { getValidationMessage, validatePersonName, validateSaudiMobile } from '../../utils/validation';

interface CustomerFeedbackPortalProps {
  lang: Language;
  theme: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSwitchToBooking: () => void;
  onSwitchToDashboard: () => void;
}

type SurveyPhase = 'intro' | 'quiz' | 'open_feedback' | 'submitted';

const CATEGORY_ORDER: FeedbackCategoryKey[] = [
  'cleanliness',
  'staff',
  'service_quality',
  'client_experience',
  'overall',
];

const StickerVisual: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-[#ECFDF5] dark:bg-[#192D24] text-[#06684B] dark:text-emerald-300 font-bold text-xs p-3 text-center ${className}`}
      >
        {alt}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain select-none ${className}`}
    />
  );
};

export const CustomerFeedbackPortal: React.FC<CustomerFeedbackPortalProps> = ({
  lang,
  theme,
  onToggleLanguage,
  onToggleTheme,
  onSwitchToBooking,
  onSwitchToDashboard,
}) => {
  const t = UI_COPY[lang];
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedbackEnabled, setFeedbackEnabled] = useState(true);
  const [salonInfo, setSalonInfo] = useState<{
    salonName: { ar: string; en: string };
    tagline: { ar: string; en: string };
    city: { ar: string; en: string };
    slug: string;
  }>({
    salonName: { ar: 'دار ليلى للتجميل والسبا', en: 'Maison Layla Beauty & Spa' },
    tagline: { ar: 'عناية فاخرة وهدوء متكامل', en: 'Refined Sanctuary of Beauty' },
    city: { ar: 'الرياض', en: 'Riyadh' },
    slug: 'maison-layla',
  });
  const [services, setServices] = useState<{ id: string; name: { ar: string; en: string }; categoryId: string }[]>([]);
  const [specialists, setSpecialists] = useState<
    { id: string; name: { ar: string; en: string }; title: { ar: string; en: string } }[]
  >([]);
  const [ratedQuestions, setRatedQuestions] = useState<SurveyQuestionItem[]>(SURVEY_RATED_QUESTIONS);
  const [openQuestions, setOpenQuestions] = useState<SurveyOpenQuestionItem[]>(SURVEY_OPEN_QUESTIONS);

  // Interactive Quiz State
  const [phase, setPhase] = useState<SurveyPhase>('intro');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const autoAdvanceTimerRef = useRef<number | null>(null);

  // Form Data
  const [bookingRef, setBookingRef] = useState(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      return qs.get('ref')?.trim() || '';
    } catch {
      return '';
    }
  });
  const [staffId, setStaffId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [dislikeNotes, setDislikeNotes] = useState<Record<string, { reasons: string[]; note: string }>>({});
  const [likedMost, setLikedMost] = useState('');
  const [needsImprovement, setNeedsImprovement] = useState('');
  const [facedIssue, setFacedIssue] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [pdplConsent, setPdplConsent] = useState(false);

  const clearPendingAutoAdvance = () => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPendingAutoAdvance();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.fetchPublicFeedbackConfig();
      setSalonInfo(data.salon);
      setFeedbackEnabled(data.feedbackEnabled);
      setServices(data.services || []);
      setSpecialists(data.specialists || []);
      if (data.ratedQuestions?.length) setRatedQuestions(data.ratedQuestions);
      if (data.openQuestions?.length) setOpenQuestions(data.openQuestions);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load survey.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConfig();
  }, []);

  const totalRated = ratedQuestions.length;
  const currentQ = ratedQuestions[questionIdx];
  const answeredCount = useMemo(
    () => ratedQuestions.filter((q) => answers[q.id] !== undefined).length,
    [answers, ratedQuestions]
  );

  const progressPercent = useMemo(() => {
    if (phase === 'submitted') return 100;
    if (phase === 'intro') return 0;
    if (phase === 'open_feedback') return 96;
    return Math.min(94, Math.max(4, Math.round(((questionIdx + 1) / totalRated) * 92)));
  }, [phase, questionIdx, totalRated]);

  // Compile quick dissatisfaction notes into facedIssue if user selected "ما أعجبني"
  const compiledDislikeSummary = useMemo(() => {
    const entries: string[] = [];
    for (const q of ratedQuestions) {
      if (answers[q.id] === 1) {
        const detail = dislikeNotes[q.id];
        const parts: string[] = [];
        if (detail?.reasons?.length) parts.push(detail.reasons.join('، '));
        if (detail?.note?.trim()) parts.push(detail.note.trim());
        if (parts.length > 0) {
          entries.push(`${q.label[lang]} (${parts.join(' - ')})`);
        }
      }
    }
    return entries.join(' | ');
  }, [answers, dislikeNotes, lang, ratedQuestions]);

  const goToOpenFeedback = () => {
    clearPendingAutoAdvance();
    if (!facedIssue.trim() && compiledDislikeSummary) {
      setFacedIssue(compiledDislikeSummary);
    }
    setPhase('open_feedback');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSticker = (q: SurveyQuestionItem, option: FeedbackReactionOption) => {
    clearPendingAutoAdvance();
    setFormError('');
    setAnswers((prev) => ({ ...prev, [q.id]: option.score }));

    // If customer taps "ما أعجبني" (1), keep the card open so the inline follow-up drawer pops out smoothly
    if (option.score === 1) {
      return;
    }

    if (autoAdvance) {
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        if (questionIdx < totalRated - 1) {
          setQuestionIdx((idx) => Math.min(totalRated - 1, idx + 1));
        } else {
          goToOpenFeedback();
        }
      }, 420);
    }
  };

  const toggleQuickDislikeReason = (qid: string, reasonLabel: string) => {
    setDislikeNotes((prev) => {
      const current = prev[qid] || { reasons: [], note: '' };
      const exists = current.reasons.includes(reasonLabel);
      const nextReasons = exists
        ? current.reasons.filter((r) => r !== reasonLabel)
        : [...current.reasons, reasonLabel];
      return { ...prev, [qid]: { ...current, reasons: nextReasons } };
    });
  };

  const updateQuickDislikeText = (qid: string, text: string) => {
    setDislikeNotes((prev) => {
      const current = prev[qid] || { reasons: [], note: '' };
      return { ...prev, [qid]: { ...current, note: text } };
    });
  };

  const handleNextQuestion = () => {
    clearPendingAutoAdvance();
    setFormError('');
    if (!currentQ) return;
    if (answers[currentQ.id] === undefined) {
      setFormError(
        lang === 'ar'
          ? 'اضغطي على الصورة المعبّرة عن رأيكِ للمتابعة.'
          : 'Tap the 3D reaction card that best matches your experience to continue.'
      );
      return;
    }
    if (questionIdx < totalRated - 1) {
      setQuestionIdx((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      goToOpenFeedback();
    }
  };

  const handleBack = () => {
    clearPendingAutoAdvance();
    setFormError('');
    if (phase === 'open_feedback') {
      setPhase('quiz');
      setQuestionIdx(totalRated - 1);
    } else if (phase === 'quiz') {
      if (questionIdx > 0) {
        setQuestionIdx((i) => i - 1);
      } else {
        setPhase('intro');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasOptionalContact = Boolean(clientName.trim() || clientPhone.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const missingQ = ratedQuestions.find((q) => answers[q.id] === undefined);
    if (missingQ) {
      setPhase('quiz');
      setQuestionIdx(Math.max(0, missingQ.order - 1));
      setFormError(
        lang === 'ar'
          ? `يرجى إكمال السؤال رقم ${missingQ.order}.`
          : `Please complete question #${missingQ.order}.`
      );
      return;
    }

    let cleanName: string | undefined;
    if (clientName.trim()) {
      const nc = validatePersonName(clientName);
      if (!nc.valid) {
        setFormError(getValidationMessage(nc.error, lang));
        return;
      }
      cleanName = nc.value;
    }

    let cleanPhone: string | undefined;
    if (clientPhone.trim()) {
      const pc = validateSaudiMobile(clientPhone);
      if (!pc.valid) {
        setFormError(getValidationMessage(pc.error, lang));
        return;
      }
      cleanPhone = pc.value;
    }

    if ((cleanName || cleanPhone) && !pdplConsent) {
      setFormError(
        lang === 'ar'
          ? 'يرجى تأكيد الموافقة على مشاركة الاسم أو الجوال مع إدارة الصالون لمتابعة ملاحظتكِ.'
          : 'Please confirm privacy consent before submitting optional name or mobile details.'
      );
      return;
    }

    const finalFacedIssue = facedIssue.trim() || compiledDislikeSummary || undefined;

    setSubmitting(true);
    try {
      await api.submitPublicFeedback({
        bookingRef: bookingRef.trim() || undefined,
        staffId: staffId || undefined,
        serviceId: serviceId || undefined,
        answers,
        likedMost: likedMost.trim() || undefined,
        needsImprovement: needsImprovement.trim() || undefined,
        facedIssue: finalFacedIssue,
        suggestions: suggestions.trim() || undefined,
        clientName: cleanName,
        clientPhone: cleanPhone,
        pdplConsent: hasOptionalContact ? pdplConsent : false,
        lang,
      });
      setPhase('submitted');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Compute live guest mood reaction for summary / Q23 NPS card
  const npsCurrentScore = currentQ?.scale === '0-10' ? answers[currentQ.id] : undefined;
  const npsMoodOption = useMemo(() => {
    if (npsCurrentScore === undefined) return FEEDBACK_REACTION_OPTIONS[0];
    if (npsCurrentScore >= 9) return FEEDBACK_REACTION_OPTIONS[0];
    if (npsCurrentScore >= 7) return FEEDBACK_REACTION_OPTIONS[1];
    if (npsCurrentScore >= 5) return FEEDBACK_REACTION_OPTIONS[2];
    return FEEDBACK_REACTION_OPTIONS[3];
  }, [npsCurrentScore]);

  const averageMoodOption = useMemo(() => {
    const vals = Object.entries(answers)
      .filter(([k]) => k !== 'q23')
      .map(([, v]) => v);
    if (vals.length === 0) return FEEDBACK_REACTION_OPTIONS[0];
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return getReactionOptionForScore(mean);
  }, [answers]);

  return (
    <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0D1512] text-[#14271F] dark:text-[#F0F7F4] pb-14 transition-colors">
      {/* Compact Tactile Top Navigation Bar (inspired by Quiz Reference) */}
      <header className="sticky top-0 z-30 bg-[#F3F7F4]/92 dark:bg-[#0D1512]/92 backdrop-blur-md border-b border-[#DCE7E0] dark:border-[#1E3128]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left/Start Circular Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToBooking}
              title={t.switchToPortal}
              aria-label={t.switchToPortal}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#16241E] border border-[#D8E5DD] dark:border-[#273E34] shadow-sm flex items-center justify-center text-[#1B3A2D] dark:text-[#D5E6DE] hover:border-[#06684B] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleLanguage}
              className="h-11 px-3 rounded-full bg-white dark:bg-[#16241E] border border-[#D8E5DD] dark:border-[#273E34] shadow-sm inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B3A2D] dark:text-[#D5E6DE] hover:border-[#06684B] transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#06684B] dark:text-emerald-400" />
              <span>{t.languageToggle}</span>
            </button>
          </div>

          {/* Center Progress Readout + Gradient Bar */}
          {!loading && !loadError && feedbackEnabled && phase !== 'submitted' && (
            <div className="flex-1 max-w-sm px-2">
              <div className="text-center text-xs font-bold text-[#06684B] dark:text-emerald-300 font-mono-nums mb-1.5 truncate">
                {phase === 'intro'
                  ? salonInfo.salonName[lang]
                  : phase === 'open_feedback'
                  ? lang === 'ar'
                    ? 'الخطوة الأخيرة · رأيكِ يهمنا'
                    : 'Final Step · Open Notes'
                  : lang === 'ar'
                  ? `السؤال ${questionIdx + 1} من ${totalRated}`
                  : `Question ${questionIdx + 1} of ${totalRated}`}
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#E1ECE5] dark:bg-[#1B2C24] overflow-hidden shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#047857] via-[#10B981] to-[#D97706] transition-all duration-300"
                  style={{ width: `${Math.max(4, progressPercent)}%` }}
                />
              </div>
            </div>
          )}

          {/* Right/End Theme & Back Circular Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? t.darkMode : t.lightMode}
              className="w-11 h-11 rounded-full bg-white dark:bg-[#16241E] border border-[#D8E5DD] dark:border-[#273E34] shadow-sm flex items-center justify-center text-[#1B3A2D] dark:text-[#D5E6DE] hover:border-[#06684B] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {(phase === 'quiz' || phase === 'open_feedback') && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={lang === 'ar' ? 'السابق' : 'Back'}
                className="w-11 h-11 rounded-full bg-white dark:bg-[#16241E] border border-[#D8E5DD] dark:border-[#273E34] shadow-sm flex items-center justify-center text-[#1B3A2D] dark:text-[#D5E6DE] hover:border-[#06684B] transition-colors"
              >
                <BackIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {loading ? (
          <div className="max-w-xl mx-auto p-10 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm text-center text-sm text-[#4A6357] dark:text-[#A9C2B6]">
            {lang === 'ar' ? 'جاري تجهيز بطاقات التقييم...' : 'Preparing your interactive survey...'}
          </div>
        ) : loadError ? (
          <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] text-center space-y-4">
            <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadConfig()}
              className="px-6 py-3 rounded-2xl bg-[#06684B] border-b-4 border-[#023D2B] text-white text-sm font-bold min-h-[44px]"
            >
              {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        ) : !feedbackEnabled ? (
          <section className="max-w-xl mx-auto p-8 rounded-3xl bg-[#FAF6ED] dark:bg-[#15221C] border border-[#E5DEC9] dark:border-[#253B31] text-center space-y-4 shadow-sm">
            <Lock className="w-8 h-8 text-[#B45309] dark:text-amber-400 mx-auto" />
            <h1 className="text-2xl font-bold">{lang === 'ar' ? 'الاستبيان متوقف مؤقتاً' : 'Feedback Survey Currently Paused'}</h1>
            <p className="text-sm text-[#51685C] dark:text-[#A8C1B5] leading-relaxed">
              {lang === 'ar'
                ? 'نشكركِ على رغبتكِ في مشاركة رأيكِ. استقبال الردود الجديدة متوقف حالياً من إعدادات الصالون.'
                : 'Thank you for wanting to share your thoughts. The salon is not accepting new survey responses at the moment.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSwitchToBooking}
                className="px-6 py-3 rounded-2xl bg-[#06684B] border-b-4 border-[#023D2B] text-white text-xs font-bold min-h-[44px]"
              >
                {t.switchToPortal}
              </button>
              <button
                type="button"
                onClick={onSwitchToDashboard}
                className="px-5 py-3 rounded-2xl bg-white dark:bg-[#1D2E26] border border-[#D4E2DA] dark:border-[#2D473B] text-xs font-semibold min-h-[44px]"
              >
                {t.switchToDashboard}
              </button>
            </div>
          </section>
        ) : phase === 'submitted' ? (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="max-w-xl mx-auto p-7 sm:p-10 rounded-3xl bg-[#FAF6ED] dark:bg-[#15221C] border border-[#E6DFC8] dark:border-[#263C32] shadow-sm text-center space-y-6"
          >
            <div className="w-44 h-44 mx-auto rounded-3xl bg-white dark:bg-[#1D2F27] p-3 shadow-md border border-[#E6DFC8] dark:border-[#2C473B] flex items-center justify-center">
              <StickerVisual
                src="/assets/aistudio/_____9338e417.jpg"
                alt={lang === 'ar' ? 'شكراً لكِ من القلب' : 'Thank you!'}
                className="w-full h-full rounded-2xl"
              />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#14271F] dark:text-[#F0F7F4]">
                {lang === 'ar' ? 'شكراً لكِ من القلب!' : 'Thank You So Much!'}
              </h1>
              <p className="text-sm text-[#4F685B] dark:text-[#A9C2B6] leading-relaxed max-w-md mx-auto">
                {lang === 'ar'
                  ? `تم تسجيل تقييمكِ في ${salonInfo.salonName.ar} بنجاح. انطباعكِ يصنع فرقاً حقيقياً في كل زيارة قادمة.`
                  : `Your reaction has been saved for ${salonInfo.salonName.en}. Your voice elevates every detail of your next visit.`}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1A2A23] border border-[#DCE7E0] dark:border-[#294035] flex items-center justify-center gap-3 max-w-xs mx-auto">
              <StickerVisual
                src={averageMoodOption.image}
                alt={averageMoodOption.label[lang]}
                className="w-12 h-12 rounded-xl bg-[#F8FAF8]"
              />
              <div className="text-start">
                <div className="text-[11px] text-[#5B7266] dark:text-[#98B2A5]">
                  {lang === 'ar' ? 'انطباعكِ العام' : 'Overall Vibe'}
                </div>
                <div className="text-sm font-bold text-[#06684B] dark:text-emerald-300">
                  {averageMoodOption.label[lang]}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onSwitchToBooking}
                className="px-7 py-3.5 rounded-2xl bg-[#06684B] hover:bg-[#05573F] border-b-4 border-[#023D2B] active:border-b-0 active:translate-y-1 text-white text-sm font-bold min-h-[48px] transition-all"
              >
                {t.portal.bookNow}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setDislikeNotes({});
                  setLikedMost('');
                  setNeedsImprovement('');
                  setFacedIssue('');
                  setSuggestions('');
                  setQuestionIdx(0);
                  setPhase('intro');
                }}
                className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-2xl bg-white dark:bg-[#1D2E26] border border-[#D4E2DA] dark:border-[#2D473B] text-xs font-semibold min-h-[48px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تقييم جديد' : 'Submit Another'}</span>
              </button>
            </div>
          </motion.section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
            {/* Desktop Left Milestone & Completion Rail (hidden on mobile where top bar tracks progress) */}
            <aside className="hidden lg:block space-y-4 sticky top-24">
              {/* Feature Highlight Card (inspired by Image 3) */}
              <div className="p-5 rounded-3xl bg-[#FAF6ED] dark:bg-[#16231D] border border-[#E6DEC8] dark:border-[#263C32] shadow-sm flex items-center gap-3.5">
                <div className="w-20 h-20 rounded-2xl bg-white dark:bg-[#1F3129] p-1.5 border border-[#E6DEC8] dark:border-[#2D483C] shrink-0 shadow-sm">
                  <StickerVisual
                    src="/assets/aistudio/976296025499368001_f80ca9e6.jpg"
                    alt={salonInfo.salonName[lang]}
                    className="w-full h-full rounded-xl"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#06684B] dark:text-emerald-300">
                    {salonInfo.city[lang]} · {lang === 'ar' ? '١–٢ دقيقة' : '1–2 min'}
                  </div>
                  <div className="text-base font-bold text-[#14271F] dark:text-[#F0F7F4] truncate mt-0.5">
                    {salonInfo.salonName[lang]}
                  </div>
                  <div className="text-xs text-[#5B7266] dark:text-[#9DB6AA] truncate">
                    {salonInfo.tagline[lang]}
                  </div>
                </div>
              </div>

              {/* Progress Card (inspired by Image 2: اكتمال تقييمك XX%) */}
              <div className="p-5 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#06684B] dark:text-emerald-300">
                    {lang === 'ar' ? 'اكتمال تقييمكِ' : 'Survey Progress'}
                  </span>
                  <span className="font-mono-nums text-[#C89216] dark:text-amber-400">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-3 rounded-full bg-[#EDF3EF] dark:bg-[#1D2F27] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#047857] via-[#10B981] to-[#E5B83B] transition-all duration-300"
                    style={{ width: `${Math.max(5, progressPercent)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5B7266] dark:text-[#98B2A5] font-mono-nums">
                  <span>
                    {lang === 'ar' ? `${answeredCount} / ${totalRated} سؤال` : `${answeredCount} / ${totalRated} rated`}
                  </span>
                  <span>{phase === 'open_feedback' ? (lang === 'ar' ? 'الملاحظات' : 'Final Step') : ''}</span>
                </div>
              </div>

              {/* Interactive Section Jump List */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm space-y-1.5">
                <div className="px-2 pb-1 text-xs font-bold text-[#4B6357] dark:text-[#9CB5A8]">
                  {lang === 'ar' ? 'محاور التقييم' : 'Survey Sections'}
                </div>
                {CATEGORY_ORDER.map((cat) => {
                  const qs = ratedQuestions.filter((q) => q.category === cat);
                  const doneCount = qs.filter((q) => answers[q.id] !== undefined).length;
                  const allDone = qs.length > 0 && doneCount === qs.length;
                  const isCurrent = phase === 'quiz' && currentQ?.category === cat;
                  const firstIdx = ratedQuestions.findIndex((q) => q.category === cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        clearPendingAutoAdvance();
                        if (firstIdx >= 0) {
                          setPhase('quiz');
                          setQuestionIdx(firstIdx);
                        }
                      }}
                      className={`w-full px-3 py-2.5 rounded-2xl text-start flex items-center justify-between gap-2 text-xs transition-colors ${
                        isCurrent
                          ? 'bg-[#ECFDF5] dark:bg-[#123629] text-[#06684B] dark:text-emerald-300 font-bold border border-[#06684B]/30'
                          : 'hover:bg-[#F5F9F6] dark:hover:bg-[#1B2C24] text-[#3E564B] dark:text-[#B4CBC0]'
                      }`}
                    >
                      <span className="truncate">{SURVEY_CATEGORY_TITLES[cat][lang]}</span>
                      <span className="font-mono-nums text-[11px] shrink-0 inline-flex items-center gap-1">
                        {allDone ? (
                          <Check className="w-3.5 h-3.5 text-[#06684B] dark:text-emerald-400" />
                        ) : (
                          `${doneCount}/${qs.length}`
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Primary Interactive Stage */}
            <div className="min-w-0">
              {formError && (
                <div
                  role="alert"
                  className="mb-4 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold"
                >
                  {formError}
                </div>
              )}

              {/* PHASE 0: INTRO & OPTIONAL VISIT CONTEXT */}
              {phase === 'intro' && (
                <motion.section
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-5"
                >
                  {/* Warm Cream Card with 3D Sticker (inspired by Image 3) */}
                  <div className="p-6 sm:p-8 rounded-3xl bg-[#FAF6ED] dark:bg-[#16231D] border border-[#E5DEC8] dark:border-[#263C32] shadow-sm flex flex-col sm:flex-row items-center gap-6">
                    <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white dark:bg-[#1E3129] p-2.5 border border-[#E5DEC8] dark:border-[#2D473B] shadow-md shrink-0">
                      <StickerVisual
                        src="/assets/aistudio/976296025499368001_f80ca9e6.jpg"
                        alt={salonInfo.salonName[lang]}
                        className="w-full h-full rounded-2xl"
                      />
                    </div>

                    <div className="flex-1 text-center sm:text-start space-y-2">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#06684B] dark:text-emerald-300">
                        <span>{salonInfo.salonName[lang]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {lang === 'ar' ? '١–٢ دقيقة' : '1–2 min'}
                        </span>
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-bold text-[#14271F] dark:text-[#F0F7F4] leading-snug">
                        {lang === 'ar' ? 'عبّري عن تجربتكِ بلمسة واحدة' : 'Tap Your Reaction — No Boring Stars'}
                      </h1>
                      <p className="text-xs sm:text-sm text-[#51685C] dark:text-[#A9C2B6] leading-relaxed">
                        {lang === 'ar'
                          ? 'اختاري التعبير الأقرب لشعوركِ بالضغط مباشرة على الصورة: أروع، ممتاز، جيد، أو ما أعجبني.'
                          : 'Simply tap the 3D character card that matches how you felt — Amazing, Excellent, Good, or Didn’t Like.'}
                      </p>
                    </div>
                  </div>

                  {/* Preview of the 4 3D Sticker Reactions */}
                  <div className="p-5 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm space-y-4">
                    <div className="text-xs font-bold text-[#496356] dark:text-[#A6BEB2]">
                      {lang === 'ar' ? 'تفاصيل الزيارة (اختياري قبل البدء)' : 'Visit Details (Optional)'}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium text-[#4F685B] dark:text-[#9DB6AA] mb-1.5">
                          {lang === 'ar' ? 'الرقم المرجعي للحجز' : 'Booking Ref ID'}
                        </label>
                        <input
                          dir="ltr"
                          value={bookingRef}
                          onChange={(e) => setBookingRef(e.target.value)}
                          placeholder="REQ-2026-4812"
                          className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-[#CEDCD4] dark:border-[#2A4237] bg-[#F8FAF8] dark:bg-[#101B16] text-sm font-mono-nums"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#4F685B] dark:text-[#9DB6AA] mb-1.5">
                          {lang === 'ar' ? 'الخدمة المقدمة' : 'Service Received'}
                        </label>
                        <select
                          value={serviceId}
                          onChange={(e) => setServiceId(e.target.value)}
                          className="w-full min-h-[46px] px-3 py-2.5 rounded-2xl border border-[#CEDCD4] dark:border-[#2A4237] bg-[#F8FAF8] dark:bg-[#101B16] text-sm"
                        >
                          <option value="">{lang === 'ar' ? '— اختياري: الخدمة —' : '— Optional service —'}</option>
                          {services.map((srv) => (
                            <option key={srv.id} value={srv.id}>
                              {srv.name[lang]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#4F685B] dark:text-[#9DB6AA] mb-1.5">
                          {lang === 'ar' ? 'الأخصائية' : 'Specialist'}
                        </label>
                        <select
                          value={staffId}
                          onChange={(e) => setStaffId(e.target.value)}
                          className="w-full min-h-[46px] px-3 py-2.5 rounded-2xl border border-[#CEDCD4] dark:border-[#2A4237] bg-[#F8FAF8] dark:bg-[#101B16] text-sm"
                        >
                          <option value="">{lang === 'ar' ? '— اختياري: الأخصائية —' : '— Optional specialist —'}</option>
                          {specialists.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name[lang]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Warm Gold Tactile Start Button (inspired by Image 2) */}
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setPhase('quiz');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-gradient-to-b from-[#E5B83B] to-[#C89216] hover:from-[#ECC24B] hover:to-[#D49C1B] text-[#1D1504] font-bold text-base border-b-4 border-[#8A6105] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    <span>{lang === 'ar' ? 'يلا نبدأ التقييم!' : "Let's Start Your Reaction!"}</span>
                    <ForwardIcon className="w-5 h-5" />
                  </button>
                </motion.section>
              )}

              {/* PHASE 1: INTERACTIVE 3D STICKER QUIZ CARDS (One Question at a Time) */}
              {phase === 'quiz' && currentQ && (
                <AnimatePresence mode="wait">
                  <motion.section
                    key={currentQ.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm space-y-6"
                  >
                    {/* Question Header */}
                    <div className="space-y-2 text-center sm:text-start">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#06684B] dark:text-emerald-300">
                        <span>{SURVEY_CATEGORY_TITLES[currentQ.category][lang]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums">
                          {lang === 'ar'
                            ? `${currentQ.order} / ${totalRated}`
                            : `${currentQ.order} / ${totalRated}`}
                        </span>
                      </div>

                      <h1 className="text-xl sm:text-3xl font-bold text-[#14271F] dark:text-[#F0F7F4] leading-snug">
                        {currentQ.label[lang]}
                      </h1>
                    </div>

                    {/* 3D Character Sticker Reaction Scale (Replaces 1-5 stars) */}
                    {currentQ.scale === '1-5' ? (
                      <div className="space-y-5">
                        <div
                          role="radiogroup"
                          aria-label={currentQ.label[lang]}
                          className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4"
                        >
                          {FEEDBACK_REACTION_OPTIONS.map((opt) => {
                            const selected = answers[currentQ.id] === opt.score;
                            const isDislike = opt.score === 1;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => handleSelectSticker(currentQ, opt)}
                                className={`group relative p-3.5 sm:p-4 rounded-3xl border-2 text-center flex flex-col items-center justify-between gap-2.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06684B] ${
                                  selected
                                    ? isDislike
                                      ? 'border-red-600 dark:border-red-400 bg-red-50 dark:bg-red-950/40 shadow-[0_6px_0_rgba(220,38,38,0.22)] -translate-y-1'
                                      : 'border-[#06684B] dark:border-emerald-400 bg-[#ECFDF5] dark:bg-[#113327] shadow-[0_6px_0_rgba(6,104,75,0.22)] -translate-y-1'
                                    : 'border-[#E0EAE4] dark:border-[#273E33] bg-[#FAF9F5] dark:bg-[#192922] hover:border-[#06684B]/50 hover:-translate-y-0.5 border-b-4 border-b-[#D5E1DA] dark:border-b-[#22372D]'
                                }`}
                              >
                                {/* Selection Checkmark Circle (inspired by Image 1) */}
                                <span
                                  className={`absolute top-3 end-3 w-6 h-6 rounded-full flex items-center justify-center transition-transform ${
                                    selected
                                      ? isDislike
                                        ? 'bg-red-600 text-white scale-100'
                                        : 'bg-[#06684B] text-white scale-100'
                                      : 'border-2 border-[#CBD9D1] dark:border-[#395548] bg-white dark:bg-[#13201A] scale-90'
                                  }`}
                                >
                                  {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </span>

                                {/* Clickable 3D Character Sticker */}
                                <div
                                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white dark:bg-[#1E3129] p-1.5 shadow-sm overflow-hidden transition-transform duration-150 ${
                                    selected ? 'scale-105' : 'group-hover:scale-105'
                                  }`}
                                >
                                  <StickerVisual
                                    src={opt.image}
                                    alt={opt.label[lang]}
                                    className="w-full h-full rounded-xl"
                                  />
                                </div>

                                <div className="space-y-0.5">
                                  <div
                                    className={`text-base sm:text-lg font-bold ${
                                      selected
                                        ? isDislike
                                          ? 'text-red-700 dark:text-red-300'
                                          : 'text-[#06684B] dark:text-emerald-300'
                                        : 'text-[#14271F] dark:text-[#F0F7F4]'
                                    }`}
                                  >
                                    {opt.label[lang]}
                                  </div>
                                  <div className="text-[11px] text-[#5E766A] dark:text-[#9BB5A8]">
                                    {opt.subtitle[lang]}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Live Reaction Feedback Pop-up Right Under the Selected Sticker */}
                        {answers[currentQ.id] !== undefined && (
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`p-4 rounded-2xl border space-y-3 ${
                              answers[currentQ.id] === 1
                                ? 'bg-red-50/90 dark:bg-red-950/35 border-red-200 dark:border-red-800'
                                : 'bg-[#ECFDF5] dark:bg-[#113327] border-[#B7E4CE] dark:border-emerald-800'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#1B2D25] p-1 shrink-0 shadow-sm">
                                <StickerVisual
                                  src={getReactionOptionForScore(answers[currentQ.id]).image}
                                  alt={getReactionOptionForScore(answers[currentQ.id]).label[lang]}
                                  className="w-full h-full rounded-lg"
                                />
                              </div>
                              <div className="text-xs sm:text-sm font-semibold text-[#14271F] dark:text-[#F0F7F4]">
                                {getReactionOptionForScore(answers[currentQ.id]).responseFeedback[lang]}
                              </div>
                            </div>

                            {/* Instant Quick-Reason Pop-Out when Customer Taps "ما أعجبني" */}
                            {answers[currentQ.id] === 1 && (
                              <div className="pt-2 border-t border-red-200/70 dark:border-red-800/60 space-y-2.5">
                                <div className="text-xs font-bold text-red-700 dark:text-red-300">
                                  {lang === 'ar'
                                    ? 'ساعدينا نعدّلها فوراً — وش السبب؟ (اختياري)'
                                    : 'Help us fix it immediately — what bothered you? (Optional)'}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {QUICK_DISLIKE_REASONS.map((reason) => {
                                    const active = (dislikeNotes[currentQ.id]?.reasons || []).includes(reason[lang]);
                                    return (
                                      <button
                                        key={reason.id}
                                        type="button"
                                        onClick={() => toggleQuickDislikeReason(currentQ.id, reason[lang])}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors min-h-[36px] ${
                                          active
                                            ? 'bg-red-600 border-red-600 text-white'
                                            : 'bg-white dark:bg-[#1C2A24] border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 hover:border-red-400'
                                        }`}
                                      >
                                        {reason[lang]}
                                      </button>
                                    );
                                  })}
                                </div>
                                <input
                                  value={dislikeNotes[currentQ.id]?.note || ''}
                                  onChange={(e) => updateQuickDislikeText(currentQ.id, e.target.value)}
                                  placeholder={
                                    lang === 'ar'
                                      ? 'أو اكتبي ملاحظتكِ السريعة هنا ثم اضغطي التالي...'
                                      : 'Or write a quick note here then tap Next...'
                                  }
                                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-[#101B16] text-xs"
                                />
                              </div>
                            )}
                          </motion.div>
                        )}
                      </div>
                    ) : (
                      /* Q23 NPS (0-10) with Dynamic Live 3D Character Sticker Preview */
                      <div className="space-y-5">
                        <div className="p-4 sm:p-5 rounded-3xl bg-[#FAF6ED] dark:bg-[#182721] border border-[#E5DEC8] dark:border-[#2A4237] flex items-center gap-4">
                          <div className="w-20 h-20 rounded-2xl bg-white dark:bg-[#20332B] p-1.5 shadow-sm shrink-0">
                            <StickerVisual
                              src={npsMoodOption.image}
                              alt={npsMoodOption.label[lang]}
                              className="w-full h-full rounded-xl"
                            />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-[#5E766A] dark:text-[#9DB6AA]">
                              {npsCurrentScore !== undefined
                                ? lang === 'ar'
                                  ? `اختياركِ: ${npsCurrentScore} من 10`
                                  : `Your Pick: ${npsCurrentScore} / 10`
                                : lang === 'ar'
                                ? 'اختاري الدرجة من 0 إلى 10'
                                : 'Tap your score from 0 to 10'}
                            </div>
                            <div className="text-base sm:text-lg font-bold text-[#06684B] dark:text-emerald-300 mt-0.5">
                              {npsCurrentScore !== undefined
                                ? npsMoodOption.label[lang]
                                : lang === 'ar'
                                ? 'قدّري احتمالية ترشيحنا لصديقاتكِ'
                                : 'How likely are you to recommend us?'}
                            </div>
                          </div>
                        </div>

                        <div
                          dir="ltr"
                          role="radiogroup"
                          aria-label={currentQ.label[lang]}
                          className="grid grid-cols-6 sm:grid-cols-11 gap-2"
                        >
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                            const active = answers[currentQ.id] === score;
                            return (
                              <button
                                key={score}
                                type="button"
                                onClick={() => {
                                  clearPendingAutoAdvance();
                                  setFormError('');
                                  setAnswers((prev) => ({ ...prev, [currentQ.id]: score }));
                                }}
                                aria-pressed={active}
                                className={`min-h-[48px] rounded-2xl border-2 font-mono-nums text-sm font-bold transition-all ${
                                  active
                                    ? 'bg-[#06684B] border-[#06684B] text-white shadow-[0_4px_0_#023D2B] -translate-y-0.5'
                                    : 'bg-[#FAF9F5] dark:bg-[#192922] border-[#DCE7E0] dark:border-[#273E33] text-[#14271F] dark:text-[#F0F7F4] hover:border-[#06684B]'
                                }`}
                              >
                                {score}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex justify-between text-xs text-[#5E766A] dark:text-[#9BB5A8]">
                          <span>{lang === 'ar' ? '٠ = غير محتمل إطلاقاً' : '0 = Not likely'}</span>
                          <span>{lang === 'ar' ? '١٠ = بالتأكيد أرشحه' : '10 = Extremely likely'}</span>
                        </div>
                      </div>
                    )}

                    {/* Auto-advance preference + Bottom Emerald CTA (inspired by Image 1) */}
                    <div className="pt-2 space-y-3">
                      {currentQ.scale === '1-5' && (
                        <div className="flex items-center justify-between text-xs text-[#5E766A] dark:text-[#9BB5A8]">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoAdvance}
                              onChange={(e) => setAutoAdvance(e.target.checked)}
                              className="w-4 h-4 accent-[#06684B] rounded"
                            />
                            <span>
                              {lang === 'ar' ? 'انتقال تلقائي للسؤال التالي عند اختيار الصورة' : 'Auto-advance after tapping reaction'}
                            </span>
                          </label>
                          <span className="font-mono-nums">
                            {answeredCount}/{totalRated}
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-[#06684B] hover:bg-[#05573F] text-white font-bold text-base border-b-4 border-[#023D2B] active:border-b-0 active:translate-y-1 transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        <span>
                          {questionIdx < totalRated - 1
                            ? lang === 'ar'
                              ? 'السؤال التالي'
                              : 'Next Question'
                            : lang === 'ar'
                            ? 'المتابعة للملاحظات الأخيرة'
                            : 'Continue to Final Notes'}
                        </span>
                        <ForwardIcon className="w-5 h-5" />
                      </button>
                    </div>
                  </motion.section>
                </AnimatePresence>
              )}

              {/* PHASE 2: OPEN FEEDBACK & OPTIONAL CONTACT + PDPL */}
              {phase === 'open_feedback' && (
                <motion.form
                  onSubmit={handleSubmit}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  {/* Completion Banner Card (inspired by Image 2) */}
                  <div className="p-5 sm:p-6 rounded-3xl bg-[#FAF6ED] dark:bg-[#16231D] border border-[#E5DEC8] dark:border-[#263C32] shadow-sm space-y-3">
                    <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                      <span className="text-[#06684B] dark:text-emerald-300">
                        {lang === 'ar' ? 'اكتمال تقييمكِ' : 'Almost Done!'}
                      </span>
                      <span className="font-mono-nums text-[#C89216] dark:text-amber-400">96%</span>
                    </div>
                    <div className="h-3 rounded-full bg-white dark:bg-[#1D2F27] overflow-hidden border border-[#E5DEC8] dark:border-[#2D473B]">
                      <div className="h-full w-[96%] rounded-full bg-gradient-to-l from-[#047857] via-[#10B981] to-[#E5B83B]" />
                    </div>
                    <p className="text-xs text-[#4F685B] dark:text-[#A9C2B6]">
                      {lang === 'ar'
                        ? 'باقي خطوة واحدة! شاركينا أي كلمة أو اقتراح (جميع الحقول اختيارية).'
                        : 'One tiny step left! Share any words or suggestions below (all optional).'}
                    </p>
                  </div>

                  <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-[#15221C] border border-[#DCE7E0] dark:border-[#253B31] shadow-sm space-y-5">
                    <div className="space-y-4">
                      {openQuestions.map((oq) => {
                        const valMap = {
                          likedMost,
                          needsImprovement,
                          facedIssue,
                          suggestions,
                        };
                        const setMap = {
                          likedMost: setLikedMost,
                          needsImprovement: setNeedsImprovement,
                          facedIssue: setFacedIssue,
                          suggestions: setSuggestions,
                        };
                        return (
                          <div key={oq.id}>
                            <label className="block text-xs font-bold text-[#233E32] dark:text-[#D5E6DE] mb-1.5">
                              {oq.label[lang]}
                            </label>
                            <textarea
                              rows={2}
                              value={valMap[oq.id]}
                              onChange={(e) => setMap[oq.id](e.target.value)}
                              placeholder={oq.placeholder[lang]}
                              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#CEDCD4] dark:border-[#2A4237] bg-[#F8FAF8] dark:bg-[#101B16] text-sm focus:border-[#06684B] focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF6ED] dark:bg-[#182721] border border-[#E5DEC8] dark:border-[#2A4237] space-y-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#14271F] dark:text-[#F0F7F4]">
                        <Heart className="w-4 h-4 text-[#06684B] dark:text-emerald-400" />
                        <span>
                          {lang === 'ar'
                            ? 'بيانات التواصل (اختيارية — فقط إذا رغبتِ بتواصل المديرة معكِ)'
                            : 'Optional Contact Details (only if you would like follow-up)'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div>
                          <label className="block text-xs font-medium text-[#4F685B] dark:text-[#9DB6AA] mb-1.5">
                            {lang === 'ar' ? 'الاسم (اختياري)' : 'Name (Optional)'}
                          </label>
                          <input
                            value={clientName}
                            onChange={(e) => {
                              setClientName(e.target.value);
                              if (formError) setFormError('');
                            }}
                            placeholder={lang === 'ar' ? 'حروف عربية أو إنجليزية فقط' : 'Letters and spaces only'}
                            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#CEDCD4] dark:border-[#2A4237] bg-white dark:bg-[#101B16] text-sm"
                          />
                        </div>

                        <SaudiPhoneInput
                          lang={lang}
                          optional
                          label={lang === 'ar' ? 'رقم الجوال (اختياري)' : 'Mobile Number (Optional)'}
                          value={clientPhone}
                          onChange={(val) => {
                            setClientPhone(val);
                            if (formError) setFormError('');
                          }}
                          showError={Boolean(formError)}
                        />
                      </div>

                      {hasOptionalContact && (
                        <label className="flex items-start gap-2.5 text-xs text-[#14271F] dark:text-[#E2EFE8] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pdplConsent}
                            onChange={(e) => setPdplConsent(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#06684B] shrink-0"
                          />
                          <span>
                            {lang === 'ar'
                              ? 'أوافق على معالجة اسمي ورقم جوالي من قبل إدارة الصالون لمتابعة ملاحظتي فقط وفق نظام حماية البيانات الشخصية (PDPL).'
                              : 'I consent to the salon storing my optional contact details solely to follow up on my feedback under PDPL.'}
                          </span>
                        </label>
                      )}
                    </div>

                    {/* Warm Gold Tactile Submit CTA (inspired by Image 2) */}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-gradient-to-b from-[#E5B83B] to-[#C89216] hover:from-[#ECC24B] hover:to-[#D49C1B] text-[#1D1504] font-bold text-base border-b-4 border-[#8A6105] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <MessageSquareHeart className="w-5 h-5" />
                      <span>
                        {submitting
                          ? lang === 'ar'
                            ? 'جاري إرسال تقييمكِ...'
                            : 'Submitting...'
                          : lang === 'ar'
                          ? 'إرسال التقييم الآن'
                          : 'Submit My Feedback'}
                      </span>
                    </button>
                  </div>
                </motion.form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
