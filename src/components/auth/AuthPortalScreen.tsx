import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, KeyRound, Lock, MessageSquareHeart, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { Language, ThemeMode } from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { api, setMemoryToken, type AuthUser, type BootstrapStatus } from '../../services/api';

interface AuthPortalScreenProps {
  lang: Language;
  theme: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSwitchToPortal: () => void;
  onSwitchToFeedback: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthTab = 'login' | 'reset';

export const AuthPortalScreen: React.FC<AuthPortalScreenProps> = ({
  lang,
  theme,
  onToggleLanguage,
  onToggleTheme,
  onSwitchToPortal,
  onSwitchToFeedback,
  onAuthenticated,
}) => {
  const t = UI_COPY[lang];
  const [status, setStatus] = useState<BootstrapStatus | null>(null);
  const [tab, setTab] = useState<AuthTab>('login');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Claim / Login fields
  const [email, setEmail] = useState('layla@maisonlayla.demo');
  const [password, setPassword] = useState('');
  const [mfaNeeded, setMfaNeeded] = useState(false);
  const [mfaCode, setMfaCode] = useState('');

  // Reset password fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetNewPass, setResetNewPass] = useState('');

  useEffect(() => {
    api
      .getBootstrapStatus()
      .then((res) => {
        setStatus(res);
        if (res.ownerEmailHint) {
          setEmail(res.ownerEmailHint);
          setResetEmail(res.ownerEmailHint);
        }
      })
      .catch(() => setStatus(null));
  }, []);

  const handleClaimOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.claimOwner(password);
      setMemoryToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await api.login(email, password, mfaNeeded ? mfaCode : undefined);
      if (res.mfaRequired) {
        setMfaNeeded(true);
        setInfoMsg(
          res.stagingOtpPreview
            ? `${lang === 'ar' ? 'رمز التحقق التجريبي:' : 'Staging 2FA Code:'} ${res.stagingOtpPreview}`
            : lang === 'ar'
            ? 'أدخلي رمز التحقق الثنائي.'
            : 'Enter your 2FA verification code.'
        );
      } else if (res.token && res.user) {
        setMemoryToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(resetEmail);
      setResetSent(true);
      setInfoMsg(
        res.stagingResetCode
          ? `${lang === 'ar' ? 'رمز الاستعادة التجريبي:' : 'Staging Reset Code:'} ${res.stagingResetCode}`
          : res.message
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.resetPassword(resetEmail, resetCode, resetNewPass);
      setInfoMsg(
        lang === 'ar'
          ? 'تم تحديث كلمة المرور بنجاح. يمكنكِ تسجيل الدخول الآن.'
          : 'Password updated. You may sign in now.'
      );
      setResetSent(false);
      setTab('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="px-4 sm:px-6 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="font-editorial text-2xl font-semibold text-[var(--text-primary)]">
          {t.platformName}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium min-h-[40px]"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.languageToggle}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.darkMode : t.lightMode}
            className="p-2 rounded-lg border border-[var(--border-hairline)] min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onSwitchToFeedback}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium min-h-[40px]"
          >
            <MessageSquareHeart className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
            <span className="hidden sm:inline">{t.switchToFeedback}</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToPortal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-rose)] text-white text-xs font-medium min-h-[40px]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.switchToPortal}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 space-y-6 shadow-sm">
          {/* Single Salon Identity Header */}
          <div className="pb-4 border-b border-[var(--border-hairline)] space-y-1">
            <div className="text-xs text-[var(--text-muted)]">
              {lang === 'ar' ? 'نظام إدارة الصالون المعتمد' : 'Salon Management Portal'}
            </div>
            <div className="text-lg font-semibold text-[var(--text-primary)] truncate">
              {status ? status.salonName[lang] : t.platformName}
            </div>
          </div>

          {status && !status.ownerClaimed && tab === 'login' ? (
            <form onSubmit={handleClaimOwner} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[var(--bg-champagne)] text-xs text-[var(--text-primary)] space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-rose)]" />
                  <span>
                    {lang === 'ar' ? 'إعداد كلمة مرور المالكة لأول مرة' : 'First-Run Owner Account Setup'}
                  </span>
                </div>
                <p className="text-[var(--text-secondary)]">
                  {lang === 'ar'
                    ? `تعيين كلمة مرور خاصة لحساب ${status.ownerEmailHint} لتأمين لوحة الصالون.`
                    : `Choose a password for ${status.ownerEmailHint} to claim and secure your salon dashboard.`}
                </p>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {lang === 'ar' ? 'كلمة المرور الجديدة (٨ أحرف على الأقل)' : 'New Owner Password (min 8 chars)'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[44px]"
                />
              </div>

              {error && <p className="text-xs text-[var(--status-danger-text)]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold min-h-[44px]"
              >
                {loading
                  ? '...'
                  : lang === 'ar'
                  ? 'تأمين الحساب والدخول للوحة الصالون'
                  : 'Claim Account & Enter Dashboard'}
              </button>
            </form>
          ) : (
            <>
              <div className="flex items-center p-1 rounded-lg bg-[var(--bg-champagne)] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-md font-medium min-h-[38px] ${
                    tab === 'login' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('reset');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-md font-medium min-h-[38px] ${
                    tab === 'reset' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lang === 'ar' ? 'استعادة كلمة المرور' : 'Reset Password'}
                </button>
              </div>

              {infoMsg && (
                <div className="p-3 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info-text)] text-xs">
                  {infoMsg}
                </div>
              )}
              {error && (
                <div className="p-3 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">
                  {error}
                </div>
              )}

              {tab === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[44px]"
                    />
                  </div>
                  {mfaNeeded && (
                    <div>
                      <label className="block text-xs text-[var(--text-secondary)] mb-1">
                        {lang === 'ar' ? 'رمز التحقق بخطوتين (6 أرقام)' : '6-Digit 2FA Code'}
                      </label>
                      <input
                        required
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[44px]"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'دخول آمن' : 'Secure Sign In'}</span>
                  </button>
                </form>
              )}

              {tab === 'reset' && (
                <form onSubmit={resetSent ? handleResetSubmit : handleForgot} className="space-y-4">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      {lang === 'ar' ? 'البريد الإلكتروني' : 'Account Email'}
                    </label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[44px]"
                    />
                  </div>
                  {resetSent && (
                    <>
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1">
                          {lang === 'ar' ? 'رمز الاستعادة' : 'Reset Code'}
                        </label>
                        <input
                          required
                          value={resetCode}
                          onChange={(e) => setResetCode(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono-nums min-h-[44px]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1">
                          {lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={resetNewPass}
                          onChange={(e) => setResetNewPass(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm min-h-[44px]"
                        />
                      </div>
                    </>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {resetSent
                        ? lang === 'ar'
                          ? 'تحديث كلمة المرور'
                          : 'Update Password'
                        : lang === 'ar'
                        ? 'إرسال رمز الاستعادة'
                        : 'Request Reset Code'}
                    </span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
