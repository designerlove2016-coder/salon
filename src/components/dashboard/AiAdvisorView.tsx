import React, { useState } from 'react';
import { Send, ArrowUpRight, MessageSquare, Loader2 } from 'lucide-react';
import type { AnalyticsUnitId, Language } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { api } from '../../services/api';

interface AiAdvisorViewProps {
  lang: Language;
  onOpenAnalyticsModule: (unitId: AnalyticsUnitId) => void;
}

interface AdvisorMessage {
  id: string;
  sender: 'user' | 'advisor';
  text: string;
  isError?: boolean;
  evidence?: { label: string; value: string }[];
  relatedModuleId?: AnalyticsUnitId;
  relatedModuleTitle?: string;
}

const PRESET_PROMPTS = [
  {
    id: 'q1',
    ar: 'لماذا انخفضت الحجوزات في بداية الأسبوع؟',
    en: 'Why did bookings dip early in the week?',
    unitId: 'capacity_scheduling' as AnalyticsUnitId,
  },
  {
    id: 'q2',
    ar: 'ما الخدمات الأعلى ربحية وإيراداً للدقيقة؟',
    en: 'Which services deliver the highest yield and margin?',
    unitId: 'service_intelligence' as AnalyticsUnitId,
  },
  {
    id: 'q3',
    ar: 'من العميلات اللاتي يحتجن إلى استعادة؟',
    en: 'Which clients need win-back outreach?',
    unitId: 'customer_intelligence' as AnalyticsUnitId,
  },
  {
    id: 'q4',
    ar: 'ما أوقات الفراغ المتاحة في الجدول؟',
    en: 'Where are the open capacity windows?',
    unitId: 'capacity_scheduling' as AnalyticsUnitId,
  },
  {
    id: 'q5',
    ar: 'ما أداء كل موظفة والإيراد لكل ساعة؟',
    en: 'How is each specialist performing per hour?',
    unitId: 'staff_performance' as AnalyticsUnitId,
  },
];

function inferRelatedModule(query: string, lang: Language): { id: AnalyticsUnitId; title: string } {
  const q = query.toLowerCase();
  if (q.includes('ربح') || q.includes('خدم') || q.includes('service') || q.includes('margin')) {
    return {
      id: 'service_intelligence',
      title: lang === 'ar' ? 'تقرير ذكاء الخدمات والهوامش' : 'Service Intelligence Report',
    };
  }
  if (q.includes('عميل') || q.includes('استعاد') || q.includes('client') || q.includes('win-back')) {
    return {
      id: 'customer_intelligence',
      title: lang === 'ar' ? 'تقرير ذكاء العميلات (RFM)' : 'Customer Intelligence (RFM)',
    };
  }
  if (q.includes('موظف') || q.includes('أخصائي') || q.includes('staff') || q.includes('specialist')) {
    return {
      id: 'staff_performance',
      title: lang === 'ar' ? 'تقرير أداء الأخصائيات' : 'Staff Performance Report',
    };
  }
  return {
    id: 'capacity_scheduling',
    title: lang === 'ar' ? 'تقرير الطاقة التشغيلية وساعات الذروة' : 'Capacity & Scheduling Report',
  };
}

export const AiAdvisorView: React.FC<AiAdvisorViewProps> = ({ lang, onOpenAnalyticsModule }) => {
  const t = UI_COPY[lang];
  const [input, setInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState<AdvisorMessage[]>([
    {
      id: 'init-1',
      sender: 'advisor',
      text:
        lang === 'ar'
          ? 'مرحباً بكِ في مستشار الأعمال الذكي المرتبط بقاعدة بيانات صالونكِ. اختاري سؤالاً أو اكتبي استفساركِ ليتم تحليله عبر Gemini استناداً إلى أرقام صالونكِ الفعلية فقط.'
          : 'Welcome to your live Salon AI Business Advisor. Ask any operational question to receive analysis grounded strictly in your tenant database.',
      relatedModuleId: 'ai_advisor_unit',
      relatedModuleTitle: lang === 'ar' ? 'ملخص الأولويات الاستراتيجية' : 'Strategic Priorities Summary',
    },
  ]);

  const askQuestion = async (text: string) => {
    const clean = text.trim();
    if (!clean || isAsking) return;

    const userMsgId = `u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: userMsgId, sender: 'user', text: clean }]);
    setInput('');
    setIsAsking(true);

    const related = inferRelatedModule(clean, lang);
    try {
      const res = await api.askAiAdvisor(clean, lang);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'advisor',
          text: res.answer,
          evidence: res.evidence,
          relatedModuleId: related.id,
          relatedModuleTitle: related.title,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'advisor',
          isError: true,
          text: err instanceof Error ? err.message : 'Unable to analyze right now.',
          relatedModuleId: related.id,
          relatedModuleTitle: related.title,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.aiAdvisor.title}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t.aiAdvisor.subtitle}</p>
      </div>

      {/* Suggested Prompts */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">{t.aiAdvisor.suggestedQuestions}</span>
        <div className="flex flex-wrap gap-2">
          {PRESET_PROMPTS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isAsking}
              onClick={() => void askQuestion(p[lang])}
              className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--accent-rose)] text-xs text-[var(--text-primary)] transition-colors text-start disabled:opacity-50"
            >
              {p[lang]}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Surface */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col min-h-[440px] max-h-[620px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl p-4 space-y-3 ${
                  msg.sender === 'user'
                    ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                    : msg.isError
                    ? 'bg-[var(--status-danger-bg)] border border-[var(--border-hairline)] text-[var(--status-danger-text)]'
                    : 'bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {msg.sender === 'advisor' && (
                    <MessageSquare className="w-4 h-4 text-[var(--accent-rose)] shrink-0 mt-1" />
                  )}
                  <p className="text-sm leading-relaxed">{msg.text}</p>
                </div>

                {msg.evidence && msg.evidence.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
                      {t.aiAdvisor.evidenceLabel}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {msg.evidence.map((ev, i) => (
                        <div
                          key={i}
                          className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                        >
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{ev.label}</div>
                          <div className="text-xs font-mono-nums font-semibold text-[var(--text-primary)]">
                            {ev.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {msg.relatedModuleId && (
                  <button
                    type="button"
                    onClick={() => onOpenAnalyticsModule(msg.relatedModuleId!)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-rose)] hover:underline"
                  >
                    <span>{t.aiAdvisor.openRelatedReport}: {msg.relatedModuleTitle}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {isAsking && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-rose)]" />
                <span>{lang === 'ar' ? 'جاري استقراء مؤشرات الصالون...' : 'Analyzing live salon metrics...'}</span>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="p-4 border-t border-[var(--border-hairline)] flex items-center gap-3 bg-[var(--bg-subtle)]"
        >
          <input
            value={input}
            disabled={isAsking}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.aiAdvisor.inputPlaceholder}
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] min-h-[44px]"
          />
          <button
            type="submit"
            disabled={isAsking}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium min-h-[44px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{t.aiAdvisor.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
