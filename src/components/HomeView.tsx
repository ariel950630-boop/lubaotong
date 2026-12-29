import React, { useState } from 'react';
import { formatTripDatesRange, INITIAL_NOTIFICATIONS } from '../data/travelData';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type Companion,
  type CoverageItem,
  type DailyCheckin,
  type Flight,
  type Trip,
  type UserPolicy,
} from '../types';
import { AvatarImg } from './ResilientImage';
import { Icon } from './Icon';

interface HomeViewProps {
  trip: Trip;
  primaryFlight: Flight;
  userPolicy: UserPolicy;
  dailyCheckins: DailyCheckin[];
  companions: Companion[];
  onAddCompanion: (name: string, phone: string) => void;
  coverageItems: CoverageItem[];
  onNavigate: (screen: AppScreen) => void;
  requireAuth: (reason: string, action: () => void) => void;
  onShowToast: (msg: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  trip,
  primaryFlight,
  userPolicy,
  dailyCheckins,
  companions,
  onAddCompanion,
  coverageItems,
  onNavigate,
  requireAuth,
  onShowToast,
}) => {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showOfflineCardModal, setShowOfflineCardModal] = useState(false);

  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');

  const unreadCount = notifications.filter((n) => n.unread).length;
  const coveredCount = coverageItems.filter((c) => c.covered).length;

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim()) return;
    onAddCompanion(inviteName.trim(), invitePhone.trim() || '+886 900-123-456');
    setInviteName('');
    setInvitePhone('');
    setShowInviteModal(false);
    onShowToast(`已邀請 ${inviteName.trim()} 加入共享旅程保障`);
  };

  const tripDates = formatTripDatesRange(trip);
  const latestCheckin = dailyCheckins[0];

  const handleDownloadOfflineCard = () => {
    const content = [
      '=== 旅保通 TravelCare 離線緊急救助卡 ===',
      `目的地：${trip.destination} (${tripDates})`,
      `時區：${trip.timezone}`,
      `去程班機：${primaryFlight.flightCode} (${primaryFlight.status})`,
      `保單號碼：${userPolicy.policyNumber}`,
      `保險公司：${userPolicy.insurerDisplay}`,
      `24小時海外急難救助：${userPolicy.emergencyHotline}`,
      `駐日代表處急難專線：+81 80-1009-7179`,
      `推薦醫院：日本赤十字社醫療中心 (+81 3-3400-1311)`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TravelCare_離線緊急救助卡_${userPolicy.policyNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('已下載離線緊急救助卡，無網路時也可查看');
  };

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary lg:hidden">
            旅保通 TravelCare
          </span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px] text-balance">
            嗨，準備出發了嗎？
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="設定"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150"
          >
            <Icon name="settings" className="text-[20px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowNotifModal(true)}
            aria-label="通知中心"
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150"
          >
            <Icon name="notifications" className="text-[20px]" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                role="status"
                aria-label="有未讀通知"
                className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-warning"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            aria-label="SOS 緊急救援"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-emergency text-on-emergency font-label text-[12px] font-semibold shadow-sm hover:opacity-95 active:scale-[0.96] transition-transform duration-150"
          >
            <span>SOS</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (Trip + Reminders) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* 目前旅程大卡片 */}
          <section aria-label="目前旅程">
            <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
              <header className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="flight_takeoff" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-label text-[12px] font-medium text-on-surface-variant">
                      目前旅程
                    </p>
                    <h2 className="font-headline text-[22px] font-bold text-on-surface leading-[30px]">
                      {trip.destination}
                    </h2>
                  </div>
                </div>
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[12px] font-medium"
                >
                  <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span>{primaryFlight.status}</span>
                </span>
              </header>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    出發日期
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {tripDates}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    去程班機
                  </span>
                  <span className="font-mono text-[13px] font-medium text-on-surface tabular-nums">
                    {primaryFlight.flightCode}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('luggage-check')}
                className="w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-md bg-surface-container-low border border-outline-variant hover:bg-surface-container transition-colors duration-150 text-left"
              >
                <div className="flex items-center gap-2">
                  <Icon name="luggage" className="text-[18px] text-primary" aria-hidden="true" />
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    抵達後快速行李檢查
                  </span>
                </div>
                <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" aria-hidden="true" />
              </button>
            </article>
          </section>

          {/* 今日提醒區塊 */}
          <section aria-label="今日提醒" className="flex flex-col gap-3">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">今日提醒</h2>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                    <Icon name="credit_card" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      出發前確認你的信用卡保障
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      避免重複加保行李延誤與班機延誤
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可查看與下載含保單號碼的離線緊急救助卡。', () =>
                    setShowOfflineCardModal(true)
                  )
                }
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="notifications_active" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      下載離線緊急救助卡
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      沒網路時也能查看保單號與附近醫院
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('daily-checkin')}
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                    <Icon name="health_and_safety" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      每日平安關懷回報
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {latestCheckin
                        ? `最近回報：${latestCheckin.date} · ${latestCheckin.status === 'safe' ? '平安順利' : latestCheckin.status === 'unwell' ? '身體不適' : '需要協助'}`
                        : '回報今日狀況並同步給同行旅伴'}
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>

        {/* Right Column (Companions + Coverage Summary) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* 同行者區塊 */}
          <section aria-label="同行者" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">同行者</h2>
              <span className="font-body text-[12px] text-on-surface-variant">
                共享保單與緊急聯絡
              </span>
            </div>
            <div className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center -space-x-2.5 shrink-0">
                  {companions.slice(0, 3).map((comp) => (
                    <AvatarImg
                      key={comp.id}
                      src={comp.avatarUrl}
                      alt={`同行者${comp.name}`}
                      initials={comp.initials}
                      className="w-11 h-11 rounded-full object-cover border-2 border-surface"
                    />
                  ))}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {companions.length} 位旅伴
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {companions.map((c) => c.name).join('、')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可邀請同行旅伴並共享保單資訊。', () =>
                    setShowInviteModal(true)
                  )
                }
                className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-full bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors duration-150 shrink-0 whitespace-nowrap"
              >
                <span>＋邀請</span>
              </button>
            </div>
          </section>

          {/* 我的保障摘要 */}
          <section aria-label="我的保障摘要" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                我的保障摘要
              </h2>
              <span className="font-label text-[12px] font-medium text-primary tabular-nums">
                已涵蓋 {coveredCount}/{coverageItems.length} 項
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {coverageItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    requireAuth('登入後即可查看你的個人保障明細與理賠條件。', () =>
                      onNavigate('coverage')
                    )
                  }
                  className={`text-left rounded-lg p-4 border transition-colors duration-150 flex items-center justify-between gap-2 min-h-[68px] ${
                    item.covered
                      ? 'bg-surface border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary'
                      : 'bg-surface-container border-outline-variant hover:border-outline'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                        item.covered
                          ? 'bg-primary-container text-primary'
                          : 'bg-surface text-on-surface-variant'
                      }`}
                    >
                      <Icon name={item.icon} className="text-[20px]" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-title text-[15px] font-semibold truncate ${
                        item.covered ? 'text-on-surface' : 'text-on-surface-variant'
                      }`}
                    >
                      {COVERAGE_CATEGORY_LABELS[item.category]}
                    </span>
                  </div>
                  <Icon name={item.covered ? 'check_circle' : 'radio_button_unchecked'} className={`text-[20px] shrink-0 ${
                      item.covered ? 'filled text-primary' : 'text-on-surface-variant'
                    }`} aria-label={item.covered ? '已涵蓋' : '未涵蓋'} />
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Notifications Modal */}
      {showNotifModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="通知中心"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">通知中心</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[12px] font-medium text-primary hover:underline px-2 py-1"
                  >
                    全部標為已讀
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotifModal(false)}
                  aria-label="關閉通知中心"
                  className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                >
                  <Icon name="close" className="text-[20px]" />
                </button>
              </div>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant max-h-[60vh] overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-[14px] font-semibold text-on-surface flex items-center gap-1.5">
                      {n.unread && <span className="w-2 h-2 rounded-full bg-warning shrink-0" />}
                      {n.title}
                    </span>
                    <span className="text-[11px] text-on-surface-variant shrink-0">{n.time}</span>
                  </div>
                  <p className="text-[13px] text-on-surface-variant leading-relaxed">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Invite Companion Modal */}
      {showInviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="邀請同行旅伴"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">邀請同行旅伴</h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant">
              同行旅伴將可共享本次東京旅程保單號與 SOS 緊急聯絡人位置資訊。
            </p>
            <form onSubmit={handleInviteSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">旅伴暱稱</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="例如：小宇"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">聯絡電話（選填）</label>
                <input
                  type="tel"
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="+886 912-345-678"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `加入我的旅保通${trip.destination}旅程（${tripDates}），邀請碼：${trip.inviteCode}，保單號：${userPolicy.policyNumber}`
                    );
                    onShowToast(`已複製旅伴邀請碼 ${trip.inviteCode} 與保單資訊`);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
                >
                  複製邀請連結
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
                >
                  新增旅伴
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Offline Emergency Card Modal */}
      {showOfflineCardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="離線緊急救助卡"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                離線緊急救助卡
              </h2>
              <button
                type="button"
                onClick={() => setShowOfflineCardModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-lg bg-primary-container/60 border border-outline-variant p-4 flex flex-col gap-2.5 text-[13px]">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">保單號碼</span>
                <span className="font-mono font-medium text-on-surface tabular-nums">
                  {userPolicy.policyNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">保險公司</span>
                <span className="font-semibold text-on-surface">{userPolicy.insurerDisplay}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">24H 急難救助</span>
                <span className="font-mono font-medium text-emergency tabular-nums">
                  {userPolicy.emergencyHotline}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">駐日代表處急難</span>
                <span className="font-mono font-medium text-on-surface tabular-nums">
                  +81 80-1009-7179
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowOfflineCardModal(false);
                  onNavigate('sos');
                }}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold hover:bg-surface-container-high transition-colors"
              >
                開啟 SOS 救援頁
              </button>
              <button
                type="button"
                onClick={handleDownloadOfflineCard}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-1.5"
              >
                <Icon name="download" className="text-[18px]" />
                <span>下載救助卡</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
