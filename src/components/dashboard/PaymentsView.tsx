import React, { useState } from 'react';
import { Plus, Info, X } from 'lucide-react';
import type { Language, PaymentTransaction } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { InteractiveBarChart } from '../shared/InteractiveCharts';
import { getValidationMessage, validatePersonName } from '../../utils/validation';

interface PaymentsViewProps {
  lang: Language;
  transactions: PaymentTransaction[];
  canCreate: boolean;
  onAddTransaction: (tx: PaymentTransaction) => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  lang,
  transactions,
  canCreate,
  onAddTransaction,
}) => {
  const t = UI_COPY[lang];
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentTransaction['method']>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [clientName, setClientName] = useState('');
  const [gross, setGross] = useState(420);
  const [discount, setDiscount] = useState(0);
  const [status, setStatus] = useState<'paid' | 'partial' | 'unpaid' | 'refunded'>('paid');
  const [receivedInput, setReceivedInput] = useState(420);
  const [method, setMethod] = useState<PaymentTransaction['method']>('card_pos');
  const [formError, setFormError] = useState('');

  const grossSales = transactions.reduce((s, x) => s + x.grossAmount, 0);
  const received = transactions.reduce((s, x) => s + x.receivedAmount, 0);
  const due = transactions.reduce((s, x) => s + x.dueAmount, 0);
  const refunds = transactions.reduce((s, x) => s + x.refundAmount, 0);
  const discounts = transactions.reduce((s, x) => s + x.discountAmount, 0);

  const visible = transactions.filter((tx) => (methodFilter === 'all' ? true : tx.method === methodFilter));

  const sumMethod = (m: PaymentTransaction['method']) =>
    transactions.filter((tx) => tx.method === m).reduce((s, x) => s + x.receivedAmount, 0);

  const methodChartData = [
    { label: { ar: t.payments.card_pos, en: t.payments.card_pos }, value: sumMethod('card_pos') },
    { label: { ar: t.payments.bank_transfer, en: t.payments.bank_transfer }, value: sumMethod('bank_transfer') },
    { label: { ar: t.payments.cash, en: t.payments.cash }, value: sumMethod('cash') },
  ];

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const nc = validatePersonName(clientName);
    if (!nc.valid) {
      setFormError(getValidationMessage(nc.error, lang));
      return;
    }
    const net = Math.max(0, gross - discount);
    const actualReceived =
      status === 'paid' ? net : status === 'partial' ? Math.min(net, Math.max(0, receivedInput)) : 0;
    const actualDue = status === 'refunded' ? 0 : Math.max(0, net - actualReceived);
    const actualRefund = status === 'refunded' ? net : 0;

    onAddTransaction({
      id: `tx-${Date.now()}`,
      referenceCode: `REQ-2026-${Math.floor(4900 + Math.random() * 900)}`,
      clientName: { ar: nc.value, en: nc.value },
      date: new Date().toISOString().slice(0, 10),
      grossAmount: gross,
      discountAmount: discount,
      refundAmount: actualRefund,
      receivedAmount: actualReceived,
      dueAmount: actualDue,
      method,
      status,
      note: {
        ar:
          status === 'partial'
            ? 'دفعة جزئية مسجلة بالاستقبال'
            : status === 'unpaid'
            ? 'فاتورة غير مدفوعة'
            : status === 'refunded'
            ? 'استرداد مسجل بالصالون'
            : 'عملية مسجلة من لوحة الصالون',
        en:
          status === 'partial'
            ? 'Partial payment recorded at desk'
            : status === 'unpaid'
            ? 'Unpaid invoice recorded'
            : status === 'refunded'
            ? 'Refund recorded at salon'
            : 'Recorded at salon reception',
      },
    });
    setClientName('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.payments.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.payments.subtitle}</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.payments.recordPayment}</span>
          </button>
        )}
      </div>

      {/* Phase 1 explicit boundary notice */}
      <div className="p-4 rounded-xl bg-[var(--bg-champagne)] border border-[var(--border-hairline)] flex items-start gap-3 text-xs text-[var(--text-primary)]">
        <Info className="w-4 h-4 text-[var(--accent-rose)] shrink-0 mt-0.5" />
        <span>{t.payments.noOnlinePaymentNotice}</span>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: t.payments.totalSales, val: grossSales },
          { label: t.payments.receivedAmount, val: received },
          { label: t.payments.dueAmount, val: due },
          { label: t.payments.refundedAmount, val: refunds },
          { label: t.payments.discountsTotal, val: discounts },
        ].map((item, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="text-xs text-[var(--text-secondary)]">{item.label}</div>
            <div className="mt-2 text-xl font-semibold font-mono-nums text-[var(--text-primary)]">
              {item.val.toLocaleString('en-US')} <span className="text-xs font-normal text-[var(--text-muted)]">{t.sar}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Methods Breakdown + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-2">{t.payments.paymentMethods}</h2>
          <InteractiveBarChart data={methodChartData} lang={lang} valueSuffix={t.sar} />
        </div>

        <div className="lg:col-span-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {lang === 'ar' ? 'سجل العمليات المالية' : 'Transaction Ledger'}
            </h2>
            <div className="flex items-center gap-1.5">
              {(['all', 'card_pos', 'bank_transfer', 'cash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    methodFilter === m
                      ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {m === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : t.payments[m]}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                  <th className="text-start py-3 px-4 font-semibold">{lang === 'ar' ? 'المرجع / العميلة' : 'Ref / Client'}</th>
                  <th className="text-start py-3 px-4 font-semibold">{lang === 'ar' ? 'الطريقة' : 'Method'}</th>
                  <th className="text-end py-3 px-4 font-semibold">{lang === 'ar' ? 'المستلم' : 'Received'}</th>
                  <th className="text-end py-3 px-4 font-semibold">{lang === 'ar' ? 'المستحق' : 'Due'}</th>
                  <th className="text-start py-3 px-4 font-semibold">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {visible.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[var(--text-primary)]">{tx.clientName[lang]}</div>
                      <div className="text-xs font-mono-nums text-[var(--text-muted)]">
                        {tx.referenceCode} · {tx.date}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">{t.payments[tx.method]}</td>
                    <td className="py-3 px-4 text-end font-mono-nums font-medium text-[var(--text-primary)]">
                      {tx.receivedAmount} {t.sar}
                    </td>
                    <td className="py-3 px-4 text-end font-mono-nums text-[var(--text-secondary)]">
                      {tx.dueAmount} {t.sar}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className="font-medium"
                        style={{
                          color:
                            tx.status === 'paid'
                              ? 'var(--status-success-text)'
                              : tx.status === 'refunded'
                              ? 'var(--status-danger-text)'
                              : 'var(--status-warning-text)',
                        }}
                      >
                        {tx.note[lang]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleRecord}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.payments.recordPayment}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">
                {formError}
              </div>
            )}
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">{t.calendar.clientName}</label>
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'المبلغ الإجمالي' : 'Gross Amount'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={gross}
                  onChange={(e) => setGross(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'الخصم' : 'Discount'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">{lang === 'ar' ? 'الحالة' : 'Status'}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'paid' | 'partial' | 'unpaid' | 'refunded')}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="paid">{lang === 'ar' ? 'مدفوع بالكامل' : 'Paid'}</option>
                  <option value="partial">{lang === 'ar' ? 'مدفوع جزئياً' : 'Partial'}</option>
                  <option value="unpaid">{lang === 'ar' ? 'غير مدفوع' : 'Unpaid'}</option>
                  <option value="refunded">{lang === 'ar' ? 'مسترد' : 'Refunded'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">{lang === 'ar' ? 'طريقة السداد' : 'Method'}</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentTransaction['method'])}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="card_pos">{t.payments.card_pos}</option>
                  <option value="cash">{t.payments.cash}</option>
                  <option value="bank_transfer">{t.payments.bank_transfer}</option>
                </select>
              </div>
            </div>
            {status === 'partial' && (
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'المبلغ المستلم فعلياً' : 'Received Amount'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, gross - discount)}
                  value={receivedInput}
                  onChange={(e) => setReceivedInput(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums"
                />
              </div>
            )}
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
