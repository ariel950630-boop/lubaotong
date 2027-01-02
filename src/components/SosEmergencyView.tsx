import React, { useState } from 'react';
import {
  EMBASSY_INFO,
  OFFLINE_HOSPITALS,
  PHRASE_CARDS,
} from '../data/travelData';
import type { AppScreen, DbEmergencyContact, Trip, UserPolicy } from '../types';
import { Icon } from './Icon';

interface SosEmergencyViewProps {
  trip: Trip | null;
  userPolicy: UserPolicy | null;
  emergencyContacts: DbEmergencyContact[];
  onAddEmergencyContact: (input: {
    name: string;
    phone: string;
    relation?: string;
  }) => Promise<void>;
  onDeleteEmergencyContact: (contactId: string) => Promise<void>;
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
  emergencyContacts,
  onAddEmergencyContact,
  onDeleteEmergencyContact,
  isAuthenticated,
  onRequestLogin,
  onBack,
  onNavigate,
  onShowToast,
}) => {
  const [gpsCoords, setGpsCoords] = useState<{ lat: string; lng: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationFallbackNote, setLocationFallbackNote] = useState<string | null>(null);
  const [shareText, setShareText] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<
    null | 'call' | 'share' | 'hospitals' | 'embassy' | 'phrases' | 'add-contact'
  >(null);
  const [phraseFilter, setPhraseFilter] = useState<'全部' | '就醫溝通' | '機場與報案'>('全部');

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const tripAddress = trip?.currentAddress?.trim() || '';

  const resolveLocationPayload = async (): Promise<{
    text: string;
    usedFallbackAddress: boolean;
  } | null> => {
    setLocating(true);
    setLocationFallbackNote(null);

    const getPosition = (): Promise<GeolocationPosition> =>
      new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('不支援定位'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 8000,
          enableHighAccuracy: true,
        });
      });

    try {
      const pos = await getPosition();
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      setGpsCoords({ lat, lng });
      const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
      const policySuffix =
        isAuthenticated && userPolicy?.policyNumber
          ? `\n保單號：${userPolicy.policyNumber}`
          : '';
      return {
        text: `我目前的位置：${lat}, ${lng}\nGoogle 地圖：${mapsUrl}${policySuffix}`,
        usedFallbackAddress: false,
      };
    } catch {
      if (tripAddress) {
        setLocationFallbackNote('這是你填寫的住宿地址，不是即時定位');
        const policySuffix =
          isAuthenticated && userPolicy?.policyNumber
            ? `\n保單號：${userPolicy.policyNumber}`
            : '';
        return {
          text: `我填寫的住宿地址：${tripAddress}（註：這是你填寫的住宿地址，不是即時定位）${policySuffix}`,
          usedFallbackAddress: true,
        };
      }
      onShowToast('無法取得位置，請開啟定位權限');
      return null;
    } finally {
      setLocating(false);
    }
  };

  const handleCopyLocation = async () => {
    const result = await resolveLocationPayload();
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      onShowToast(
        result.usedFallbackAddress
          ? '已複製住宿地址（這是你填寫的住宿地址，不是即時定位）'
          : '已複製即時 GPS 位置與 Google 地圖連結'
      );
    } catch {
      onShowToast('無法寫入剪貼簿，請手動複製畫面上的位置');
    }
  };

  const handleRefreshGps = async () => {
    const result = await resolveLocationPayload();
    if (!result) return;
    onShowToast(
      result.usedFallbackAddress
        ? '無法取得即時定位，改顯示你填寫的住宿地址（不是即時定位）'
        : '已更新目前 GPS 座標'
    );
  };

  const handleShareLocation = async () => {
    const result = await resolveLocationPayload();
    if (!result) return;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: '旅保通 SOS 位置分享',
          text: result.text,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // Fall through to SMS fallback if share failed
      }
    }

    setShareText(result.text);
    setActiveSheet('share');
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!contactName.trim() || !contactPhone.trim()) {
      setContactError('請填寫聯絡人姓名與電話');
      return;
    }
    setSavingContact(true);
    try {
      await onAddEmergencyContact({
        name: contactName.trim(),
        phone: contactPhone.trim(),
        relation: contactRelation.trim() || undefined,
      });
      setContactName('');
      setContactPhone('');
      setContactRelation('');
      setActiveSheet(null);
    } catch (err) {
      setContactError(err instanceof Error ? err.message : '新增緊急聯絡人失敗');
    } finally {
      setSavingContact(false);
    }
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

  const isJapanTrip = Boolean(
    trip?.destination &&
      [
        '日本',
        '東京',
        '大阪',
        '京都',
        '沖繩',
        '北海道',
        '札幌',
        '福岡',
        '名古屋',
        '成田',
        '羽田',
        '關西',
      ].some((kw) => trip.destination.includes(kw))
  );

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
                    disabled={locating}
                    onClick={() => void handleRefreshGps()}
                    className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-0.5 disabled:opacity-60"
                  >
                    <Icon name="my_location" className="text-[14px]" />
                    <span>{locating ? '定位中…' : '更新 GPS'}</span>
                  </button>
                </div>
                {gpsCoords ? (
                  <>
                    <p className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {gpsCoords.lat}, {gpsCoords.lng}
                    </p>
                    <a
                      href={`https://maps.google.com/?q=${gpsCoords.lat},${gpsCoords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[12px] text-primary hover:underline break-all"
                    >
                      https://maps.google.com/?q={gpsCoords.lat},{gpsCoords.lng}
                    </a>
                  </>
                ) : tripAddress ? (
                  <>
                    <p className="font-title text-[16px] font-semibold text-on-surface text-pretty">
                      {tripAddress}
                    </p>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {locationFallbackNote || '這是你填寫的住宿地址，不是即時定位'}
                    </span>
                  </>
                ) : (
                  <p className="font-body text-[14px] text-on-surface-variant">
                    尚未取得位置
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={locating}
                  onClick={() => void handleCopyLocation()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors disabled:opacity-60"
                >
                  <Icon name="content_copy" className="text-[18px]" aria-hidden="true" />
                  <span>{locating ? '定位中…' : '複製位置'}</span>
                </button>
                <button
                  type="button"
                  disabled={locating}
                  onClick={() => void handleShareLocation()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[12px] font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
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
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  緊急聯絡人
                </h2>
                {isAuthenticated && trip && (
                  <button
                    type="button"
                    onClick={() => {
                      setContactError(null);
                      setActiveSheet('add-contact');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container"
                  >
                    <Icon name="add" className="text-[16px]" aria-hidden="true" />
                    <span>新增聯絡人</span>
                  </button>
                )}
              </div>

              {!isAuthenticated ? (
                <div className="bg-surface rounded-lg border border-outline-variant p-5 flex items-center justify-between gap-3">
                  <span className="font-body text-[13px] text-on-surface-variant">
                    登入後可以設定緊急聯絡人
                  </span>
                  <button
                    type="button"
                    onClick={() => onRequestLogin('登入後即可設定這趟旅程的緊急聯絡人。')}
                    className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold shrink-0"
                  >
                    登入
                  </button>
                </div>
              ) : !trip ? (
                <div className="bg-surface rounded-lg border border-outline-variant p-5 flex items-center justify-between gap-3">
                  <span className="font-body text-[13px] text-on-surface-variant">
                    先建立行程，就能設定這趟旅程的緊急聯絡人
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="px-3.5 py-2 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold shrink-0"
                  >
                    前往首頁
                  </button>
                </div>
              ) : emergencyContacts.length === 0 ? (
                <div className="bg-surface rounded-lg border border-outline-variant p-5 text-[13px] text-on-surface-variant">
                  這趟旅程尚未設定緊急聯絡人，點擊右上方「新增聯絡人」加入親友或同行者電話。
                </div>
              ) : (
                <div className="bg-surface rounded-lg border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] divide-y divide-outline-variant">
                  {emergencyContacts.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {c.name}
                          </span>
                          {c.relation && (
                            <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] text-on-surface-variant">
                              {c.relation}
                            </span>
                          )}
                        </div>
                        <a
                          href={`tel:${c.phone.replace(/\s+/g, '')}`}
                          className="font-mono text-[13px] font-medium text-primary hover:underline tabular-nums"
                        >
                          {c.phone}
                        </a>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`tel:${c.phone.replace(/\s+/g, '')}`}
                          aria-label={`撥打給${c.name}`}
                          className="w-10 h-10 rounded-full bg-primary-container text-primary flex items-center justify-center hover:bg-secondary-container transition-colors"
                        >
                          <Icon name="call" className="text-[20px]" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void onDeleteEmergencyContact(c.id)}
                          aria-label={`刪除 ${c.name}`}
                          className="w-10 h-10 rounded-full hover:bg-emergency-container/50 text-on-surface-variant hover:text-emergency flex items-center justify-center transition-colors"
                        >
                          <Icon name="delete" className="text-[19px]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 附近醫院、駐外館處 或 外交部急難救助 */}
            {isJapanTrip ? (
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
            ) : (
              <section
                aria-label="外交部旅外國人急難救助"
                className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="public" className="text-[22px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      外交部旅外國人急難救助
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      全球免付費專線與駐外館處查詢
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <a
                    href="tel:+886800085095"
                    className="flex-1 py-2.5 px-3 rounded-md bg-emergency text-on-emergency font-label text-[13px] font-semibold text-center inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                  >
                    <Icon name="call" className="text-[18px]" aria-hidden="true" />
                    <span>急難救助專線 +886-800-085-095</span>
                  </a>
                  <a
                    href="https://www.boca.gov.tw/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold text-center inline-flex items-center justify-center gap-1 hover:bg-surface-container-high"
                  >
                    <span>外交部領事事務局</span>
                    <Icon name="open_in_new" className="text-[16px]" aria-hidden="true" />
                  </a>
                </div>
              </section>
            )}

            {/* 最下方多語溝通卡入口（僅日本目的地顯示） */}
            {isJapanTrip && (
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
            )}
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
                    {userPolicy?.emergencyHotline || '請查看保單上的 24 小時救援專線'}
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

      {/* Share Location SMS Fallback Sheet */}
      {activeSheet === 'share' && shareText && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="傳送位置給緊急聯絡人"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                透過簡訊傳送目前位置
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
            <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 text-[12px] text-on-surface whitespace-pre-line">
              {shareText}
            </div>
            <div className="flex flex-col gap-2">
              {emergencyContacts.length > 0 ? (
                emergencyContacts.map((c) => (
                  <a
                    key={c.id}
                    href={`sms:${c.phone.replace(/\s+/g, '')}?body=${encodeURIComponent(shareText)}`}
                    onClick={() => setActiveSheet(null)}
                    className="w-full p-3.5 rounded-lg bg-primary-container text-on-primary-container font-label text-[14px] font-semibold flex items-center justify-between hover:bg-secondary-container transition-colors"
                  >
                    <span>
                      開啟簡訊傳給 {c.name}（{c.phone}）
                    </span>
                    <Icon name="sms" className="text-[20px]" />
                  </a>
                ))
              ) : (
                <a
                  href={`sms:?body=${encodeURIComponent(shareText)}`}
                  onClick={() => setActiveSheet(null)}
                  className="w-full p-3.5 rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold flex items-center justify-between hover:opacity-95 transition-opacity"
                >
                  <span>開啟簡訊 App 傳送位置</span>
                  <Icon name="sms" className="text-[20px]" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Emergency Contact Sheet */}
      {activeSheet === 'add-contact' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增緊急聯絡人"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSaveContact(e)}
            className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                新增緊急聯絡人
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
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                姓名
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="例如：林媽媽"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                電話號碼
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="例如：+886912345678"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                關係（選填）
              </label>
              <input
                type="text"
                value={contactRelation}
                onChange={(e) => setContactRelation(e.target.value)}
                placeholder="例如：母親、配偶、同行旅伴"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            {contactError && <p className="text-[12px] text-emergency">{contactError}</p>}
            <button
              type="submit"
              disabled={savingContact}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {savingContact ? '儲存中…' : '新增聯絡人'}
            </button>
          </form>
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
