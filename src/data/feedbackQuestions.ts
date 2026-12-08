export type FeedbackCategoryKey =
  | 'cleanliness'
  | 'staff'
  | 'service_quality'
  | 'client_experience'
  | 'overall';

export interface SurveyQuestionItem {
  id: string;
  order: number;
  category: FeedbackCategoryKey;
  scale: '1-5' | '0-10';
  label: {
    ar: string;
    en: string;
  };
}

export interface SurveyOpenQuestionItem {
  id: 'likedMost' | 'needsImprovement' | 'facedIssue' | 'suggestions';
  label: {
    ar: string;
    en: string;
  };
  placeholder: {
    ar: string;
    en: string;
  };
}

export interface FeedbackReactionOption {
  score: 5 | 4 | 3 | 1;
  id: 'amazing' | 'excellent' | 'good' | 'disliked';
  image: string;
  label: {
    ar: string;
    en: string;
  };
  subtitle: {
    ar: string;
    en: string;
  };
  responseFeedback: {
    ar: string;
    en: string;
  };
  accentHex: string;
}

export const FEEDBACK_REACTION_OPTIONS: FeedbackReactionOption[] = [
  {
    score: 5,
    id: 'amazing',
    image: '/assets/aistudio/_____9338e417.jpg',
    label: { ar: 'أروع', en: 'Amazing' },
    subtitle: { ar: 'فاق كل التوقعات', en: 'Loved every detail' },
    responseFeedback: { ar: 'أسعدتينا جداً! شكراً لذوقكِ الراقي', en: 'You made our day! Thank you' },
    accentHex: '#047857',
  },
  {
    score: 4,
    id: 'excellent',
    image: '/assets/aistudio/976296025499368001_f80ca9e6.jpg',
    label: { ar: 'ممتاز', en: 'Excellent' },
    subtitle: { ar: 'تجربة راقية ومريحة', en: 'Refined & delightful' },
    responseFeedback: { ar: 'سعيدين إن التجربة كانت ممتازة لكِ', en: 'So glad you had an excellent time' },
    accentHex: '#059669',
  },
  {
    score: 3,
    id: 'good',
    image: '/assets/aistudio/______3a1bd7e9.jpg',
    label: { ar: 'جيد', en: 'Good' },
    subtitle: { ar: 'تجربة لطيفة ومرضية', en: 'Pleasant & nice' },
    responseFeedback: { ar: 'شكراً لتقييمكِ! نطمح دائماً للأروع', en: 'Thanks! We always aim higher' },
    accentHex: '#CA8A04',
  },
  {
    score: 1,
    id: 'disliked',
    image: '/assets/aistudio/________bdcabb9b.jpg',
    label: { ar: 'ما أعجبني', en: "Didn't Like" },
    subtitle: { ar: 'يحتاج تحسين فوري', en: 'Needs improvement' },
    responseFeedback: { ar: 'نعتذر لكِ بصدق — رأيكِ محل اهتمامنا الفوري', en: 'We are sorry — your note goes straight to management' },
    accentHex: '#DC2626',
  },
];

export function getReactionOptionForScore(score: number): FeedbackReactionOption {
  if (score >= 4.5) return FEEDBACK_REACTION_OPTIONS[0];
  if (score >= 3.6) return FEEDBACK_REACTION_OPTIONS[1];
  if (score >= 2.5) return FEEDBACK_REACTION_OPTIONS[2];
  return FEEDBACK_REACTION_OPTIONS[3];
}

export const QUICK_DISLIKE_REASONS = [
  { id: 'hygiene', ar: 'مستوى النظافة أو التعقيم', en: 'Cleanliness or hygiene' },
  { id: 'staff_care', ar: 'أسلوب التعامل أو الاهتمام', en: 'Staff attentiveness' },
  { id: 'result', ar: 'النتيجة لم تطابق طلبي', en: 'Result did not match expectations' },
  { id: 'wait', ar: 'تأخير أو وقت انتظار طويل', en: 'Wait time or delay' },
  { id: 'price', ar: 'السعر مقابل الخدمة', en: 'Value for price' },
] as const;

export const SURVEY_CATEGORY_TITLES: Record<
  FeedbackCategoryKey,
  { ar: string; en: string; descAr: string; descEn: string }
> = {
  cleanliness: {
    ar: 'أولاً: النظافة والتعقيم',
    en: '1. Cleanliness & Hygiene',
    descAr: 'تقييمكِ لمستوى النظافة والتعقيم في جميع مرافق الصالون',
    descEn: 'Your rating of hygiene, sterilization, and suite cleanliness',
  },
  staff: {
    ar: 'ثانياً: الموظفات والاحترافية',
    en: '2. Specialists & Hospitality',
    descAr: 'انطباعكِ عن الاستقبال، الاهتمام، ومهارة الأخصائية',
    descEn: 'Your experience with welcome, attentiveness, and specialist skill',
  },
  service_quality: {
    ar: 'ثالثاً: جودة الخدمة والنتيجة',
    en: '3. Service Quality & Results',
    descAr: 'مدى مطابقة النتيجة لتوقعاتكِ ومدة الخدمة',
    descEn: 'How well the final result, duration, and value matched expectations',
  },
  client_experience: {
    ar: 'رابعاً: تجربة العميلة المتكاملة',
    en: '4. Overall Guest Experience',
    descAr: 'سهولة الحجز، الانتظار، الأجواء، والقيمة مقابل السعر',
    descEn: 'Booking ease, wait time, ambiance, and value for money',
  },
  overall: {
    ar: 'خامساً: التقييم العام والترشيح',
    en: '5. Overall Rating & Recommendation',
    descAr: 'تقييمكِ الشامل واحتمالية ترشيح الصالون لصديقاتكِ',
    descEn: 'Your overall impression and likelihood to recommend us',
  },
};

export const SURVEY_RATED_QUESTIONS: SurveyQuestionItem[] = [
  // Cleanliness (1-5)
  {
    id: 'q1',
    order: 1,
    category: 'cleanliness',
    scale: '1-5',
    label: { ar: 'نظافة الصالون؟', en: 'Overall cleanliness of the salon?' },
  },
  {
    id: 'q2',
    order: 2,
    category: 'cleanliness',
    scale: '1-5',
    label: { ar: 'نظافة منطقة تقديم الخدمة؟', en: 'Cleanliness of the treatment area?' },
  },
  {
    id: 'q3',
    order: 3,
    category: 'cleanliness',
    scale: '1-5',
    label: { ar: 'نظافة الأدوات والتعقيم؟', en: 'Tool hygiene & sterilization?' },
  },
  {
    id: 'q4',
    order: 4,
    category: 'cleanliness',
    scale: '1-5',
    label: { ar: 'نظافة المرافق؟', en: 'Cleanliness of restrooms & lounge facilities?' },
  },
  {
    id: 'q5',
    order: 5,
    category: 'cleanliness',
    scale: '1-5',
    label: {
      ar: 'هل شعرتِ بالراحة والاطمئنان من ناحية النظافة؟',
      en: 'Did you feel comfortable and reassured regarding hygiene?',
    },
  },

  // Staff (6-11)
  {
    id: 'q6',
    order: 6,
    category: 'staff',
    scale: '1-5',
    label: { ar: 'استقبال الموظفة؟', en: 'Warmth of the specialist welcome?' },
  },
  {
    id: 'q7',
    order: 7,
    category: 'staff',
    scale: '1-5',
    label: { ar: 'احترافية الموظفة وخبرتها؟', en: 'Specialist professionalism & expertise?' },
  },
  {
    id: 'q8',
    order: 8,
    category: 'staff',
    scale: '1-5',
    label: { ar: 'هل استمعت الموظفة لطلبك؟', en: 'Did the specialist listen carefully to your request?' },
  },
  {
    id: 'q9',
    order: 9,
    category: 'staff',
    scale: '1-5',
    label: { ar: 'هل تعاملت معك باحترام واهتمام؟', en: 'Did she treat you with respect and genuine care?' },
  },
  {
    id: 'q10',
    order: 10,
    category: 'staff',
    scale: '1-5',
    label: { ar: 'هل كانت دقيقة في تنفيذ الخدمة؟', en: 'Was she attentive and precise in delivering the service?' },
  },
  {
    id: 'q11',
    order: 11,
    category: 'staff',
    scale: '1-5',
    label: {
      ar: 'هل كانت على دراية بالمنتجات والخدمة؟',
      en: 'Was she knowledgeable about products and techniques?',
    },
  },

  // Service Quality (12-16)
  {
    id: 'q12',
    order: 12,
    category: 'service_quality',
    scale: '1-5',
    label: { ar: 'جودة الخدمة؟', en: 'Quality of the service performed?' },
  },
  {
    id: 'q13',
    order: 13,
    category: 'service_quality',
    scale: '1-5',
    label: { ar: 'هل كانت النتيجة كما توقعت؟', en: 'Did the result match your expectations?' },
  },
  {
    id: 'q14',
    order: 14,
    category: 'service_quality',
    scale: '1-5',
    label: { ar: 'هل كانت مدة الخدمة مناسبة؟', en: 'Was the service duration appropriate?' },
  },
  {
    id: 'q15',
    order: 15,
    category: 'service_quality',
    scale: '1-5',
    label: { ar: 'هل كانت الخدمة تستحق السعر؟', en: 'Did the service feel worth the price?' },
  },
  {
    id: 'q16',
    order: 16,
    category: 'service_quality',
    scale: '1-5',
    label: { ar: 'مستوى رضاك عن النتيجة النهائية؟', en: 'Your satisfaction with the final result?' },
  },

  // Client Experience (17-21)
  {
    id: 'q17',
    order: 17,
    category: 'client_experience',
    scale: '1-5',
    label: { ar: 'سهولة الحجز؟', en: 'Ease of booking your appointment?' },
  },
  {
    id: 'q18',
    order: 18,
    category: 'client_experience',
    scale: '1-5',
    label: { ar: 'وقت الانتظار؟', en: 'Waiting time upon arrival?' },
  },
  {
    id: 'q19',
    order: 19,
    category: 'client_experience',
    scale: '1-5',
    label: { ar: 'تعامل الاستقبال؟', en: 'Reception desk courtesy & responsiveness?' },
  },
  {
    id: 'q20',
    order: 20,
    category: 'client_experience',
    scale: '1-5',
    label: { ar: 'أجواء الصالون؟', en: 'Salon atmosphere & comfort?' },
  },
  {
    id: 'q21',
    order: 21,
    category: 'client_experience',
    scale: '1-5',
    label: { ar: 'القيمة مقابل السعر؟', en: 'Overall value for money?' },
  },

  // Overall & NPS (22-23)
  {
    id: 'q22',
    order: 22,
    category: 'overall',
    scale: '1-5',
    label: { ar: 'ما تقييمك العام من 5؟', en: 'What is your overall rating out of 5?' },
  },
  {
    id: 'q23',
    order: 23,
    category: 'overall',
    scale: '0-10',
    label: {
      ar: 'ما احتمالية ترشيح الصالون لصديقاتك من 0 إلى 10؟',
      en: 'How likely are you to recommend our salon to friends (0–10)?',
    },
  },
];

export const SURVEY_OPEN_QUESTIONS: SurveyOpenQuestionItem[] = [
  {
    id: 'likedMost',
    label: { ar: 'ما أكثر شيء أعجبكِ؟', en: 'What did you like most?' },
    placeholder: {
      ar: 'شاركينا أكثر تفاصيل أعجبتكِ خلال زيارتكِ...',
      en: 'Tell us what stood out most during your visit...',
    },
  },
  {
    id: 'needsImprovement',
    label: { ar: 'ما الذي يحتاج إلى تحسين؟', en: 'What could we improve?' },
    placeholder: {
      ar: 'أي تفاصيل تتمنين أن نطوّرها في زيارتكِ القادمة...',
      en: 'Anything we can refine for your next visit...',
    },
  },
  {
    id: 'facedIssue',
    label: { ar: 'هل واجهتِ مشكلة؟', en: 'Did you face any issue?' },
    placeholder: {
      ar: 'اذكري أي ملاحظة أو مشكلة واجهتكِ لنتابعها فوراً...',
      en: 'Let us know if anything did not go smoothly...',
    },
  },
  {
    id: 'suggestions',
    label: { ar: 'ما اقتراحاتكِ؟', en: 'Any suggestions?' },
    placeholder: {
      ar: 'خدمات جديدة أو مواعيد أو لمسات تودين وجودها...',
      en: 'New services, hours, or touches you would love...',
    },
  },
];

export const COMPLAINT_CATEGORIES = [
  { id: 'none', ar: 'لا توجد شكوى', en: 'None' },
  { id: 'cleanliness', ar: 'النظافة والتعقيم', en: 'Cleanliness & Hygiene' },
  { id: 'staff', ar: 'تعامل الموظفة', en: 'Staff Conduct' },
  { id: 'quality', ar: 'جودة الخدمة', en: 'Service Quality' },
  { id: 'wait_time', ar: 'وقت الانتظار والحجز', en: 'Wait Time & Booking' },
  { id: 'pricing', ar: 'الأسعار والقيمة', en: 'Pricing & Value' },
  { id: 'other', ar: 'أخرى', en: 'Other' },
] as const;
