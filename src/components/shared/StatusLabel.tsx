import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileEdit,
  Send,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import type { BookingStatus, Language } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';

interface StatusLabelProps {
  status: BookingStatus;
  lang: Language;
}

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, lang }) => {
  const label = UI_COPY[lang].statuses[status];

  const config: Record<
    BookingStatus,
    { icon: React.ReactNode; colorVar: string; bgVar: string }
  > = {
    draft: {
      icon: <FileEdit className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--text-secondary)',
      bgVar: 'var(--bg-champagne)',
    },
    request_sent: {
      icon: <Send className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--status-info-text)',
      bgVar: 'var(--status-info-bg)',
    },
    awaiting_confirmation: {
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--status-warning-text)',
      bgVar: 'var(--status-warning-bg)',
    },
    confirmed: {
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--status-success-text)',
      bgVar: 'var(--status-success-bg)',
    },
    completed: {
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--accent-mauve)',
      bgVar: 'var(--accent-rose-soft)',
    },
    cancelled: {
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--status-danger-text)',
      bgVar: 'var(--status-danger-bg)',
    },
    no_show: {
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
      colorVar: 'var(--status-danger-text)',
      bgVar: 'var(--status-danger-bg)',
    },
  };

  const current = config[status];

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0"
      style={{ color: current.colorVar, backgroundColor: current.bgVar }}
    >
      {current.icon}
      <span>{label}</span>
    </span>
  );
};
