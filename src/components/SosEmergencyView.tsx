import React, { useState } from 'react';
import {
  EMBASSY_INFO,
  EMERGENCY_CONTACTS,
  OFFLINE_HOSPITALS,
  PHRASE_CARDS,
} from '../data/travelData';
import type { AppScreen, Trip, UserPolicy } from '../types';
import { Icon } from './Icon';

interface SosEmergencyViewProps {
  trip: Trip | null;
  userPolicy: UserPolicy | null;
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onBack: () => void;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

const GENERIC_EMERGENCY_NUMBERS = [
  { label: '日本報警電話', phone: '110', desc: '交通事故、失竊或危急狀況' },
  { label: '日本救護車／消防', phone: '119', desc: '急病送醫或火災救援' },
  { label: '旅外國人急難救助', phone: '+886-800-085-095', desc: '外交部全球免付費專線' },
];

export const SosEmergencyView: React.FC<SosEmergencyViewProps> = ({
  trip,
  userPolicy,
  isAuthenticated,
  onRequestLogin,
  onBack,
  onShowToast,
}) => {
  const [address, setAddress] = useState(trip?.currentAddress ?? '');
  const [coords, setCoords] = useState(trip?.coordinates ?? '');
  const [activeSheet, setActiveSheet] = useState<
    null | 'call' | 'share' | 'hospitals' | 'embassy' | 'phrases'
  >(null);
  const [phraseFilter, setPhraseFilter] = useState<'全部' | '就醫溝通' | '機場與報案'>('全部');

  const handleCopyLocation = async () => {
    const text = isAuthenticated
      ? `${address} (${coords})${userPolicy?.policyNumber ? `｜保單號：${userPolicy.policyNumber}` : ''}`
      : `${address} (${coords})`;
    try {
      await navigator.clipboard.writeText(text);
      onShowToast(
        isAuthenticated ? '已複製目前位置與保單號碼' : '已複製目前位置資訊'
      );
    } catch {
      onShowToast('已複製目前位置資訊');
    }
  };

  const handleRefreshGps = () => {
    if (!navigator.geolocation) {
      onShowToast('目前裝置不支援 GPS 定位，已保留離線座標');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        setCoords(`${lat}° N, ${lng}° E`);
        setAddress('已取得即時 GPS 定位座標');
        onShowToast('已更新目前 GPS 座標');
      },
      () => {
        onShowToast('定位權限未開啟，持續顯示最後同步位置');
      },
      { timeout: 5000 }
    );
  };

  const handleSpeakJapanese = (jaText: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(jaText);
      utter.lang = 'ja-JP';
      utter.rate = 0.9;
      window.speechSynthesis.speak(utter);
    } else {
      onShowToast('請直接向對方出示下方日文或英文語句');
    }
  };

  const filteredPhrases =
    phraseFilter === '全部'
      ? PHRASE_CARDS
      : PHRASE_CARDS.filter((p) => p.category === phraseFilter);

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回首頁"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
          SOS 緊急救援
        </h1>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 flex flex-col gap-5">
        {/* 最上方超大紅色圓角按鈕 */}
        <button
          type="button"
          onClick={() => setActiveSheet('call')}
          className="w-full py-5 px-4 rounded-lg bg-emergency text-on-emergency shadow-[0_2px_6px_rgba(31,45,34,0.06)] flex items-center justify-center gap-3 hover:opacity-95 active:scale-[0.98] transition-transform duration-150"
        >
          <Icon name="call" className="text-[28px]" aria-hidden="true" />
          <span className="font-headline text-[18px] font-bold">
            撥打 24 小時海外急難救助
          </span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Policy & Location */}
          <section
            aria-label="保單與位置資訊"
            className="lg:col-span-6 bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4"
          >
            {isAuthenticated ? (
              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    保單號碼
                  </span>
                  <span className="font-mono text-[18px] font-medium text-on-surface tabular-nums">
                    {userPolicy?.policyNumber || '尚未新增保單'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    保險公司
                  </span>
                  <span className="font-headline text-[18px] font-bold text-on-surface">
                    {userPolicy?.insurerDisplay || '—'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    通用緊急救援電話
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestLogin('登入後即可在此顯示你的個人保單號碼與保險公司救援專線。')
                    }
                    className="text-[12px] font-medium text-primary hover:underline"
                  >
                    登入顯示保單號
                  </button>
                </div>
                <div className="flex flex-col divide-y divide-outline-variant rounded-md bg-surface-container-low border border-outline-variant px-3">
                  {GENERIC_EMERGENCY_NUMBERS.map((item) => (
                    <div
                      key={item.phone}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-col">
                        <span className="text-[13px] font-semibold text-on-surface">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-on-surface-variant">{item.desc}</span>
                      </div>
                      <a
                        href={`tel:${item.phone.replace(/\s+/g, '')}`}
                        className="font-mono text-[13px] font-semibold text-emergency tabular-nums hover:underline shrink-0"
                      >
                        {item.phone}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-outline-variant flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    目前位置
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshGps}
                    className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-0.5"
                  >
                    <Icon name="my_location" className="text-[14px]" />
                    <span>更新 GPS</span>
                  </button>
                </div>
                <p className="font-title text-[16px] font-semibold text-on-surface text-pretty">
                  {address}
                </p>
                <span className="font-mono text-[13px] font-medium text-primary tabular-nums">
                  {coords}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLocation()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors"
                >
                  <Icon name="content_copy" className="text-[18px]" aria-hidden="true" />
                  <span>複製位置</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSheet('share')}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[12px] font-medium hover:opacity-95 transition-opacity"
                >
                  <Icon name="share_location" className="text-[18px]" aria-hidden="true" />
                  <span>傳送位置給緊急聯絡人</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: Contacts + Offline Resources + Phrasebook */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* 緊急聯絡人列表 */}
            <section aria-label="緊急聯絡人" className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  緊急聯絡人
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-medium">
                  與同行者共用
                </span>
              </div>

              <div className="bg-surface rounded-lg border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] divide-y divide-outline-variant">
                {EMERGENCY_CONTACTS.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {c.title}
                      </span>
                      <span className="font-mono text-[13px] font-medium text-on-surface-variant tabular-nums">
                        {c.phone}
                      </span>
                    </div>
                    <a
                      href={`tel:${c.phone.replace(/\s+/g, '')}`}
                      onClick={() => onShowToast(`準備撥打給 ${c.title}`)}
                      aria-label={`撥打給${c.title}`}
                      className="w-11 h-11 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0 hover:bg-secondary-container transition-colors"
                    >
                      <Icon name="call" className="text-[20px]" aria-hidden="true" />
                    </a>
                  </div>
                ))}
              </div>
            </section>

            {/* 附近醫院、駐外館處兩個入口 */}
            <section aria-label="離線救援資源" className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveSheet('hospitals')}
                className="text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-2 hover:border-secondary transition-colors"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
                    <Icon name="local_hospital" className="text-[22px]" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-[11px] font-medium">
                    可離線使用
                  </span>
                </div>
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  附近醫院
                </span>
                <span className="font-body text-[12px] text-on-surface-variant">
                  含中文門診資訊
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('embassy')}
                className="text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-2 hover:border-secondary transition-colors"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center">
                    <Icon name="account_balance" className="text-[22px]" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-[11px] font-medium">
                    可離線使用
                  </span>
                </div>
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  駐外館處
                </span>
                <span className="font-body text-[12px] text-on-surface-variant">
                  台北駐日經濟文化代表處
                </span>
              </button>
            </section>

            {/* 最下方多語溝通卡入口 */}
            <button
              type="button"
              onClick={() => setActiveSheet('phrases')}
              className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <Icon name="translate" className="text-[22px]" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    多語溝通卡
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    日文 / 英文就醫與報案常用句
                  </span>
                </div>
              </div>
              <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>

      {/* SOS Call Sheet */}
      {activeSheet === 'call' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="24 小時海外急難救助"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-emergency">
                24 小時海外急難救助專線
              </h2>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            {isAuthenticated ? (
              <>
                <p className="text-[13px] text-on-surface-variant">
                  通話接通後，請向專員報出您的保單號碼與目前位置：
                </p>
                <div className="rounded-lg bg-emergency-container/60 border border-emergency/30 p-4 flex flex-col gap-1.5">
                  <span className="text-[11px] text-on-emergency-container font-medium">
                    {userPolicy?.insurerName || '保險公司'}海外急難救助專線
                  </span>
                  <span className="font-mono text-[20px] font-bold text-emergency tabular-nums">
                    {userPolicy?.emergencyHotline || '尚未設定專線'}
                  </span>
                  <span className="font-mono text-[13px] text-on-surface tabular-nums">
                    保單號：{userPolicy?.policyNumber || '尚未新增'}
                  </span>
                </div>
                {userPolicy?.emergencyHotline && (
                  <a
                    href={`tel:${userPolicy.emergencyHotline}`}
                    onClick={() => {
                      setActiveSheet(null);
                      onShowToast('正在啟動緊急救助通話');
                    }}
                    className="w-full py-3.5 rounded-lg bg-emergency text-on-emergency font-label text-[15px] font-semibold text-center flex items-center justify-center gap-2 hover:opacity-95"
                  >
                    <Icon name="call" className="text-[20px]" />
                    <span>立即撥打 {userPolicy.emergencyHotline}</span>
                  </a>
                )}
              </>
            ) : (
              <>
                <p className="text-[13px] text-on-surface-variant">
                  未登入時仍可直接撥打以下通用緊急救援電話：
                </p>
                <div className="flex flex-col gap-2">
                  {GENERIC_EMERGENCY_NUMBERS.map((item) => (
                    <a
                      key={item.phone}
                      href={`tel:${item.phone}`}
                      onClick={() => {
                        setActiveSheet(null);
                        onShowToast(`準備撥打 ${item.label}`);
                      }}
                      className="rounded-lg bg-emergency-container/60 border border-emergency/30 p-3.5 flex items-center justify-between gap-2 hover:bg-emergency-container"
                    >
                      <div className="flex flex-col">
                        <span className="text-[13px] font-semibold text-on-surface">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-on-emergency-container">
                          {item.desc}
                        </span>
                      </div>
                      <span className="font-mono text-[15px] font-bold text-emergency tabular-nums">
                        {item.phone}
                      </span>
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Share Location Sheet */}
      {activeSheet === 'share' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="傳送位置給緊急聯絡人"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                傳送位置給緊急聯絡人
              </h2>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 text-[13px] text-on-surface">
              {isAuthenticated
                ? `位置訊息：「我目前在 ${address}（${coords}）${userPolicy?.policyNumber ? `，保單號 ${userPolicy.policyNumber}` : ''}。」`
                : `位置訊息：「我目前在 ${address}（${coords}）。」`}
            </div>
            <div className="flex flex-col gap-2">
              {EMERGENCY_CONTACTS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveSheet(null);
                    onShowToast(
                      isAuthenticated
                        ? `已將目前位置與保單號傳送給 ${c.title}`
                        : `已將目前位置傳送給 ${c.title}`
                    );
                  }}
                  className="w-full p-3.5 rounded-lg bg-primary-container text-on-primary-container font-label text-[14px] font-semibold flex items-center justify-between hover:bg-secondary-container transition-colors"
                >
                  <span>傳送給 {c.title}</span>
                  <Icon name="send" className="text-[20px]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Offline Hospitals Sheet */}
      {activeSheet === 'hospitals' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="附近離線醫院資訊"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-lg bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[18px] font-bold text-on-surface">
                  東京附近支援外語／中文醫院
                </h2>
                <p className="text-[12px] text-primary">已快取離線資料 · 無網路也可撥打</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant">
              {OFFLINE_HOSPITALS.map((h) => (
                <div key={h.name} className="py-3.5 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      {h.name}
                    </h3>
                    <a
                      href={`tel:${h.phone.replace(/\s+/g, '')}`}
                      className="px-3 py-1.5 rounded-full bg-primary-container text-primary font-mono text-[12px] font-medium shrink-0"
                    >
                      {h.phone}
                    </a>
                  </div>
                  <p className="text-[12px] text-on-surface-variant">{h.area}</p>
                  <p className="text-[12px] text-primary font-medium">
                    {h.support} · {h.hours}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Embassy Sheet */}
      {activeSheet === 'embassy' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="駐外館處資訊"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                {EMBASSY_INFO.officeName}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-lg bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2 text-[13px]">
              <div>
                <span className="text-on-surface-variant text-[11px]">地址</span>
                <p className="font-semibold text-on-surface">{EMBASSY_INFO.address}</p>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px]">代表處總機</span>
                <p className="font-mono font-medium text-on-surface tabular-nums">
                  {EMBASSY_INFO.phone}
                </p>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px]">受理時間</span>
                <p className="text-on-surface">{EMBASSY_INFO.hours}</p>
              </div>
            </div>
            <div className="rounded-lg bg-emergency-container/60 border border-emergency/30 p-4 flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-on-emergency-container">
                {EMBASSY_INFO.emergencyDesc}
              </span>
              <a
                href={`tel:${EMBASSY_INFO.emergencyHotline.replace(/\s+/g, '')}`}
                className="w-full py-3 rounded-md bg-emergency text-on-emergency font-mono text-[15px] font-semibold text-center"
              >
                撥打急難救助 {EMBASSY_INFO.emergencyHotline}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Multilingual Phrasebook Sheet */}
      {activeSheet === 'phrases' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="多語溝通卡"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-lg bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[18px] font-bold text-on-surface">多語溝通卡</h2>
                <p className="text-[12px] text-on-surface-variant">
                  可離線出示給日本醫護、航空公司或警局人員
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {(['全部', '就醫溝通', '機場與報案'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPhraseFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors ${
                    phraseFilter === cat
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              {filteredPhrases.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-primary">{p.category}</span>
                    <button
                      type="button"
                      onClick={() => handleSpeakJapanese(p.ja)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-primary text-[11px] font-medium hover:bg-secondary-container"
                    >
                      <Icon name="volume_up" className="text-[15px]" />
                      <span>日文發音</span>
                    </button>
                  </div>
                  <p className="text-[14px] font-semibold text-on-surface">{p.zh}</p>
                  <p className="text-[15px] font-medium text-primary bg-surface p-2.5 rounded-md border border-outline-variant">
                    {p.ja}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">{p.en}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
