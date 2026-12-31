import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/authService';
import type { AuthUser } from '../types';
import { Icon } from './Icon';

type AuthMode = 'signin' | 'signup' | 'forgot';

interface LoginSheetModalProps {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, isNewUser: boolean) => void;
  onShowToast: (msg: string) => void;
}

export const LoginSheetModal: React.FC<LoginSheetModalProps> = ({
  open,
  reason,
  onClose,
  onAuthenticated,
  onShowToast,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setResetSentTo(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleClose = () => {
    setErrorMsg(null);
    setResetSentTo(null);
    setPassword('');
    setConfirmPassword('');
    setMode('signin');
    onClose();
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoadingGoogle(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試');
      setLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'forgot') {
      setLoadingEmail(true);
      try {
        const res = await sendPasswordResetEmail(email);
        setResetSentTo(res.email);
        onShowToast(`已將重設密碼連結寄至 ${res.email}`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '寄送重設密碼信失敗，請稍後再試');
      } finally {
        setLoadingEmail(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        setErrorMsg('密碼太短，至少需要 6 碼');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('兩次輸入的密碼不一致');
        return;
      }
      setLoadingEmail(true);
      try {
        const { user, isNewUser } = await signUpWithEmail(email, password, nickname);
        setPassword('');
        setConfirmPassword('');
        setNickname('');
        onAuthenticated(user, isNewUser);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '註冊失敗，請稍後再試');
      } finally {
        setLoadingEmail(false);
      }
      return;
    }

    // mode === 'signin'
    setLoadingEmail(true);
    try {
      const { user, isNewUser } = await signInWithEmail(email, password);
      setPassword('');
      onAuthenticated(user, isNewUser);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '帳號或密碼錯誤');
    } finally {
      setLoadingEmail(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="登入旅保通"
      className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
        {/* Handle bar on mobile */}
        <div className="w-10 h-1 rounded-full bg-outline-variant mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[19px] font-bold text-on-surface">
              {mode === 'signup'
                ? '註冊旅保通帳號'
                : mode === 'forgot'
                ? '重設密碼'
                : '登入旅保通 TravelCare'}
            </h2>
            <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
              {reason || '登入後即可管理個人保單、理賠進度、證據收納夾與同行者邀請。'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="關閉登入視窗"
            className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Google Login Button */}
        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={loadingGoogle || loadingEmail}
              className="w-full py-3 px-4 min-h-[48px] rounded-lg bg-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2.5 font-label text-[14px] font-semibold text-on-surface disabled:opacity-60"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>{loadingGoogle ? '正在導向 Google 登入…' : '使用 Google 登入'}</span>
            </button>

            <div className="flex items-center gap-3 text-[12px] text-on-surface-variant">
              <div className="flex-1 h-px bg-outline-variant" />
              <span>或使用 Email 與密碼</span>
              <div className="flex-1 h-px bg-outline-variant" />
            </div>
          </>
        )}

        {/* Email + Password / Sign Up / Forgot Password */}
        {resetSentTo ? (
          <div className="rounded-lg bg-primary-container/50 border border-primary/25 p-4 flex flex-col gap-3">
            <div className="flex items-start gap-2.5">
              <Icon name="mark_email_read" className="text-[22px] text-primary shrink-0" />
              <div className="flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-on-surface">
                  重設密碼信已寄出
                </span>
                <p className="font-body text-[12px] text-on-surface-variant leading-relaxed">
                  我們已將重設密碼連結寄至 <strong className="text-on-surface">{resetSentTo}</strong>，請前往信箱點擊連結設定新密碼。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
            >
              返回登入
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleEmailSubmit(e)} className="flex flex-col gap-3">
            {mode === 'signup' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-nickname-input"
                  className="font-label text-[12px] font-medium text-on-surface-variant"
                >
                  顯示暱稱
                </label>
                <input
                  id="login-nickname-input"
                  type="text"
                  required
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="例如：小安"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-email-input"
                className="font-label text-[12px] font-medium text-on-surface-variant"
              >
                Email
              </label>
              <input
                id="login-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            {mode !== 'forgot' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password-input"
                    className="font-label text-[12px] font-medium text-on-surface-variant"
                  >
                    密碼{mode === 'signup' ? '（至少 6 碼）' : ''}
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="font-label text-[12px] text-primary hover:underline"
                    >
                      忘記密碼？
                    </button>
                  )}
                </div>
                <input
                  id="login-password-input"
                  type="password"
                  required
                  minLength={mode === 'signup' ? 6 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="請輸入密碼"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}

            {mode === 'signup' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-confirm-password-input"
                  className="font-label text-[12px] font-medium text-on-surface-variant"
                >
                  確認密碼
                </label>
                <input
                  id="login-confirm-password-input"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="請再次輸入密碼"
                  autoComplete="new-password"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loadingGoogle || loadingEmail}
              className="w-full py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-60 mt-1"
            >
              <span>
                {loadingEmail
                  ? '處理中…'
                  : mode === 'signup'
                  ? '註冊並登入'
                  : mode === 'forgot'
                  ? '寄送重設密碼信'
                  : '登入'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[12px] text-on-surface-variant pt-1">
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="text-primary font-medium hover:underline"
                >
                  還沒有帳號？立即註冊
                </button>
              )}
              {mode === 'signup' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="text-primary font-medium hover:underline"
                >
                  已有帳號？返回登入
                </button>
              )}
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="text-primary font-medium hover:underline"
                >
                  想起密碼了？返回登入
                </button>
              )}
            </div>
          </form>
        )}

        {errorMsg && (
          <p className="text-[12px] text-emergency font-medium flex items-center gap-1">
            <Icon name="error" className="text-[16px]" />
            <span>{errorMsg}</span>
          </p>
        )}

        <p className="font-body text-[11px] text-on-surface-variant text-center leading-relaxed">
          不需登入也可直接使用比價、推薦、AI 問答、多語溝通卡與通用 SOS 救援資訊。
        </p>
        <p className="font-body text-[11px] text-on-surface-variant text-center">
          登入即表示你同意本 App 的
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/privacy');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            className="text-primary underline hover:opacity-80 ml-0.5"
          >
            隱私權政策
          </a>
        </p>
      </div>
    </div>
  );
};
