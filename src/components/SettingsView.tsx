import React, { useEffect, useState } from 'react';
import { formatEvidenceTimestamp, formatTripDatesRange } from '../data/travelData';
import { AVATAR_OPTIONS, getAvatarOption } from '../services/authService';
import {
  getCurrentPushSubscription,
  isIosNotStandalone,
  isPushSupported,
  sendTestPushNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/pushService';
import {
  type AppScreen,
  type AuthUser,
  type CreateUserPolicyInput,
  type PolicyCatalogData,
  type ReminderFrequency,
  type Trip,
  type UserCardItem,
  type UserPolicy,
  type UserSettings,
} from '../types';
import { Icon } from './Icon';

interface SettingsViewProps {
  authUser: AuthUser | null;
  trip: Trip | null;
  userPolicy: UserPolicy | null;
  userPolicies: UserPolicy[];
  policyCatalog: PolicyCatalogData | null;
  onCreateUserPolicy: (input: CreateUserPolicyInput) => Promise<void>;
  userCards: UserCardItem[];
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => Promise<void> | void;
  onToggleCreditCard: (cardId: string) => void;
  onUpdateProfile: (nickname: string, avatarId: string, phone?: string) => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onDeleteAllData: () => Promise<void> | void;
  onRequestLogin: (reason?: string) => void;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

const FREQUENCY_OPTIONS: Array<{ value: ReminderFrequency; label: string; desc: string }> = [
  { value: 'off', label: '關閉', desc: '不主動發送每日關懷提醒' },
  { value: 'daily', label: '每天一次', desc: '每天於指定時間提醒一次' },
  { value: 'twice_daily', label: '每天兩次（間隔 12 小時）', desc: '早晚各提醒一次平安回報' },
  { value: 'every_6h', label: '每 6 小時一次', desc: '適合獨旅或高風險行程' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  authUser,
  trip,
  userPolicy,
  userPolicies,
  policyCatalog,
  onCreateUserPolicy,
  userCards,
  settings,
  onUpdateSettings,
  onToggleCreditCard,
  onUpdateProfile,
  onSignOut,
  onDeleteAllData,
  onRequestLogin,
  onNavigate,
  onShowToast,
}) => {
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editNickname, setEditNickname] = useState(authUser?.nickname || '');
  const [editAvatarId, setEditAvatarId] = useState(authUser?.avatarId || AVATAR_OPTIONS[0].id);
  const [editPhone, setEditPhone] = useState(authUser?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [showAddPolicy, setShowAddPolicy] = useState(false);
  const [policySearch, setPolicySearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [policyStartAt, setPolicyStartAt] = useState('');
  const [policyEndAt, setPolicyEndAt] = useState('');
  const [policyDateError, setPolicyDateError] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyFormError, setPolicyFormError] = useState<string | null>(null);

  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleting, setDeleting] = useState(false);

  const [pushSupported] = useState(() => isPushSupported());
  const [iosNeedsHomeScreen] = useState(() => isIosNotStandalone());
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushChecking, setPushChecking] = useState(true);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const syncPushState = async () => {
      if (!pushSupported) {
        if (active) setPushChecking(false);
        return;
      }
      try {
        const sub = await getCurrentPushSubscription();
        if (active) {
          setPushSubscribed(Boolean(sub));
          if (typeof Notification !== 'undefined') {
            setPushPermission(Notification.permission);
          }
        }
      } catch {
        // Ignore service worker readiness errors
      } finally {
        if (active) setPushChecking(false);
      }
    };
    void syncPushState();
    return () => {
      active = false;
    };
  }, [pushSupported, authUser?.id]);

  const handleEnablePush = async () => {
    if (!authUser) {
      onRequestLogin('登入後即可開啟推播通知。');
      return;
    }
    setPushBusy(true);
    setPushError(null);
    try {
      await subscribeToPush();
      setPushSubscribed(true);
      if (typeof Notification !== 'undefined') {
        setPushPermission(Notification.permission);
      }
      onShowToast('已開啟推播通知');
    } catch (err) {
      if (typeof Notification !== 'undefined') {
        setPushPermission(Notification.permission);
      }
      setPushError(err instanceof Error ? err.message : '開啟推播通知失敗');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      await unsubscribeFromPush();
      setPushSubscribed(false);
      onShowToast('已關閉推播通知');
    } catch (err) {
      setPushError(err instanceof Error ? err.message : '關閉推播通知失敗');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushError(null);
    try {
      await sendTestPushNotification();
      onShowToast('已發送測試通知');
    } catch (err) {
      setPushError(err instanceof Error ? err.message : '無法發送測試通知');
    }
  };

  const currentAvatar = getAvatarOption(authUser?.avatarId || AVATAR_OPTIONS[0].id);

  const handleOpenEditProfile = () => {
    setEditNickname(authUser?.nickname || '');
    setEditAvatarId(authUser?.avatarId || AVATAR_OPTIONS[0].id);
    setEditPhone(authUser?.phone || '');
    setShowEditProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editNickname.trim();
    if (!trimmed) return;
    setSavingProfile(true);
    try {
      await onUpdateProfile(trimmed, editAvatarId, editPhone.trim());
      setShowEditProfile(false);
      onShowToast('已更新個人資料');
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredCatalogPolicies = (policyCatalog?.policies ?? []).filter((p) => {
    const q = policySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.company_name.toLowerCase().includes(q) ||
      p.name_raw.toLowerCase().includes(q)
    );
  });

  const handleOpenAddPolicy = () => {
    setPolicyFormError(null);
    setPolicyDateError(null);
    setPolicyStartAt(trip?.startDate || '');
    setPolicyEndAt(trip?.endDate || '');
    setShowAddPolicy(true);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolicyFormError(null);
    setPolicyDateError(null);
    if (!selectedProductId) {
      setPolicyFormError('請先搜尋並選擇保單商品');
      return;
    }
    if (policyStartAt && policyEndAt && policyEndAt < policyStartAt) {
      setPolicyDateError('結束日期不能早於起保日期');
      return;
    }
    setSavingPolicy(true);
    try {
      await onCreateUserPolicy({
        tripId: trip?.id ?? null,
        tiiProductId: selectedProductId,
        policyNo: policyNo.trim() || undefined,
        startAt: policyStartAt,
        endAt: policyEndAt,
      });
      setPolicySearch('');
      setSelectedProductId('');
      setPolicyNo('');
      setShowAddPolicy(false);
    } catch (err) {
      setPolicyFormError(err instanceof Error ? err.message : '新增保單失敗，請稍後再試');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleRevokeMedicalConsent = () => {
    onUpdateSettings({
      ...settings,
      medicalRecordConsent: false,
      consentUpdatedAt: new Date().toISOString(),
    });
    onShowToast('已撤回就醫紀錄同意授權');
  };

  const handleConfirmDeleteAll = async () => {
    setDeleting(true);
    try {
      await onDeleteAllData();
      setDeleteStep(0);
    } finally {
      setDeleting(false);
    }
  };
  const handleFrequencyChange = (freq: ReminderFrequency) => {
    onUpdateSettings({
      ...settings,
      reminderFrequency: freq,
    });
    const label = FREQUENCY_OPTIONS.find((f) => f.value === freq)?.label ?? freq;
    onShowToast(`已更新提醒頻率：${label}`);
  };

  const handleTimeChange = (time: string) => {
    onUpdateSettings({
      ...settings,
      reminderTime: time,
    });
    onShowToast(`已更新提醒時間：${time}`);
  };

  const handleConsentToggle = () => {
    const nextValue = !settings.medicalRecordConsent;
    onUpdateSettings({
      ...settings,
      medicalRecordConsent: nextValue,
      consentUpdatedAt: new Date().toISOString(),
    });
    onShowToast(
      nextValue ? '已同意授權保存與整理就醫紀錄' : '已關閉就醫紀錄授權同意'
    );
  };

  const handleCopyInviteCode = async () => {
    if (!trip?.inviteCode) {
      onShowToast('目前尚未設定旅程邀請碼');
      return;
    }
    try {
      await navigator.clipboard.writeText(trip.inviteCode);
      onShowToast(`已複製旅程邀請碼：${trip.inviteCode}`);
    } catch {
      onShowToast(`旅程邀請碼：${trip.inviteCode}`);
    }
  };

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="返回首頁"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <div>
          <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
            設定
          </h1>
          <p className="font-body text-[12px] text-on-surface-variant">
            關懷提醒、隱私同意與旅程保障管理
          </p>
        </div>
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Account + Reminder & Privacy Consent */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* 帳號與個人資料 */}
            <section
              aria-label="帳號與個人資料"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4"
            >
              {authUser ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${currentAvatar.bgClass} ${currentAvatar.textClass}`}
                      >
                        <Icon name={currentAvatar.icon} className="text-[24px]" />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-[16px] font-semibold text-on-surface truncate">
                          {authUser.nickname || '未設定暱稱'}
                        </span>
                        <span className="font-body text-[12px] text-on-surface-variant truncate">
                          {authUser.email}
                        </span>
                        <span className="font-label text-[11px] text-primary mt-0.5">
                          {authUser.provider === 'google' ? 'Google 帳號登入' : 'Email 連結登入'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-outline-variant">
                    <button
                      type="button"
                      onClick={handleOpenEditProfile}
                      className="py-2.5 px-3 min-h-[42px] rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Icon name="edit" className="text-[18px]" />
                      <span>修改暱稱與頭像</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="py-2.5 px-3 min-h-[42px] rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Icon name="logout" className="text-[18px]" />
                      <span>登出</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      尚未登入帳號
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      登入後可管理暱稱、保單與資料設定
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestLogin('登入後即可管理個人資料與保障設定。')}
                    className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold shrink-0"
                  >
                    立即登入
                  </button>
                </div>
              )}
            </section>

            {/* 關懷提醒設定 */}
            <section
              aria-label="關懷提醒設定"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center">
                    <Icon name="notifications_active" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    關懷提醒設定
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('daily-checkin')}
                  className="text-[12px] font-medium text-primary hover:underline"
                >
                  前往每日關懷
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-label text-[12px] font-medium text-on-surface-variant">
                  提醒頻率
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {FREQUENCY_OPTIONS.map((opt) => {
                    const active = settings.reminderFrequency === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleFrequencyChange(opt.value)}
                        aria-pressed={active}
                        className={`text-left p-3 rounded-lg border transition-colors flex flex-col gap-0.5 ${
                          active
                            ? 'border-primary bg-primary-container/70 text-on-primary-container'
                            : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-secondary'
                        }`}
                      >
                        <span className="font-title text-[14px] font-semibold">{opt.label}</span>
                        <span className="font-body text-[11px] opacity-85">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <label
                    htmlFor="reminder-time"
                    className="font-title text-[14px] font-semibold text-on-surface"
                  >
                    提醒時間
                  </label>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    依行程目的地的當地時間提醒
                  </span>
                </div>
                <input
                  id="reminder-time"
                  type="time"
                  value={settings.reminderTime}
                  disabled={settings.reminderFrequency === 'off'}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant font-mono text-[14px] text-on-surface tabular-nums disabled:opacity-50 focus:outline-none focus:border-primary"
                />
              </div>

              {/* 推播通知區塊 */}
              <div className="pt-3 border-t border-outline-variant flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="font-title text-[14px] font-semibold text-on-surface">
                      推播通知
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      平安回報與理賠期限提醒
                    </span>
                  </div>
                  {pushSupported && !iosNeedsHomeScreen && pushPermission !== 'denied' && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        pushSubscribed
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {pushChecking ? '檢查中…' : pushSubscribed ? '已開啟' : '未開啟'}
                    </span>
                  )}
                </div>

                {!pushSupported ? (
                  <p className="text-[12px] text-on-surface-variant bg-surface-container-low rounded-md px-3 py-2.5">
                    這個瀏覽器不支援推播通知
                  </p>
                ) : iosNeedsHomeScreen ? (
                  <div className="text-[12px] text-on-surface-variant bg-surface-container-low border border-outline-variant rounded-md px-3 py-2.5 leading-relaxed">
                    iPhone 要先把旅保通加入主畫面才能收到通知：點 Safari 下方的分享按鈕 →「加入主畫面」→ 從主畫面的圖示打開 App，再回到這裡開啟通知（需要 iOS 16.4 以上）。
                  </div>
                ) : pushPermission === 'denied' ? (
                  <p className="text-[12px] text-emergency bg-emergency-container/40 border border-emergency/30 rounded-md px-3 py-2.5">
                    通知已被封鎖，請到手機或瀏覽器的設定裡，允許旅保通傳送通知
                  </p>
                ) : !authUser ? (
                  <div className="flex items-center justify-between gap-3 bg-surface-container-low rounded-md px-3 py-2.5">
                    <span className="text-[12px] text-on-surface-variant">
                      登入後即可開啟推播通知
                    </span>
                    <button
                      type="button"
                      onClick={() => onRequestLogin('登入後即可開啟推播通知。')}
                      className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold shrink-0"
                    >
                      登入
                    </button>
                  </div>
                ) : pushSubscribed ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleTestPush()}
                      className="px-3.5 py-2 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container disabled:opacity-50"
                    >
                      傳送測試通知
                    </button>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleDisablePush()}
                      className="px-3.5 py-2 rounded-md border border-outline-variant bg-surface text-on-surface font-label text-[12px] font-medium hover:bg-surface-container disabled:opacity-50"
                    >
                      {pushBusy ? '處理中…' : '關閉推播通知'}
                    </button>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      disabled={pushBusy || pushChecking}
                      onClick={() => void handleEnablePush()}
                      className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
                    >
                      {pushBusy ? '開啟中…' : '開啟推播通知'}
                    </button>
                  </div>
                )}

                {pushError && <p className="text-[12px] text-emergency">{pushError}</p>}
              </div>
            </section>

            {/* 隱私與就醫紀錄同意 */}
            <section
              aria-label="隱私與就醫紀錄同意"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4"
            >
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center">
                  <Icon name="health_and_safety" className="text-[20px]" aria-hidden="true" />
                </span>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  隱私與就醫紀錄同意
                </h2>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="medical-consent-toggle"
                    className="font-title text-[14px] font-semibold text-on-surface"
                  >
                    同意整理海外就醫紀錄與收據
                  </label>
                  <p className="font-body text-[12px] text-on-surface-variant leading-[18px]">
                    開啟後，你可將診斷證明書、醫療費用收據與症狀備註集中存放於證據收納夾，方便回國申請理賠與健保核退。
                  </p>
                </div>
                <button
                  id="medical-consent-toggle"
                  type="button"
                  role="switch"
                  aria-checked={settings.medicalRecordConsent}
                  onClick={handleConsentToggle}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                    settings.medicalRecordConsent
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container border-outline-variant'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform ${
                      settings.medicalRecordConsent ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2 flex-wrap text-[12px] text-on-surface-variant">
                <span>
                  目前狀態：
                  <strong
                    className={
                      settings.medicalRecordConsent ? 'text-primary' : 'text-on-surface-variant'
                    }
                  >
                    {settings.medicalRecordConsent ? '已同意（只記類別，不記病名）' : '未同意'}
                  </strong>
                </span>
                {settings.consentUpdatedAt && (
                  <span className="font-mono tabular-nums">
                    更新於 {formatEvidenceTimestamp(settings.consentUpdatedAt)}
                  </span>
                )}
              </div>

              {settings.medicalRecordConsent && (
                <button
                  type="button"
                  onClick={handleRevokeMedicalConsent}
                  className="w-full py-2.5 px-3 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-[13px] font-medium hover:bg-surface-container transition-colors"
                >
                  撤回就醫紀錄同意
                </button>
              )}
            </section>
          </div>

          {/* Right Column: Trip & Policy Info + Credit Cards */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* 旅程與保單資訊 */}
            <section
              aria-label="旅程與保單資訊"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center">
                  <Icon name="travel_explore" className="text-[20px]" aria-hidden="true" />
                </span>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  旅程與保單資訊
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">目的地與日期</span>
                  <span className="font-title text-[14px] font-semibold text-on-surface">
                    {trip ? `${trip.destination} · ${formatTripDatesRange(trip)}` : '尚未設定旅程'}
                  </span>
                </div>
                <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">旅程時區</span>
                  <span className="font-mono text-[13px] font-medium text-on-surface">
                    {trip?.timezone || '—'}
                  </span>
                </div>
              </div>

              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 flex items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">旅伴邀請碼</span>
                  <span className="font-mono text-[14px] font-semibold text-primary tabular-nums">
                    {trip?.inviteCode || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyInviteCode()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors"
                >
                  <Icon name="content_copy" className="text-[15px]" aria-hidden="true" />
                  <span>複製</span>
                </button>
              </div>

              <div className="pt-2 border-t border-outline-variant flex flex-col gap-2 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[11px] text-on-surface-variant">
                    我的保單（{userPolicies.length} 張）
                  </span>
                  {authUser && (
                    <button
                      type="button"
                      onClick={handleOpenAddPolicy}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container"
                    >
                      <Icon name="add" className="text-[15px]" aria-hidden="true" />
                      <span>新增保單</span>
                    </button>
                  )}
                </div>
                {userPolicy ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-on-surface truncate">
                        {userPolicy.insurerDisplay}
                      </span>
                      {userPolicy.emergencyHotline && (
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          救援專線：{userPolicy.emergencyHotline}
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-[12px] text-on-surface-variant block">
                        {userPolicy.insurerCode}
                      </span>
                      <span className="font-mono text-[13px] font-medium text-on-surface tabular-nums">
                        {userPolicy.policyNumber}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] text-on-surface-variant">
                    {authUser ? '尚未新增保單，點擊右上角「新增保單」綁定商品與保單號。' : '登入後即可管理個人保單。'}
                  </p>
                )}
              </div>
            </section>

            {/* 信用卡附加保障 */}
            <section
              aria-label="信用卡附加保障"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center">
                    <Icon name="credit_card" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    信用卡附加保障
                  </h2>
                </div>
                {authUser ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('credit-cards')}
                    className="px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container"
                  >
                    管理信用卡
                  </button>
                ) : (
                  <span className="font-label text-[11px] text-on-surface-variant">
                    避免重複投保
                  </span>
                )}
              </div>

              {!authUser ? (
                <div className="flex items-center justify-between gap-3 py-1">
                  <span className="font-body text-[13px] text-on-surface-variant">
                    登入後可以新增你的信用卡
                  </span>
                  <button
                    type="button"
                    onClick={() => onRequestLogin('登入後即可新增並管理你的信用卡保障。')}
                    className="px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold shrink-0"
                  >
                    登入
                  </button>
                </div>
              ) : userCards.length === 0 ? (
                <p className="font-body text-[13px] text-on-surface-variant">
                  尚未新增信用卡，可點擊右上角「管理信用卡」新增卡片。
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {userCards.map((card) => (
                    <div
                      key={card.id}
                      className={`rounded-lg border p-3.5 flex flex-col gap-2 transition-colors ${
                        card.activeForTrip
                          ? 'border-primary bg-primary-container/30'
                          : 'border-outline-variant bg-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-col">
                          <span className="font-title text-[14px] font-semibold text-on-surface">
                            {card.bankName} {card.cardName}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={card.activeForTrip}
                          aria-label={`本次旅程啟用 ${card.bankName} ${card.cardName}`}
                          onClick={() => onToggleCreditCard(card.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                            card.activeForTrip
                              ? 'bg-primary border-primary'
                              : 'bg-surface-container border-outline-variant'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-surface shadow transition-transform ${
                              card.activeForTrip ? 'translate-x-5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                      <p className="font-body text-[11px] text-on-surface-variant">
                        打開代表這趟旅程的機票或團費會用這張卡支付，保障才會生效
                      </p>

                      {card.coverages.length === 0 ? (
                        <p className="font-body text-[12px] text-on-surface-variant">
                          這張卡的旅遊保障資料整理中
                        </p>
                      ) : (
                        <p className="font-body text-[12px] text-on-surface-variant leading-[17px]">
                          {card.coverages.map((c) => c.title).join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 資料與帳號管理（僅登入時顯示刪除所有資料） */}
            {authUser && (
              <section
                aria-label="資料與帳號管理"
                className="bg-surface rounded-lg p-5 border border-emergency/30 shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
              >
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-md bg-emergency-container text-emergency flex items-center justify-center">
                    <Icon name="delete_forever" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <h2 className="font-title text-[16px] font-semibold text-on-surface">
                      刪除我的所有資料
                    </h2>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      將清除旅程設定、每日回報、證據紀錄與帳號資料，無法復原
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteStep(1)}
                  className="w-full py-2.5 px-3 min-h-[44px] rounded-md border border-emergency/40 bg-emergency-container/50 text-emergency font-label text-[13px] font-semibold hover:bg-emergency-container transition-colors"
                >
                  刪除我的所有資料
                </button>
              </section>
            )}
          </div>
        </div>

        <div className="pt-2 pb-4 flex justify-center">
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/privacy');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            className="font-label text-[13px] text-on-surface-variant hover:text-primary underline"
          >
            隱私權政策
          </a>
        </div>
      </main>

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="修改暱稱與頭像"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                修改暱稱與頭像
              </h2>
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-profile-nickname"
                className="font-label text-[12px] font-medium text-on-surface-variant"
              >
                顯示暱稱
              </label>
              <input
                id="edit-profile-nickname"
                type="text"
                required
                maxLength={20}
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-profile-phone"
                className="font-label text-[12px] font-medium text-on-surface-variant"
              >
                聯絡電話（旅伴共享用）
              </label>
              <input
                id="edit-profile-phone"
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+886 912-345-678"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-[12px] font-medium text-on-surface-variant">
                選擇頭像
              </span>
              <div className="grid grid-cols-3 gap-2">
                {AVATAR_OPTIONS.map((opt) => {
                  const active = editAvatarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditAvatarId(opt.id)}
                      aria-pressed={active}
                      className={`p-2.5 rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                        active
                          ? 'border-primary bg-primary-container/50 ring-1 ring-primary/40'
                          : 'border-outline-variant bg-surface-container-low hover:border-secondary'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${opt.bgClass} ${opt.textClass}`}
                      >
                        <Icon name={opt.icon} className="text-[20px]" />
                      </span>
                      <span className="font-label text-[11px] font-medium text-on-surface">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!editNickname.trim() || savingProfile}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold disabled:opacity-50"
              >
                {savingProfile ? '儲存中…' : '儲存變更'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add User Policy Dialog */}
      {showAddPolicy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增保單"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSavePolicy(e)}
            className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增個人保單</h2>
              <button
                type="button"
                onClick={() => setShowAddPolicy(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                搜尋保險公司或商品名稱
              </label>
              <input
                type="text"
                value={policySearch}
                onChange={(e) => setPolicySearch(e.target.value)}
                placeholder="例如：國泰、富邦、海外旅遊"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
              <select
                required
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">
                  {filteredCatalogPolicies.length > 0
                    ? `請選擇保單（共 ${filteredCatalogPolicies.length} 筆）`
                    : '找不到符合的保單'}
                </option>
                {filteredCatalogPolicies.map((p) => (
                  <option key={p.tii_product_id} value={p.tii_product_id}>
                    {p.company_name}｜{p.name_raw}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                保單號碼（選填，理賠和救援時會用到）
              </label>
              <input
                type="text"
                value={policyNo}
                onChange={(e) => setPolicyNo(e.target.value)}
                placeholder="輸入保單號碼"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-[12px] font-medium text-on-surface-variant">
                    起保日期
                  </label>
                  <input
                    type="date"
                    value={policyStartAt}
                    onChange={(e) => {
                      setPolicyStartAt(e.target.value);
                      if (policyDateError) setPolicyDateError(null);
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-[12px] font-medium text-on-surface-variant">
                    結束日期
                  </label>
                  <input
                    type="date"
                    value={policyEndAt}
                    onChange={(e) => {
                      setPolicyEndAt(e.target.value);
                      if (policyDateError) setPolicyDateError(null);
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              {policyDateError && (
                <p className="text-[12px] text-emergency">{policyDateError}</p>
              )}
            </div>

            {policyFormError && (
              <p className="text-[12px] text-emergency">{policyFormError}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddPolicy(false)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={savingPolicy}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold disabled:opacity-50"
              >
                {savingPolicy ? '儲存中…' : '新增保單'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Two-step Delete All Data Confirmation Dialog */}
      {deleteStep > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認刪除所有資料"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-emergency">
                {deleteStep === 1 ? '確定要刪除所有資料嗎？' : '最後確認：資料將永久移除'}
              </h2>
              <button
                type="button"
                onClick={() => setDeleteStep(0)}
                aria-label="取消"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {deleteStep === 1 ? (
              <>
                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  此操作會移除你在本機儲存的帳號資料、暱稱與頭像、每日關懷紀錄、證據收納夾、對話紀錄與偏好設定。
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(0)}
                    className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
                  >
                    先不要
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteStep(2)}
                    className="flex-1 py-2.5 px-3 rounded-md bg-emergency text-on-emergency font-label text-[13px] font-semibold hover:opacity-95"
                  >
                    繼續下一步確認
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-md bg-emergency-container/60 border border-emergency/30 p-3 text-[13px] text-on-emergency-container leading-relaxed">
                  再次確認：按下「永久刪除」後將立即登出並清空所有個人資料，且無法復原。
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(0)}
                    className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDeleteAll()}
                    className="flex-1 py-2.5 px-3 rounded-md bg-emergency text-on-emergency font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-60"
                  >
                    {deleting ? '刪除中…' : '永久刪除'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
