import type { Language } from '../types/salon';

export interface BilingualValidationError {
  ar: string;
  en: string;
}

export type ValidationResult<T = string> =
  | { valid: true; value: T }
  | { valid: false; error: BilingualValidationError };

const ARABIC_OR_ENGLISH_LETTER_NAME_REGEX =
  /^[\u0621-\u064A\u0671-\u06D3A-Za-z]+(?:\s+[\u0621-\u064A\u0671-\u06D3A-Za-z]+)*$/;

const HAS_DIGITS_REGEX = /[0-9\u0660-\u0669\u06F0-\u06F9]/;

export function normalizeSpaces(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function validatePersonName(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return {
      valid: false,
      error: {
        ar: 'يرجى إدخال الاسم الكامل.',
        en: 'Please enter a valid full name.',
      },
    };
  }

  const cleaned = normalizeSpaces(raw);
  if (!cleaned) {
    return {
      valid: false,
      error: {
        ar: 'حقل الاسم مطلوب ولا يمكن تركه فارغاً.',
        en: 'Name is required and cannot be empty.',
      },
    };
  }

  if (cleaned.length < 2 || cleaned.length > 100) {
    return {
      valid: false,
      error: {
        ar: 'يجب أن يتراوح طول الاسم بين حرفين و١٠٠ حرف.',
        en: 'Name must be between 2 and 100 characters.',
      },
    };
  }

  if (HAS_DIGITS_REGEX.test(cleaned)) {
    return {
      valid: false,
      error: {
        ar: 'ممنوع إدخال الأرقام داخل حقل الاسم.',
        en: 'Numbers are not allowed in the name field.',
      },
    };
  }

  if (!ARABIC_OR_ENGLISH_LETTER_NAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      error: {
        ar: 'يقبل حقل الاسم الحروف العربية والإنجليزية والمسافات فقط بدون رموز.',
        en: 'Name may contain only Arabic or English letters and spaces without symbols.',
      },
    };
  }

  return { valid: true, value: cleaned };
}

/**
 * Normalizes a local Saudi 9-digit input (5XXXXXXXX) typed beside the fixed +966 prefix.
 * Converts Arabic-Indic digits if entered and strips non-digits.
 */
export function sanitizeSaudiLocalDigits(raw: string): string {
  const converted = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return converted.replace(/\D/g, '').slice(0, 9);
}

/**
 * Normalizes legacy/seeded Saudi numbers into canonical +9665XXXXXXXX format when possible.
 */
export function toCanonicalSaudiPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();

  // Reject immediately if it contains letters or duplicate +966
  if (/[A-Za-z\u0600-\u06FF]/.test(trimmed)) return trimmed;
  if ((trimmed.match(/\+?966/g) || []).length > 1) return trimmed;

  const compact = trimmed.replace(/[\s()-]/g, '');
  if (/^\+9665\d{8}$/.test(compact)) return compact;
  if (/^9665\d{8}$/.test(compact)) return `+${compact}`;
  if (/^05\d{8}$/.test(compact)) return `+966${compact.slice(1)}`;
  if (/^5\d{8}$/.test(compact)) return `+966${compact}`;
  return compact;
}

/**
 * Strict validation for Saudi mobile numbers:
 * - Fixed country code +966
 * - First local digit must be 5
 * - Exactly 9 digits after +966 -> ^\+9665\d{8}$
 * - Rejects letters, duplicate +966, invalid prefix, wrong length.
 */
export function validateSaudiMobile(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {
      valid: false,
      error: {
        ar: 'يرجى إدخال رقم الجوال السعودي بصيغة ‎+9665XXXXXXXX.',
        en: 'Please enter a Saudi mobile number in the format +9665XXXXXXXX.',
      },
    };
  }

  const trimmed = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();

  if (/[A-Za-z\u0600-\u06FF]/.test(trimmed)) {
    return {
      valid: false,
      error: {
        ar: 'رقم الجوال يجب أن يحتوي على أرقام إنجليزية فقط بعد ‎+966.',
        en: 'Mobile number must contain digits only after +966.',
      },
    };
  }

  if ((trimmed.match(/\+966/g) || []).length > 1 || trimmed.includes('+966966')) {
    return {
      valid: false,
      error: {
        ar: 'تكرار رمز الدولة ‎+966 غير مسموح.',
        en: 'Duplicate +966 country code is not allowed.',
      },
    };
  }

  const compact = trimmed.replace(/\s+/g, '');
  if (!compact.startsWith('+966')) {
    return {
      valid: false,
      error: {
        ar: 'يجب أن يبدأ رقم الجوال برمز السعودية الثابت ‎+966.',
        en: 'Mobile number must start with the fixed Saudi code +966.',
      },
    };
  }

  const localPart = compact.slice(4);
  if (!/^\d+$/.test(localPart)) {
    return {
      valid: false,
      error: {
        ar: 'يُسمح فقط بالأرقام بعد رمز الدولة ‎+966.',
        en: 'Only digits are allowed after +966.',
      },
    };
  }

  if (!localPart.startsWith('5')) {
    return {
      valid: false,
      error: {
        ar: 'يجب أن يبدأ رقم الجوال السعودي بالرقم 5 بعد ‎+966.',
        en: 'Saudi mobile number must start with 5 after +966.',
      },
    };
  }

  if (localPart.length !== 9) {
    return {
      valid: false,
      error: {
        ar: 'يجب أن يتكون رقم الجوال بعد ‎+966 من ٩ أرقام بالضبط (5XXXXXXXX).',
        en: 'Mobile number after +966 must be exactly 9 digits (5XXXXXXXX).',
      },
    };
  }

  return { valid: true, value: `+966${localPart}` };
}

export function getValidationMessage(err: BilingualValidationError, lang: Language): string {
  return err[lang];
}

export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
