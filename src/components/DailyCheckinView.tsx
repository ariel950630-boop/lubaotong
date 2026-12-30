import React, { useState } from 'react';
import { formatEvidenceTimestamp, formatTripDatesRange } from '../data/travelData';
import type {
  AppScreen,
  CheckinStatus,
  Companion,
  DailyCheckin,
  Flight,
  ReminderFrequency,
  Trip,
  UserSettings,
} from '../types';
import { AvatarImg } from './ResilientImage';
import { Icon } from './Icon';

interface DailyCheckinViewProps {
  trip: Trip | null;
  primaryFlight: Flight | null;
  userSettings: UserSettings;
  checkins: DailyCheckin[];
  companions: Companion[];
  onAddCheckin: (checkin: Omit<DailyCheckin, 'id'>) => Promise<void> | void;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

const REMINDER_FREQUENCY_LABELS: Record<ReminderFrequency, string> = {
  off: '已關閉提醒',
  daily: '每日一次',
  twice_daily: '每日兩次',
  every_6h: '每 6 小時',
};

const STATUS_OPTIONS: Array<{
  value: CheckinStatus;
  label: string;
  desc: string;
  icon: string;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    value: 'safe',
    label: '平安順利',
    desc: '行程正常，身體狀況良好',
    icon: 'check_circle',
    activeClass: 'border-primary bg-primary-container/70 text-on-primary-container',
    badgeClass: 'bg-secondary-container text-on-secondary-container',
  },
  {
    value: 'unwell',
    label: '身體不適',
    desc: '有些不舒服，但可自行處理或就醫',
    icon: 'medical_services',
    activeClass: 'border-warning bg-warning-container/70 text-on-warning-container',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  {
    value: 'need_help',
    label: '需要協助',
    desc: '需要旅伴聯絡或急難救助支援',
    icon: 'sos',
    activeClass: 'border-emergency bg-emergency-container/70 text-on-emergency-container',
    badgeClass: 'bg-emergency-container text-on-emergency-container',
  },
];

const STATUS_META: Record<
  CheckinStatus,
  { label: string; badgeClass: string; icon: string }
> = {
  safe: {
    label: '平安順利',
    badgeClass: 'bg-secondary-container text-on-secondary-container',
    icon: 'check_circle',
  },
  unwell: {
    label: '身體不適',
    badgeClass: 'bg-warning-container text-on-warning-container',
    icon: 'medical_services',
  },
  need_help: {
    label: '需要協助',
    badgeClass: 'bg-emergency-container text-on-emergency-container',
    icon: 'sos',
  },
};

export const DailyCheckinView: React.FC<DailyCheckinViewProps> = ({
  trip,
  primaryFlight,
  userSettings,
  checkins,
  companions,
  onAddCheckin,
  onNavigate,
  onShowToast,
}) => {
  const [status, setStatus] = useState<CheckinStatus>('safe');
  const [location, setLocation] = useState(trip?.currentAddress ?? '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const needsHealthConsent =
    status === 'unwell' && !userSettings.medicalRecordConsent;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) {
      onShowToast('請先至首頁新增一趟旅程，再送出每日回報');
      return;
    }
    if (needsHealthConsent) {
      onShowToast('請先至設定開啟「同意記錄就醫狀況」後再回報身體不適');
      return;
    }
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const trimmedLocation = location.trim() || trip.currentAddress || '';
    const trimmedNote =
      note.trim() ||
      (status === 'safe'
        ? '今日行程平安順利。'
        : status === 'unwell'
        ? '感到些微不適，已先行休息留意狀況。'
        : '目前需要協助，請旅伴或緊急聯絡人聯繫我。');

    setSubmitting(true);
    try {
      await onAddCheckin({
        tripId: trip.id,
        date,
        checkedAt: now.toISOString(),
        status,
        note: trimmedNote,
        location: trimmedLocation,
      });
      setNote('');
    } catch {
      // Error toast is already handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  const sortedCheckins = [...checkins].sort((a, b) =>
    b.checkedAt.localeCompare(a.checkedAt)
  );

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
              每日關懷
            </h1>
            <p className="font-body text-[12px] text-on-surface-variant">
              {trip ? `${trip.destination} · ${formatTripDatesRange(trip)}` : '尚未設定旅程'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="提醒設定"
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors text-[12px] font-medium shrink-0"
        >
          <Icon name="tune" className="text-[18px] text-primary" aria-hidden="true" />
          <span>提醒設定</span>
        </button>
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Summary + Check-in Form */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Trip & Flight Reminder Summary */}
            <section
              aria-label="旅程與提醒摘要"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    目前旅程與時區
                  </span>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-headline text-[18px] font-bold text-on-surface">
                      {trip?.destination || '尚未設定旅程'}
                    </span>
                    <span className="font-mono text-[12px] text-on-surface-variant">
                      {trip?.timezone || '—'}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-medium shrink-0">
                  <Icon name="flight_takeoff" className="text-[14px]" aria-hidden="true" />
                  <span>
                    {primaryFlight ? `${primaryFlight.flightCode} · ${primaryFlight.status}` : '尚未新增航班'}
                  </span>
                </span>
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-[13px] text-on-surface">
                  <Icon name="notifications_active" className="text-[18px] text-primary" aria-hidden="true" />
                  <span>
                    提醒頻率：
                    <strong className="font-semibold">
                      {REMINDER_FREQUENCY_LABELS[userSettings.reminderFrequency]}
                    </strong>
                    {userSettings.reminderFrequency !== 'off' && (
                      <span className="font-mono tabular-nums text-primary ml-1.5">
                        {userSettings.reminderTime}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {companions.slice(0, 3).map((comp) => (
                      <AvatarImg
                        key={comp.id}
                        src={comp.avatarUrl}
                        alt={comp.name}
                        initials={comp.initials}
                        className="w-7 h-7 rounded-full object-cover ring-2 ring-surface"
                      />
                    ))}
                  </div>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    同步通知 {companions.length} 位旅伴
                  </span>
                </div>
              </div>
            </section>

            {/* Check-in Form Card */}
            <section
              aria-label="今日平安回報"
              className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)]"
            >
              <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    今日平安狀態回報
                  </h2>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    點選狀態後送出
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStatus(opt.value)}
                        aria-pressed={active}
                        className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col gap-1.5 ${
                          active
                            ? opt.activeClass
                            : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-secondary'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon name={opt.icon} className="text-[20px]" aria-hidden="true" />
                          <span className="font-title text-[14px] font-semibold">{opt.label}</span>
                        </div>
                        <span className="font-body text-[12px] opacity-85 leading-[17px]">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {needsHealthConsent && (
                  <div
                    role="alert"
                    className="rounded-lg bg-warning-container/60 border border-warning/40 p-3.5 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="flex items-center gap-2 text-[13px] text-on-warning-container font-medium">
                      <Icon name="lock" className="text-[20px]" aria-hidden="true" />
                      <span>尚未開啟「就醫狀況紀錄同意」，請先至設定開啟後再回報身體不適。</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('settings')}
                      className="px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95 shrink-0"
                    >
                      前往設定開啟
                    </button>
                  </div>
                )}

                {!trip && (
                  <div className="rounded-lg bg-surface-container-low border border-outline-variant p-3.5 text-[13px] text-on-surface-variant">
                    目前還沒有旅程，請先至首頁新增旅程後再送出每日關懷回報。
                  </div>
                )}

                {status === 'need_help' && (
                  <div className="rounded-lg bg-emergency-container/60 border border-emergency/30 p-3.5 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-[13px] text-on-emergency-container font-medium">
                      <Icon name="warning" className="text-[20px] text-emergency" aria-hidden="true" />
                      <span>如遇緊急狀況，建議直接撥打海外急難救助。</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('sos')}
                      className="px-3.5 py-2 rounded-md bg-emergency text-on-emergency font-label text-[12px] font-semibold hover:opacity-95 shrink-0"
                    >
                      前往 SOS 緊急救援
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="checkin-location"
                    className="font-label text-[12px] font-medium text-on-surface-variant"
                  >
                    目前所在位置
                  </label>
                  <input
                    id="checkin-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={trip?.currentAddress || '輸入目前所在位置'}
                    className="w-full px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-[14px] text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="checkin-note"
                    className="font-label text-[12px] font-medium text-on-surface-variant"
                  >
                    備註（選填）
                  </label>
                  <textarea
                    id="checkin-note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="例如：已回到飯店休息、今天身體有些微發燒已先看診…"
                    className="w-full px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-[14px] text-on-surface focus:outline-none focus:border-primary resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!trip || needsHealthConsent || submitting}
                  className={`w-full py-3.5 px-4 min-h-[48px] rounded-lg font-label text-[15px] font-semibold transition-opacity hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2 ${
                    status === 'need_help'
                      ? 'bg-emergency text-on-emergency'
                      : 'bg-primary text-on-primary'
                  }`}
                >
                  <Icon name="send" className="text-[20px]" aria-hidden="true" />
                  <span>{submitting ? '儲存中…' : '送出關懷回報'}</span>
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: Check-in History */}
          <section aria-label="近期回報紀錄" className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                近期回報紀錄
              </h2>
              <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                共 {sortedCheckins.length} 筆
              </span>
            </div>

            {sortedCheckins.length === 0 ? (
              <div className="bg-surface rounded-lg p-6 border border-outline-variant text-center text-[13px] text-on-surface-variant">
                目前尚無回報紀錄，送出上方表單即可記錄今日平安狀態。
              </div>
            ) : (
              <div className="bg-surface rounded-lg border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] divide-y divide-outline-variant">
                {sortedCheckins.map((item) => {
                  const meta = STATUS_META[item.status];
                  return (
                    <article key={item.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-medium ${meta.badgeClass}`}
                        >
                          <Icon name={meta.icon} className="text-[14px]" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                          {formatEvidenceTimestamp(item.checkedAt)}
                        </span>
                      </div>
                      <p className="font-body text-[13px] text-on-surface leading-[20px]">
                        {item.note}
                      </p>
                      <div className="flex items-center gap-1 text-[12px] text-on-surface-variant">
                        <Icon name="location_on" className="text-[15px] text-primary" aria-hidden="true" />
                        <span>{item.location}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
