import React, { useState } from 'react';
import { AVATAR_OPTIONS } from '../services/authService';
import type { AuthUser } from '../types';
import { Icon } from './Icon';

interface OnboardingFlowProps {
  user: AuthUser;
  onComplete: (data: {
    medicalRecordConsent: boolean;
    nickname: string;
    avatarId: string;
  }) => Promise<void> | void;
}

const COLLECTED_DATA_ITEMS = [
  {
    icon: 'flight_takeoff',
    title: '旅程與航班資訊',
    desc: '包含目的地、出發與回程日期、航班號碼與延誤狀態，用於旅程期間保障提醒與快速檢查。',
  },
  {
    icon: 'verified_user',
    title: '保單號碼與投保資料',
    desc: '用於整合你的保障摘要、理賠準備清單，並在 SOS 緊急救援時即時出示給保險公司專員。',
  },
  {
    icon: 'photo_camera',
    title: '證據照片與拍攝位置',
    desc: '用於證據收納夾保存事故照片、收據、拍攝時間與地點資訊，協助整理理賠申請資料。',
  },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ user, onComplete }) => {
  const initialStep: 'consent' | 'profile' = user.privacyConsentAccepted
    ? 'profile'
    : 'consent';

  const [step, setStep] = useState<'consent' | 'profile'>(initialStep);
  const [privacyAccepted, setPrivacyAccepted] = useState(user.privacyConsentAccepted);
  const [medicalConsent, setMedicalConsent] = useState(false);
  const [nickname, setNickname] = useState(
    user.nickname || user.email.split('@')[0] || ''
  );
  const [avatarId, setAvatarId] = useState(user.avatarId || AVATAR_OPTIONS[0].id);
  const [saving, setSaving] = useState(false);

  const handleContinueFromConsent = () => {
    if (!privacyAccepted) return;
    setStep('profile');
  };

  const handleFinishProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onComplete({
        medicalRecordConsent: medicalConsent,
        nickname: trimmed,
        avatarId,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={step === 'consent' ? '個資同意說明' : '設定基本資料'}
      className="fixed inset-0 z-50 bg-page-bg overflow-y-auto flex flex-col"
    >
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col px-4 py-8 gap-6">
        {/* Progress Indicator */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[12px] font-medium text-on-surface-variant">
            <span className="text-primary">首次登入設定</span>
            <span className="font-mono tabular-nums">
              {step === 'consent' ? '1 / 2' : '2 / 2'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-1.5 rounded-full bg-primary" />
            <div
              className={`h-1.5 rounded-full transition-colors ${
                step === 'profile' ? 'bg-primary' : 'bg-outline-variant'
              }`}
            />
          </div>
        </div>

        {step === 'consent' ? (
          <div className="bg-surface rounded-[10px] border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] p-5 flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <div className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center mb-1">
                <Icon name="privacy_tip" className="text-[24px]" />
              </div>
              <h1 className="font-headline text-[21px] font-bold text-on-surface">
                個人資料蒐集與同意說明
              </h1>
              <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                為了協助你順利管理海外旅遊保障、證據保存與緊急救援，請先了解以下會蒐集的資料與用途：
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {COLLECTED_DATA_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg bg-surface-container-low border border-outline-variant p-3.5 flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name={item.icon} className="text-[20px]" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-[14px] font-semibold text-on-surface">
                      {item.title}
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant leading-[18px]">
                      {item.desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-outline-variant accent-primary shrink-0"
                />
                <span className="text-[13px] text-on-surface leading-relaxed">
                  我已閱讀並同意旅保通蒐集與使用上述個人資料，僅用於旅遊保障、理賠整理與緊急救援功能。
                  <strong className="text-emergency ml-1">（必填）</strong>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer rounded-lg bg-surface-container-low border border-outline-variant p-3">
                <input
                  type="checkbox"
                  checked={medicalConsent}
                  onChange={(e) => setMedicalConsent(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-outline-variant accent-primary shrink-0"
                />
                <span className="text-[13px] text-on-surface leading-relaxed">
                  同意記錄就醫狀況（只記類別，不記病名）
                  <span className="text-on-surface-variant text-[12px] block mt-0.5">
                    選填，之後隨時可在「設定」頁面撤回同意。
                  </span>
                </span>
              </label>
            </div>

            <button
              type="button"
              disabled={!privacyAccepted}
              onClick={handleContinueFromConsent}
              className="w-full py-3.5 px-4 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[15px] font-semibold hover:opacity-95 transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
            >
              同意並繼續
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleFinishProfile(e)}
            className="bg-surface rounded-[10px] border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] p-5 flex flex-col gap-5"
          >
            <div className="flex flex-col gap-1.5">
              <div className="w-11 h-11 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center mb-1">
                <Icon name="person" className="text-[24px]" />
              </div>
              <h1 className="font-headline text-[21px] font-bold text-on-surface">
                建立你的基本資料
              </h1>
              <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                這個暱稱與頭像將顯示在同行者共享與每日平安回報中，之後也能在「設定」隨時修改。
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="onboarding-nickname"
                className="font-label text-[12px] font-medium text-on-surface-variant"
              >
                顯示暱稱
              </label>
              <input
                id="onboarding-nickname"
                type="text"
                required
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="例如：小晴"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[15px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="font-label text-[12px] font-medium text-on-surface-variant">
                選擇頭像
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {AVATAR_OPTIONS.map((opt) => {
                  const active = avatarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvatarId(opt.id)}
                      aria-pressed={active}
                      className={`p-3 rounded-lg border flex flex-col items-center gap-1.5 transition-colors ${
                        active
                          ? 'border-primary bg-primary-container/50 ring-1 ring-primary/40'
                          : 'border-outline-variant bg-surface-container-low hover:border-secondary'
                      }`}
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center ${opt.bgClass} ${opt.textClass}`}
                      >
                        <Icon name={opt.icon} className="text-[22px]" />
                      </span>
                      <span className="font-label text-[12px] font-medium text-on-surface">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              {!user.privacyConsentAccepted && (
                <button
                  type="button"
                  onClick={() => setStep('consent')}
                  className="py-3.5 px-4 min-h-[48px] rounded-lg bg-surface-container text-on-surface font-label text-[14px] font-semibold hover:bg-surface-container-high transition-colors"
                >
                  上一步
                </button>
              )}
              <button
                type="submit"
                disabled={!nickname.trim() || saving}
                className="flex-1 py-3.5 px-4 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[15px] font-semibold hover:opacity-95 transition-opacity disabled:opacity-45"
              >
                {saving ? '儲存中…' : '完成並開始使用'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
