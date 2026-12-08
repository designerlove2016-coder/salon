import React from 'react';
import type { Language } from '../../types/salon';
import {
  getValidationMessage,
  sanitizeSaudiLocalDigits,
  validateSaudiMobile,
} from '../../utils/validation';

interface SaudiPhoneInputProps {
  value: string;
  onChange: (canonicalValue: string) => void;
  lang: Language;
  id?: string;
  label?: string;
  required?: boolean;
  optional?: boolean;
  showError?: boolean;
  errorText?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

/**
 * Controlled Saudi Mobile input with locked +966 prefix badge.
 * Always stores canonical `+9665XXXXXXXX` (or `+966` + partial digits while typing).
 */
export const SaudiPhoneInput: React.FC<SaudiPhoneInputProps> = ({
  value,
  onChange,
  lang,
  id,
  label,
  required = false,
  optional = false,
  showError = false,
  errorText,
  disabled = false,
  className = '',
  placeholder = '5XXXXXXXX',
}) => {
  const localDigits = React.useMemo(() => {
    const trimmed = (value || '').trim();
    if (trimmed.startsWith('+966')) {
      return sanitizeSaudiLocalDigits(trimmed.slice(4));
    }
    if (trimmed.startsWith('966') && trimmed.length >= 4) {
      return sanitizeSaudiLocalDigits(trimmed.slice(3));
    }
    if (trimmed.startsWith('05')) {
      return sanitizeSaudiLocalDigits(trimmed.slice(1));
    }
    return sanitizeSaudiLocalDigits(trimmed);
  }, [value]);

  const handleLocalChange = (raw: string) => {
    // Strip accidental +966 / 966 paste
    let cleaned = raw.trim();
    if (cleaned.startsWith('+966')) cleaned = cleaned.slice(4);
    else if (cleaned.startsWith('966') && cleaned.length > 9) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith('05')) cleaned = cleaned.slice(1);

    const digits = sanitizeSaudiLocalDigits(cleaned);
    onChange(digits ? `+966${digits}` : '');
  };

  const validation = React.useMemo(() => {
    if (optional && !localDigits) return null;
    if (!showError && !localDigits) return null;
    return validateSaudiMobile(localDigits ? `+966${localDigits}` : '');
  }, [localDigits, optional, showError]);

  const resolvedError =
    errorText || (validation && !validation.valid ? getValidationMessage(validation.error, lang) : '');

  const hasError = Boolean(resolvedError);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
          {required && <span className="text-[var(--status-danger-text)] mx-1">*</span>}
        </label>
      )}
      <div
        dir="ltr"
        className={`flex items-stretch rounded-lg border overflow-hidden transition-colors bg-[var(--bg-canvas)] ${
          hasError
            ? 'border-[var(--status-danger-text)] focus-within:ring-1 focus-within:ring-[var(--status-danger-text)]'
            : 'border-[var(--border-strong)] focus-within:border-[var(--accent-plum)]'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <span
          aria-hidden="true"
          className="inline-flex items-center px-3 bg-[var(--bg-champagne)] border-r border-[var(--border-strong)] font-mono text-xs font-semibold text-[var(--text-primary)] select-none shrink-0"
        >
          +966
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={9}
          disabled={disabled}
          value={localDigits}
          onChange={(e) => handleLocalChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={hasError}
          className="w-full min-h-[44px] px-3 py-2 bg-transparent text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </div>
      {hasError ? (
        <p role="alert" className="text-[11px] text-[var(--status-danger-text)]">
          {resolvedError}
        </p>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)]">
          {lang === 'ar'
            ? 'أدخلي ٩ أرقام تبدأ بالرقم 5 (مثال: 551234567)'
            : 'Enter 9 digits starting with 5 (e.g. 551234567)'}
        </p>
      )}
    </div>
  );
};
