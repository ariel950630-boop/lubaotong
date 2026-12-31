import React, { useState } from 'react';
import { formatTripDatesRange, INITIAL_NOTIFICATIONS } from '../data/travelData';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type AuthUser,
  type Companion,
  type CoverageItem,
  type CreateFlightInput,
  type CreateTripInput,
  type DailyCheckin,
  type DbEmergencyContact,
  type Flight,
  type FlightStatus,
  type Trip,
  type UserPolicy,
} from '../types';
import { AvatarImg } from './ResilientImage';
import { Icon } from './Icon';

const FLIGHT_STATUS_OPTIONS: FlightStatus[] = ['正常', '延誤', '取消', '已落地'];
const FLIGHT_LEG_OPTIONS = ['去程', '回程', '轉機'];

interface HomeViewProps {
  trip: Trip | null;
  flights: Flight[];
  primaryFlight: Flight | null;
  tripLoading: boolean;
  tripError: string | null;
  isAuthenticated: boolean;
  onRetryTrip: () => void;
  onCreateTrip: (input: CreateTripInput) => Promise<void>;
  onCreateFlight: (input: CreateFlightInput) => Promise<void>;
  onUpdateFlightStatus: (flightId: string, status: FlightStatus) => Promise<void>;
  onJoinTripByCode: (code: string) => Promise<void>;
  authUser: AuthUser | null;
  userPolicy: UserPolicy | null;
  emergencyContacts: DbEmergencyContact[];
  dailyCheckins: DailyCheckin[];
  companions: Companion[];
  coverageItems: CoverageItem[];
  onNavigate: (screen: AppScreen) => void;
  requireAuth: (reason: string, action: () => void) => void;
  onShowToast: (msg: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  trip,
  flights,
  primaryFlight,
  tripLoading,
  tripError,
  isAuthenticated,
  onRetryTrip,
  onCreateTrip,
  onCreateFlight,
  onUpdateFlightStatus,
  onJoinTripByCode,
  authUser,
  userPolicy,
  emergencyContacts,
  dailyCheckins,
  companions,
  coverageItems,
  onNavigate,
  requireAuth,
  onShowToast,
}) => {
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showOfflineCardModal, setShowOfflineCardModal] = useState(false);
  const [showAddTripModal, setShowAddTripModal] = useState(false);
  const [showAddFlightModal, setShowAddFlightModal] = useState(false);

  const [tripDestination, setTripDestination] = useState('');
  const [tripStartDate, setTripStartDate] = useState('');
  const [tripEndDate, setTripEndDate] = useState('');
  const [tripTimezone, setTripTimezone] = useState('Asia/Tokyo');
  const [tripSubmitting, setTripSubmitting] = useState(false);
  const [tripFormError, setTripFormError] = useState<string | null>(null);

  const [flightCode, setFlightCode] = useState('');
  const [flightLeg, setFlightLeg] = useState('去程');
  const [flightDate, setFlightDate] = useState('');
  const [departureAirport, setDepartureAirport] = useState('');
  const [arrivalAirport, setArrivalAirport] = useState('');
  const [scheduledDeparture, setScheduledDeparture] = useState('');
  const [scheduledArrival, setScheduledArrival] = useState('');
  const [flightSubmitting, setFlightSubmitting] = useState(false);
  const [flightFormError, setFlightFormError] = useState<string | null>(null);
  const [updatingFlightId, setUpdatingFlightId] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [joiningTrip, setJoiningTrip] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const coveredCount = coverageItems.filter((c) => c.covered).length;

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinCode.trim();
    if (!trimmed) {
      setJoinError('請輸入旅程邀請碼');
      return;
    }
    setJoiningTrip(true);
    setJoinError(null);
    try {
      await onJoinTripByCode(trimmed);
      setJoinCode('');
      setShowInviteModal(false);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : '加入旅程失敗，請確認邀請碼');
    } finally {
      setJoiningTrip(false);
    }
  };

  const openAddTripModal = () => {
    requireAuth('登入後即可新增與管理你的旅程。', () => {
      setTripFormError(null);
      setShowAddTripModal(true);
    });
  };

  const openAddFlightModal = () => {
    if (!trip) return;
    setFlightFormError(null);
    setFlightDate((prev) => prev || trip.startDate);
    setShowAddFlightModal(true);
  };

  const handleTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripDestination.trim() || !tripStartDate || !tripEndDate) {
      setTripFormError('請填寫目的地與出發／回程日期');
      return;
    }
    if (tripEndDate < tripStartDate) {
      setTripFormError('回程日期不能早於出發日期');
      return;
    }
    setTripSubmitting(true);
    setTripFormError(null);
    try {
      await onCreateTrip({
        destination: tripDestination.trim(),
        startDate: tripStartDate,
        endDate: tripEndDate,
        timezone: tripTimezone.trim() || 'Asia/Tokyo',
      });
      setTripDestination('');
      setTripStartDate('');
      setTripEndDate('');
      setShowAddTripModal(false);
    } catch (err) {
      setTripFormError(err instanceof Error ? err.message : '新增旅程失敗，請稍後再試');
    } finally {
      setTripSubmitting(false);
    }
  };

  const handleFlightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    if (!flightCode.trim() || !flightDate) {
      setFlightFormError('請填寫班機號碼與日期');
      return;
    }
    setFlightSubmitting(true);
    setFlightFormError(null);
    try {
      await onCreateFlight({
        tripId: trip.id,
        flightCode: flightCode.trim(),
        leg: flightLeg,
        flightDate,
        departureAirport: departureAirport.trim(),
        arrivalAirport: arrivalAirport.trim(),
        scheduledDeparture: scheduledDeparture ? `${flightDate}T${scheduledDeparture}` : '',
        scheduledArrival: scheduledArrival ? `${flightDate}T${scheduledArrival}` : '',
      });
      setFlightCode('');
      setDepartureAirport('');
      setArrivalAirport('');
      setScheduledDeparture('');
      setScheduledArrival('');
      setShowAddFlightModal(false);
    } catch (err) {
      setFlightFormError(err instanceof Error ? err.message : '新增航班失敗，請稍後再試');
    } finally {
      setFlightSubmitting(false);
    }
  };

  const handleStatusChange = async (flightId: string, nextStatus: FlightStatus) => {
    setUpdatingFlightId(flightId);
    try {
      await onUpdateFlightStatus(flightId, nextStatus);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '更新航班狀態失敗');
    } finally {
      setUpdatingFlightId(null);
    }
  };

  const tripDates = trip ? formatTripDatesRange(trip) : '';
  const latestCheckin = dailyCheckins[0];

  const buildOfflineCardText = () => {
    const holderName = authUser?.nickname?.trim() || authUser?.email || '未填寫';
    const companyName = userPolicy?.insurerDisplay || userPolicy?.insurerName || '未填寫';
    const policyNo = userPolicy?.policyNumber || '未填寫';
    const hotline = userPolicy?.emergencyHotline || '未填寫';
    const contactsLines =
      emergencyContacts.length > 0
        ? emergencyContacts.map(
            (c) => `  - ${c.name}${c.relation ? `（${c.relation}）` : ''}：${c.phone}`
          )
        : ['  未填寫'];

    return [
      '=== 旅保通 TravelCare 離線緊急救助卡 ===',
      `姓名：${holderName}`,
      `目的地：${trip ? `${trip.destination} (${tripDates})` : '未填寫'}`,
      `保單公司：${companyName}`,
      `保單號碼：${policyNo}`,
      `24 小時救援電話：${hotline}`,
      '緊急聯絡人：',
      ...contactsLines,
    ].join('\n');
  };

  const triggerDownloadOfflineCard = (content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TravelCare_離線緊急救助卡_${userPolicy?.policyNumber || '未填寫'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('已下載到手機的『下載』資料夾。iPhone 請到『檔案』App →『下載項目』查看');
  };

  const handleDownloadOfflineCard = () => {
    triggerDownloadOfflineCard(buildOfflineCardText());
  };

  const handleShareOfflineCard = async () => {
    const content = buildOfflineCardText();
    const filename = `TravelCare_離線緊急救助卡_${userPolicy?.policyNumber || '未填寫'}.txt`;
    const file = new File([content], filename, { type: 'text/plain;charset=utf-8' });

    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: '旅保通離線緊急救助卡',
          files: [file],
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // Fallback to download if file sharing is rejected/unsupported
      }
    }

    triggerDownloadOfflineCard(content);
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
            {tripLoading ? (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center gap-3 text-[14px] text-on-surface-variant">
                <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" aria-hidden="true" />
                <span>正在讀取你的旅程資料…</span>
              </article>
            ) : tripError ? (
              <article
                role="alert"
                className="bg-surface rounded-lg p-5 border border-emergency/40 flex flex-col gap-3"
              >
                <div className="flex items-start gap-2.5 text-emergency">
                  <Icon name="error" className="text-[22px] shrink-0" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <h2 className="font-title text-[16px] font-semibold">讀取旅程失敗</h2>
                    <p className="font-body text-[13px] text-on-surface-variant">{tripError}</p>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={onRetryTrip}
                    className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
                  >
                    重新載入
                  </button>
                </div>
              </article>
            ) : !trip ? (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="flight_takeoff" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-label text-[12px] font-medium text-on-surface-variant">
                      目前旅程
                    </p>
                    <h2 className="font-headline text-[19px] font-bold text-on-surface leading-[26px]">
                      還沒有旅程，新增一趟吧
                    </h2>
                    <p className="font-body text-[13px] text-on-surface-variant">
                      {isAuthenticated
                        ? '建立旅程後就能管理航班狀態、同行旅伴與行前保障檢查。'
                        : '登入後即可建立並同步你的旅程與航班資訊。'}
                    </p>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={openAddTripModal}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
                  >
                    <Icon name="add" className="text-[18px]" aria-hidden="true" />
                    <span>{isAuthenticated ? '新增旅程' : '登入並新增旅程'}</span>
                  </button>
                </div>
              </article>
            ) : (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
                <header className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <Icon name="flight_takeoff" className="text-[24px]" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-label text-[12px] font-medium text-on-surface-variant">
                        目前旅程 · {trip.timezone}
                      </p>
                      <h2 className="font-headline text-[22px] font-bold text-on-surface leading-[30px]">
                        {trip.destination}
                      </h2>
                    </div>
                  </div>
                  {primaryFlight && (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[12px] font-medium"
                    >
                      <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                      <span>{primaryFlight.status}</span>
                    </span>
                  )}
                </header>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      旅程日期
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                      {tripDates}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      代表航班
                    </span>
                    <span className="font-mono text-[13px] font-medium text-on-surface tabular-nums">
                      {primaryFlight ? primaryFlight.flightCode : '尚未新增'}
                    </span>
                  </div>
                </div>

                {/* Flights list with manual status update */}
                <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      航班資訊（{flights.length} 筆）
                    </span>
                    <button
                      type="button"
                      onClick={openAddFlightModal}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container transition-colors"
                    >
                      <Icon name="add" className="text-[16px]" aria-hidden="true" />
                      <span>新增航班</span>
                    </button>
                  </div>

                  {flights.length === 0 ? (
                    <p className="text-[12px] text-on-surface-variant bg-surface-container-low rounded-md px-3 py-2.5">
                      尚未新增航班資料，可點擊右上角「新增航班」紀錄班機資訊。
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {flights.map((f) => (
                        <li
                          key={f.id}
                          className="rounded-md bg-surface-container-low border border-outline-variant px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[13px] font-semibold text-on-surface">
                                {f.flightCode}
                              </span>
                              {f.leg && (
                                <span className="px-1.5 py-0.5 rounded bg-surface text-[10px] font-medium text-on-surface-variant border border-outline-variant">
                                  {f.leg}
                                </span>
                              )}
                              <span className="text-[11px] text-on-surface-variant tabular-nums">
                                {f.flightDate}
                              </span>
                            </div>
                            {(f.departureAirport || f.arrivalAirport) && (
                              <span className="text-[11px] text-on-surface-variant font-mono">
                                {f.departureAirport || '—'} → {f.arrivalAirport || '—'}
                              </span>
                            )}
                          </div>
                          <select
                            aria-label={`更新 ${f.flightCode} 航班狀態`}
                            value={f.status}
                            disabled={updatingFlightId === f.id}
                            onChange={(e) =>
                              void handleStatusChange(f.id, e.target.value as FlightStatus)
                            }
                            className="rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-[12px] font-medium text-on-surface focus:border-primary focus:outline-none disabled:opacity-60"
                          >
                            {FLIGHT_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </li>
                      ))}
                    </ul>
                  )}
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
            )}
          </section>

          {/* 今日提醒區塊 */}
          <section aria-label="今日提醒" className="flex flex-col gap-3">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">今日提醒</h2>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可查看與管理你的信用卡旅遊保障。', () =>
                    onNavigate('credit-cards')
                  )
                }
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

      {/* Invite / Join Trip Modal */}
      {showInviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="分享邀請碼或加入旅程"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                邀請旅伴／加入旅程
              </h2>
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setShowInviteModal(false);
                }}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {trip && (
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-2">
                <span className="text-[12px] text-on-surface-variant">
                  分享此邀請碼給旅伴，對方登入後即可加入「{trip.destination}」旅程：
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[16px] font-semibold text-primary tabular-nums">
                    {trip.inviteCode || '尚未產生'}
                  </span>
                  <button
                    type="button"
                    disabled={!trip.inviteCode}
                    onClick={() => {
                      navigator.clipboard?.writeText(trip.inviteCode);
                      onShowToast(`已複製旅程邀請碼：${trip.inviteCode}`);
                    }}
                    className="px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container transition-colors disabled:opacity-50"
                  >
                    複製邀請碼
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleJoinSubmit(e)} className="flex flex-col gap-3 pt-1 border-t border-outline-variant">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  輸入別人的邀請碼加入旅程
                </label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="輸入旅程邀請碼"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              {joinError && <p className="text-[12px] text-emergency">{joinError}</p>}
              <button
                type="submit"
                disabled={joiningTrip || !joinCode.trim()}
                className="w-full py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
              >
                {joiningTrip ? '加入中…' : '加入旅程'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Emergency Rescue Card */}
      {showOfflineCardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="緊急救助卡"
          className="fixed inset-0 z-50 bg-page-bg overflow-y-auto flex flex-col justify-between p-4 sm:p-8"
        >
          <div className="max-w-xl w-full mx-auto flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-label text-[12px] font-semibold text-emergency">
                  旅保通 TravelCare
                </span>
                <h2 className="font-headline text-[24px] font-bold text-on-surface">
                  緊急救助卡
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowOfflineCardModal(false)}
                aria-label="關閉緊急救助卡"
                className="w-11 h-11 rounded-full bg-surface border border-outline-variant hover:bg-surface-container flex items-center justify-center text-on-surface"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
            </div>

            <div className="rounded-lg bg-surface border border-outline-variant shadow-[0_2px_8px_rgba(31,45,34,0.06)] p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">姓名</span>
                <span className="font-headline text-[22px] font-bold text-on-surface">
                  {authUser?.nickname?.trim() || authUser?.email || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">保單公司</span>
                <span className="font-title text-[19px] font-semibold text-on-surface">
                  {userPolicy?.insurerDisplay || userPolicy?.insurerName || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">保單號碼</span>
                <span className="font-mono text-[22px] font-bold text-primary tabular-nums break-all">
                  {userPolicy?.policyNumber || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">
                  24 小時救援電話
                </span>
                {userPolicy?.emergencyHotline ? (
                  <a
                    href={`tel:${userPolicy.emergencyHotline.replace(/\s+/g, '')}`}
                    className="font-mono text-[22px] font-bold text-emergency tabular-nums hover:underline"
                  >
                    {userPolicy.emergencyHotline}
                  </a>
                ) : (
                  <span className="font-title text-[18px] font-semibold text-on-surface-variant">
                    未填寫
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">緊急聯絡人</span>
                {emergencyContacts.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {emergencyContacts.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between gap-2 bg-surface-container-low rounded-md px-3.5 py-2.5"
                      >
                        <span className="font-title text-[16px] font-semibold text-on-surface">
                          {c.name}
                          {c.relation ? `（${c.relation}）` : ''}
                        </span>
                        <a
                          href={`tel:${c.phone.replace(/\s+/g, '')}`}
                          className="font-mono text-[16px] font-semibold text-primary tabular-nums hover:underline"
                        >
                          {c.phone}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="font-title text-[18px] font-semibold text-on-surface-variant">
                    未填寫
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pb-4">
              <button
                type="button"
                onClick={() => void handleShareOfflineCard()}
                className="py-3.5 px-4 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[15px] font-semibold hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
              >
                <Icon name="ios_share" className="text-[20px]" aria-hidden="true" />
                <span>分享／儲存</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadOfflineCard}
                className="py-3.5 px-4 min-h-[48px] rounded-lg bg-surface border border-outline-variant text-on-surface font-label text-[15px] font-semibold hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-2"
              >
                <Icon name="download" className="text-[20px]" aria-hidden="true" />
                <span>下載</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Trip Modal */}
      {showAddTripModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增旅程"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增旅程</h2>
              <button
                type="button"
                onClick={() => setShowAddTripModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleTripSubmit(e)} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">目的地</label>
                <input
                  type="text"
                  required
                  value={tripDestination}
                  onChange={(e) => setTripDestination(e.target.value)}
                  placeholder="例如：日本東京"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">出發日期</label>
                  <input
                    type="date"
                    required
                    value={tripStartDate}
                    onChange={(e) => setTripStartDate(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">回程日期</label>
                  <input
                    type="date"
                    required
                    value={tripEndDate}
                    onChange={(e) => setTripEndDate(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">時區</label>
                <input
                  type="text"
                  value={tripTimezone}
                  onChange={(e) => setTripTimezone(e.target.value)}
                  placeholder="Asia/Tokyo"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              {tripFormError && (
                <p className="text-[12px] text-emergency">{tripFormError}</p>
              )}
              <button
                type="submit"
                disabled={tripSubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
              >
                {tripSubmitting ? '儲存中…' : '建立旅程'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Flight Modal */}
      {showAddFlightModal && trip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增航班"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增航班</h2>
              <button
                type="button"
                onClick={() => setShowAddFlightModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleFlightSubmit(e)} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">班機號碼</label>
                  <input
                    type="text"
                    required
                    value={flightCode}
                    onChange={(e) => setFlightCode(e.target.value)}
                    placeholder="例如：CI100"
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">航段</label>
                  <select
                    value={flightLeg}
                    onChange={(e) => setFlightLeg(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    {FLIGHT_LEG_OPTIONS.map((leg) => (
                      <option key={leg} value={leg}>
                        {leg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">日期</label>
                <input
                  type="date"
                  required
                  value={flightDate}
                  onChange={(e) => setFlightDate(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">出發機場</label>
                  <input
                    type="text"
                    value={departureAirport}
                    onChange={(e) => setDepartureAirport(e.target.value)}
                    placeholder="TPE"
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">抵達機場</label>
                  <input
                    type="text"
                    value={arrivalAirport}
                    onChange={(e) => setArrivalAirport(e.target.value)}
                    placeholder="NRT"
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">預定出發時間</label>
                  <input
                    type="time"
                    value={scheduledDeparture}
                    onChange={(e) => setScheduledDeparture(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">預定抵達時間</label>
                  <input
                    type="time"
                    value={scheduledArrival}
                    onChange={(e) => setScheduledArrival(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                新增後狀態預設為「正常」，之後可於首頁手動更新航班狀態。
              </p>
              {flightFormError && (
                <p className="text-[12px] text-emergency">{flightFormError}</p>
              )}
              <button
                type="submit"
                disabled={flightSubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
              >
                {flightSubmitting ? '儲存中…' : '新增航班'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
