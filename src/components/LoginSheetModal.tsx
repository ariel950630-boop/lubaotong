import React, { useState } from 'react';
import {
  completeEmailLinkSignIn,
  sendEmailLoginLink,
  signInWithGoogle,
} from '../services/authService';
import type { AuthUser } from '../types';
import { Icon } from './Icon';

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
  const [email, setEmail] = useState('');
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setErrorMsg(null);
    setSentEmail(null);
    onClose();
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoadingGoogle(true);
    try {
      const { user, isNewUser } = await signInWithGoogle();
      setSentEmail(null);
      onAuthenticated(user, isNewUser);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試');
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoadingEmail(true);
    try {
      const result = await sendEmailLoginLink(email);
      setSentEmail(result.email);
      onShowToast(`已將登入連結寄至 ${result.email}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法寄送登入連結，請檢查 Email');
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleConfirmEmailLink = async () => {
    if (!sentEmail) return;
    setErrorMsg(null);
    setLoadingEmail(true);
    try {
      const { user, isNewUser } = await completeEmailLinkSignIn(sentEmail);
      setSentEmail(null);
      setEmail('');
      onAuthenticated(user, isNewUser);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '登入失敗，請稍後再試');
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
      <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
        {/* Handle bar on mobile */}
        <div className="w-10 h-1 rounded-full bg-outline-variant mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[19px] font-bold text-on-surface">
              登入旅保通 TravelCare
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
        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          disabled={loadingGoogle || loadingEmail}
          className="w-full py-3 px-4 min-h-[48px] rounded-lg bg-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2.5 font-label text-[14px] font-semibold text-on-surface disabled:opacity-60"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-5 h-5 shrink-0"
          >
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
          <span>{loadingGoogle ? '正在登入…' : '使用 Google 登入'}</span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3 text-[12px] text-on-surface-variant">
          <div className="flex-1 h-px bg-outline-variant" />
          <span>或</span>
          <div className="flex-1 h-px bg-outline-variant" />
        </div>

        {/* Email Magic Link */}
        {!sentEmail ? (
          <form onSubmit={(e) => void handleSendLink(e)} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-email-input"
                className="font-label text-[12px] font-medium text-on-surface-variant"
              >
                用 Email 取得登入連結（免密碼）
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
            <button
              type="submit"
              disabled={loadingGoogle || loadingEmail}
              className="w-full py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Icon name="mail" className="text-[18px]" aria-hidden="true" />
              <span>{loadingEmail ? '寄送中…' : '用 Email 取得登入連結'}</span>
            </button>
          </form>
        ) : (
          <div className="rounded-lg bg-primary-container/50 border border-primary/25 p-4 flex flex-col gap-3">
            <div className="flex items-start gap-2.5">
              <Icon name="mark_email_read" className="text-[22px] text-primary shrink-0" />
              <div className="flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-on-surface">
                  登入連結已寄出
                </span>
                <p className="font-body text-[12px] text-on-surface-variant leading-relaxed">
                  我們已寄送一次性登入連結至 <strong className="text-on-surface">{sentEmail}</strong>，目前為模擬環境，可直接點擊下方按鈕完成登入。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSentEmail(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface border border-outline-variant text-on-surface font-label text-[13px] font-medium hover:bg-surface-container"
              >
                更換 Email
              </button>
              <button
                type="button"
                disabled={loadingEmail}
                onClick={() => void handleConfirmEmailLink()}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-60"
              >
                {loadingEmail ? '驗證中…' : '立即完成登入'}
              </button>
            </div>
          </div>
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
      </div>
    </div>
  );
};
