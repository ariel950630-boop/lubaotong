import React, { useRef, useState } from 'react';
import {
  formatEvidenceMeta,
  formatEvidenceTimestamp,
  formatTripDatesRange,
  getClaimProgressStep,
  getClaimStatusBadge,
} from '../data/travelData';
import {
  COVERAGE_CATEGORY_LABELS,
  EVIDENCE_DOC_TYPE_LABELS,
  type AppScreen,
  type ClaimEvent,
  type EvidenceFile,
  type Flight,
  type Trip,
  type UserPolicy,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { Icon } from './Icon';

interface ClaimsViewProps {
  trip: Trip;
  primaryFlight: Flight;
  userPolicy: UserPolicy;
  claimEvents: ClaimEvent[];
  evidenceFiles: EvidenceFile[];
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onAddEvidence: (file: EvidenceFile) => void;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimsView: React.FC<ClaimsViewProps> = ({
  trip,
  primaryFlight,
  userPolicy,
  claimEvents,
  evidenceFiles,
  isAuthenticated,
  onRequestLogin,
  onAddEvidence,
  onNavigate,
  onShowToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<ClaimEvent | null>(null);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceFile | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const nowIso = new Date().toISOString();
      const newEvidence: EvidenceFile = {
        id: `ev-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, '').slice(0, 18) || '新增理賠照片',
        takenAt: nowIso,
        locationName: '已存入收納夾',
        lat: null,
        lng: null,
        uploadedBy: '我',
        incidentId: claimEvents[0]?.incidentId || 'inc-luggage-damage',
        docType: 'other',
        imageUrl: typeof reader.result === 'string' ? reader.result : '',
        alt: file.name,
        fallbackIcon: 'photo_camera',
      };
      onAddEvidence(newEvidence);
      onShowToast(`已新增「${newEvidence.title}」至證據收納夾`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportPackage = () => {
    const summaryText = [
      '=== 旅保通 TravelCare 理賠申請包摘要 ===',
      `保單號碼：${userPolicy.policyNumber}`,
      `承保公司：${userPolicy.insurerDisplay}`,
      `旅遊期間：${formatTripDatesRange(trip)} (${trip.destination} · ${primaryFlight.flightCode})`,
      '',
      '【理賠案件狀態】',
      ...claimEvents.map(
        (ev, idx) =>
          `${idx + 1}. ${ev.title} (${ev.subtitle}) — ${ev.status} · 截止日：${ev.claimDeadline} · 預估：${ev.estimatedAmount}`
      ),
      '',
      `【已彙整證據檔案（共 ${evidenceFiles.length} 份）】`,
      ...evidenceFiles.map(
        (f, idx) =>
          `${idx + 1}. ${f.title} [${EVIDENCE_DOC_TYPE_LABELS[f.docType]}] (${formatEvidenceMeta(f)} · 上傳者：${f.uploadedBy})`
      ),
      '',
      '※ 請連同正本收據與登機證提交至保險公司線上理賠平台。',
    ].join('\n');

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `旅保通理賠申請包_${userPolicy.policyNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(`已匯出理賠申請包（含 ${evidenceFiles.length} 份證據清單）`);
  };

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary">理賠進度與證據</span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px]">
            理賠管理
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sos')}
          aria-label="SOS 緊急救援"
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-emergency text-on-emergency font-label text-[12px] font-semibold shadow-sm hover:opacity-95 shrink-0"
        >
          <span>SOS</span>
        </button>
      </header>

      {/* Main Content */}
      {!isAuthenticated ? (
        <main className="px-4 lg:px-8 flex flex-col gap-5">
          <section
            aria-label="登入以查看理賠與證據"
            className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-lg flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="receipt_long" className="text-[24px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[17px] font-semibold text-on-surface">
                  追蹤理賠進度與證據收納夾
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  登入後即可管理個人理賠事件狀態、申請截止日期、上傳照片憑證與匯出理賠申請包。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onRequestLogin('登入後即可查看理賠進度與證據收納夾。')}
                className="flex-1 min-w-[160px] py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
              >
                登入以查看
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai-chat')}
                className="py-3 px-4 min-h-[46px] rounded-lg bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
              >
                先問 AI 理賠條件
              </button>
            </div>
          </section>
        </main>
      ) : (
      <>
      <main className="px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Claim Event Cards */}
        <section aria-label="理賠事件列表" className="lg:col-span-5 flex flex-col gap-4">
          {claimEvents.map((ev) => {
            const badge = getClaimStatusBadge(ev);
            const step = getClaimProgressStep(ev.status);
            const isRejected = ev.status === '拒賠';

            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEvent(ev)}
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary transition-colors flex flex-col gap-3"
              >
                <header className="flex items-start justify-between gap-2 w-full">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <Icon name={ev.icon} className="text-[20px]" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-title text-[16px] font-semibold text-on-surface">
                        {ev.title}
                      </h2>
                      <p className="font-body text-[12px] text-on-surface-variant">{ev.subtitle}</p>
                    </div>
                  </div>
                  <span
                    role="status"
                    className={`px-2.5 py-1 rounded-full font-label text-[11px] font-medium tabular-nums shrink-0 ${
                      badge.variant === 'warning'
                        ? 'bg-warning-container text-on-warning-container'
                        : badge.variant === 'emergency'
                          ? 'bg-emergency-container text-on-emergency-container'
                          : badge.variant === 'neutral'
                            ? 'bg-surface-container text-on-surface-variant'
                            : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {badge.label}
                  </span>
                </header>

                {/* 進度條：已送件 → 審核中 → 已核付 / 拒賠 */}
                <div className="flex flex-col gap-2 pt-2 w-full">
                  <div className="grid grid-cols-3 gap-1 items-center">
                    <div
                      className={`h-2 rounded-full ${step >= 1 ? 'bg-secondary' : 'bg-surface-container-high'}`}
                    />
                    <div
                      className={`h-2 rounded-full ${
                        isRejected
                          ? 'bg-emergency'
                          : step >= 2
                            ? 'bg-secondary'
                            : 'bg-surface-container-high'
                      }`}
                    />
                    <div
                      className={`h-2 rounded-full ${
                        isRejected
                          ? 'bg-emergency/30'
                          : step >= 3
                            ? 'bg-secondary'
                            : 'bg-surface-container-high'
                      }`}
                    />
                  </div>
                  <div className="grid grid-cols-3 text-center font-label text-[11px] font-medium">
                    <span className={step >= 1 ? 'text-primary' : 'text-on-surface-variant'}>
                      {ev.status === '準備中' ? '準備中' : '已送件'}
                    </span>
                    <span
                      className={
                        isRejected
                          ? 'text-emergency'
                          : step >= 2
                            ? 'text-primary'
                            : 'text-on-surface-variant'
                      }
                    >
                      {isRejected ? '已結案' : '審核中'}
                    </span>
                    <span
                      className={
                        isRejected
                          ? 'text-emergency'
                          : step >= 3
                            ? 'text-primary'
                            : 'text-on-surface-variant'
                      }
                    >
                      {isRejected ? '拒賠' : '已核付'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onNavigate('claim-prep')}
            className="w-full py-3 px-4 rounded-lg bg-surface-container-low border border-outline-variant text-primary font-label text-[13px] font-semibold hover:bg-surface-container transition-colors flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Icon name="fact_check" className="text-[18px]" />
              <span>查看機場取證步驟檢查表</span>
            </span>
            <Icon name="chevron_right" className="text-[18px]" />
          </button>
        </section>

        {/* Right Column: Evidence Folder & Export */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <section aria-label="證據收納夾" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">證據收納夾</h2>
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                共 {evidenceFiles.length} 份檔案
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {evidenceFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setPreviewEvidence(file)}
                  className="text-left bg-surface rounded-lg overflow-hidden border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary transition-colors flex flex-col"
                >
                  <ResilientImage
                    src={file.imageUrl}
                    alt={file.alt}
                    fallbackIcon={file.fallbackIcon}
                    fallbackTitle={file.title}
                    className="w-full h-28 object-cover"
                  />
                  <div className="p-3 flex flex-col gap-0.5">
                    <span className="font-label text-[12px] font-medium text-on-surface truncate">
                      {file.title}
                    </span>
                    <span className="font-body text-[11px] text-on-surface-variant tabular-nums truncate">
                      {formatEvidenceMeta(file)}
                    </span>
                  </div>
                </button>
              ))}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border-2 border-dashed border-outline-variant bg-surface-container-low flex flex-col items-center justify-center gap-1 p-4 text-primary hover:bg-surface-container transition-colors min-h-[168px]"
              >
                <Icon name="add_a_photo" className="text-[28px]" aria-hidden="true" />
                <span className="font-label text-[12px] font-medium">新增證據照片</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </section>

          <button
            type="button"
            onClick={handleExportPackage}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform duration-150"
          >
            <Icon name="folder_zip" className="text-[20px]" aria-hidden="true" />
            <span>匯出理賠申請包</span>
          </button>
        </div>
      </main>

      {/* Claim Event Detail Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedEvent.title}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                {selectedEvent.title}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="關閉案件詳情"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-lg bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">保障類別</span>
                <span className="font-medium text-on-surface">
                  {COVERAGE_CATEGORY_LABELS[selectedEvent.category]}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">案件說明</span>
                <span className="font-medium text-on-surface">{selectedEvent.subtitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">案件狀態</span>
                <span className="font-semibold text-primary">{selectedEvent.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">申請截止日</span>
                <span className="font-mono font-medium text-on-surface tabular-nums">
                  {selectedEvent.claimDeadline}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">理賠額度</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {selectedEvent.estimatedAmount}
                </span>
              </div>
              {selectedEvent.reviewNote && (
                <div className="pt-2 border-t border-outline-variant text-[12px] text-on-surface-variant">
                  備註：{selectedEvent.reviewNote}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedEvent(null);
                onNavigate('ai-chat');
              }}
              className="w-full py-3 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold"
            >
              詢問此案件理賠問題
            </button>
          </div>
        </div>
      )}

      {/* Evidence Preview Modal */}
      {previewEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewEvidence.title}
          className="fixed inset-0 z-50 bg-on-surface/55 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-[10px] border border-outline-variant overflow-hidden shadow-[0_6px_20px_rgba(31,45,34,0.10)] flex flex-col">
            <ResilientImage
              src={previewEvidence.imageUrl}
              alt={previewEvidence.alt}
              fallbackIcon={previewEvidence.fallbackIcon}
              fallbackTitle={previewEvidence.title}
              className="w-full max-h-[48vh] object-contain bg-surface-container"
            />
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    {previewEvidence.title}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant tabular-nums">
                    {formatEvidenceMeta(previewEvidence)}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-medium shrink-0">
                  {EVIDENCE_DOC_TYPE_LABELS[previewEvidence.docType]}
                </span>
              </div>

              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 grid grid-cols-2 gap-2 text-[11px] text-on-surface-variant">
                <div>
                  <span>拍攝時間：</span>
                  <span className="text-on-surface font-medium tabular-nums">
                    {formatEvidenceTimestamp(previewEvidence.takenAt)}
                  </span>
                </div>
                <div>
                  <span>上傳者：</span>
                  <span className="text-on-surface font-medium">{previewEvidence.uploadedBy}</span>
                </div>
                <div>
                  <span>座標：</span>
                  <span className="text-on-surface font-mono tabular-nums">
                    {previewEvidence.lat !== null && previewEvidence.lng !== null
                      ? `${previewEvidence.lat.toFixed(4)}, ${previewEvidence.lng.toFixed(4)}`
                      : '未記錄'}
                  </span>
                </div>
                <div>
                  <span>關聯事件：</span>
                  <span className="text-on-surface font-mono truncate">
                    {previewEvidence.incidentId}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewEvidence(null)}
                className="w-full py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
