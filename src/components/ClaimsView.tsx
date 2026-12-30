import React, { useMemo, useRef, useState } from 'react';
import {
  formatEvidenceTimestamp,
  formatTripDatesRange,
} from '../data/travelData';
import type {
  AppScreen,
  ClaimStatus,
  CreateIncidentInput,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
  Flight,
  PolicyCatalogData,
  Trip,
  UserPolicy,
} from '../types';
import { Icon } from './Icon';

const CLAIM_STATUS_OPTIONS: ClaimStatus[] = ['準備中', '已送件', '審核中', '已核付', '拒賠'];

function getIncidentBadge(status: ClaimStatus): { label: string; className: string } {
  switch (status) {
    case '已核付':
      return { label: '已核付', className: 'bg-secondary-container text-on-secondary-container' };
    case '拒賠':
      return { label: '拒賠', className: 'bg-emergency-container text-on-emergency-container' };
    case '已送件':
    case '審核中':
      return { label: status, className: 'bg-warning-container text-on-warning-container' };
    case '準備中':
    default:
      return { label: '準備中', className: 'bg-surface-container text-on-surface-variant' };
  }
}

interface ClaimsViewProps {
  trip: Trip | null;
  flights: Flight[];
  primaryFlight: Flight | null;
  userPolicy: UserPolicy | null;
  userPolicies: UserPolicy[];
  policyCatalog: PolicyCatalogData | null;
  incidents: DbIncident[];
  checklistItems: DbIncidentChecklistItem[];
  evidenceFiles: DbEvidenceRow[];
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onCreateIncident: (input: CreateIncidentInput) => Promise<DbIncident>;
  onUpdateIncidentStatus: (incidentId: string, status: ClaimStatus) => Promise<void>;
  onUploadEvidence: (params: {
    file: File;
    incidentId: string;
    docType: string;
    checklistId?: string;
  }) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimsView: React.FC<ClaimsViewProps> = ({
  trip,
  flights,
  primaryFlight,
  userPolicy,
  userPolicies,
  policyCatalog,
  incidents,
  checklistItems,
  evidenceFiles,
  isAuthenticated,
  onRequestLogin,
  onCreateIncident,
  onUpdateIncidentStatus,
  onUploadEvidence,
  onNavigate,
  onShowToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [previewEvidence, setPreviewEvidence] = useState<DbEvidenceRow | null>(null);
  const [uploading, setUploading] = useState(false);

  const [showAddIncident, setShowAddIncident] = useState(false);
  const [formPolicyId, setFormPolicyId] = useState('');
  const [formFlightId, setFormFlightId] = useState('');
  const [formItem, setFormItem] = useState('班機延誤');
  const [formOccurredAt, setFormOccurredAt] = useState('');
  const [formDelayHours, setFormDelayHours] = useState('');
  const [savingIncident, setSavingIncident] = useState(false);
  const [incidentFormError, setIncidentFormError] = useState<string | null>(null);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? null,
    [incidents, selectedIncidentId]
  );

  // Suggest coverage items from the selected user policy (if linked to a catalog product)
  const suggestedItems = useMemo(() => {
    const selectedUp = userPolicies.find((up) => up.id === formPolicyId) ?? userPolicy;
    const matchedPolicy = policyCatalog?.policies.find(
      (p) => p.tii_product_id === selectedUp?.planId
    );
    const items = (matchedPolicy?.coverages ?? []).map((c) => c.item).filter(Boolean);
    return Array.from(new Set(items));
  }, [formPolicyId, policyCatalog?.policies, userPolicies, userPolicy]);

  const openAddIncidentModal = () => {
    setIncidentFormError(null);
    setFormPolicyId(userPolicy?.id ?? '');
    setFormFlightId(primaryFlight?.id ?? '');
    setFormOccurredAt(new Date().toISOString().slice(0, 10));
    setFormDelayHours('');
    setShowAddIncident(true);
  };

  const handleSaveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formItem.trim() || !formOccurredAt) {
      setIncidentFormError('請填寫事故類型與發生日期');
      return;
    }
    const chosenPolicy = userPolicies.find((up) => up.id === formPolicyId) ?? null;
    const matchedCatalog = policyCatalog?.policies.find(
      (p) => p.tii_product_id === chosenPolicy?.planId
    );

    setSavingIncident(true);
    setIncidentFormError(null);
    try {
      await onCreateIncident({
        userPolicyId: chosenPolicy?.id ?? null,
        tiiProductId: matchedCatalog?.tii_product_id ?? chosenPolicy?.planId ?? null,
        tripId: trip?.id ?? null,
        flightId: formFlightId || null,
        item: formItem.trim(),
        occurredAt: formOccurredAt,
        delayHours: formDelayHours ? Number(formDelayHours) : null,
      });
      setShowAddIncident(false);
    } catch (err) {
      setIncidentFormError(err instanceof Error ? err.message : '新增事故失敗，請稍後再試');
    } finally {
      setSavingIncident(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetIncidentId = selectedIncident?.id ?? incidents[0]?.id;
    if (!targetIncidentId) {
      onShowToast('請先新增一筆理賠事故再上傳照片');
      return;
    }
    setUploading(true);
    try {
      await onUploadEvidence({
        file,
        incidentId: targetIncidentId,
        docType: '其他證明',
      });
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '上傳照片失敗');
    } finally {
      setUploading(false);
    }
  };

  const handleExportPackage = () => {
    const summaryText = [
      '=== 旅保通 TravelCare 理賠申請包摘要 ===',
      `保單號碼：${userPolicy?.policyNumber || '尚未新增'}`,
      `承保公司：${userPolicy?.insurerDisplay || '尚未新增'}`,
      `旅遊期間：${
        trip ? `${formatTripDatesRange(trip)} (${trip.destination}` : '尚未設定旅程 ('
      }${primaryFlight ? ` · ${primaryFlight.flightCode}` : ''})`,
      '',
      '【理賠案件狀態】',
      ...incidents.map(
        (ev, idx) =>
          `${idx + 1}. ${ev.item} — ${ev.status} · 通知截止：${ev.notice_deadline || '依條款'} · 理賠期限：${ev.claim_deadline || '依條款'}`
      ),
      '',
      `【已彙整證據檔案（共 ${evidenceFiles.length} 份）】`,
      ...evidenceFiles.map(
        (f, idx) =>
          `${idx + 1}. [${f.doc_type}] ${f.file_path} (${f.taken_at ? formatEvidenceTimestamp(f.taken_at) : '—'})`
      ),
      '',
      '※ 請連同正本收據與登機證提交至保險公司線上理賠平台。',
    ].join('\n');

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `旅保通理賠申請包_${userPolicy?.policyNumber || '未登錄保單'}.txt`;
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

      <main className="px-4 lg:px-8 flex flex-col gap-6">
        {!isAuthenticated ? (
          <section
            aria-label="登入以管理理賠與證據"
            className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-lg flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="receipt_long" className="text-[24px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[17px] font-semibold text-on-surface">
                  追蹤理賠進度與管理證據收納夾
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  登入後即可建立事故紀錄、依保單自動計算通知與理賠期限，並上傳照片至私人證據收納夾。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRequestLogin('登入後即可查看你的理賠案件進度與上傳證據照片。')}
              className="w-full py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
            >
              登入以管理理賠
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Incidents List */}
            <section aria-label="理賠案件列表" className="lg:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  理賠事故（{incidents.length} 筆）
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('claim-prep')}
                    className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant font-label text-[12px] font-medium text-on-surface hover:bg-surface-container"
                  >
                    應備文件清單
                  </button>
                  <button
                    type="button"
                    onClick={openAddIncidentModal}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95"
                  >
                    <Icon name="add" className="text-[16px]" aria-hidden="true" />
                    <span>新增事故</span>
                  </button>
                </div>
              </div>

              {incidents.length === 0 ? (
                <div className="bg-surface rounded-lg p-6 border border-outline-variant flex flex-col gap-3 text-[13px] text-on-surface-variant">
                  <p>目前尚無理賠事故紀錄。點擊右上角「新增事故」即可建立案件並自動帶出應備文件與截止期限。</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {incidents.map((inc) => {
                    const badge = getIncidentBadge(inc.status);
                    const incChecklist = checklistItems.filter((c) => c.incident_id === inc.id);
                    const doneCount = incChecklist.filter((c) => c.done).length;

                    return (
                      <article
                        key={inc.id}
                        className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-col gap-0.5">
                            <h3 className="font-title text-[16px] font-semibold text-on-surface">
                              {inc.item}
                            </h3>
                            <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                              發生日期：{inc.occurred_at ? inc.occurred_at.slice(0, 10) : '—'}
                              {inc.delay_hours ? ` · 延誤 ${inc.delay_hours} 小時` : ''}
                            </span>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold shrink-0 ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[12px] bg-surface-container-low rounded-md p-2.5">
                          <div>
                            <div className="text-on-surface-variant">通知期限</div>
                            <div className="font-mono font-medium text-on-surface tabular-nums">
                              {inc.notice_deadline || '依條款'}
                            </div>
                          </div>
                          <div>
                            <div className="text-on-surface-variant">理賠申請截止</div>
                            <div className="font-mono font-medium text-on-surface tabular-nums">
                              {inc.claim_deadline || '依條款'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant flex-wrap">
                          <span className="text-[12px] text-on-surface-variant tabular-nums">
                            文件進度：{doneCount}/{incChecklist.length} 項
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`更新 ${inc.item} 狀態`}
                              value={inc.status}
                              onChange={(e) =>
                                void onUpdateIncidentStatus(inc.id, e.target.value as ClaimStatus)
                              }
                              className="rounded-md border border-outline-variant bg-surface px-2 py-1 text-[12px] text-on-surface focus:border-primary focus:outline-none"
                            >
                              {CLAIM_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setSelectedIncidentId(inc.id)}
                              className="px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold"
                            >
                              詳情
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={handleExportPackage}
                className="w-full py-3 px-4 rounded-lg bg-surface border border-outline-variant font-label text-[13px] font-semibold text-on-surface hover:bg-surface-container flex items-center justify-center gap-2"
              >
                <Icon name="download" className="text-[18px] text-primary" aria-hidden="true" />
                <span>匯出理賠申請包摘要</span>
              </button>
            </section>

            {/* Evidence Folder */}
            <section aria-label="證據收納夾" className="lg:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  證據收納夾（{evidenceFiles.length} 份）
                </h2>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e)}
                  />
                  <button
                    type="button"
                    disabled={uploading || incidents.length === 0}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container disabled:opacity-50"
                  >
                    <Icon name="photo_camera" className="text-[16px]" aria-hidden="true" />
                    <span>{uploading ? '上傳中…' : '上傳照片'}</span>
                  </button>
                </div>
              </div>

              {evidenceFiles.length === 0 ? (
                <div className="bg-surface rounded-lg p-6 border border-outline-variant text-[13px] text-on-surface-variant">
                  {incidents.length === 0
                    ? '先新增一筆理賠事故後，即可上傳相關照片至證據收納夾。'
                    : '目前尚無證據照片，點擊右上角「上傳照片」或至應備文件清單拍照上傳。'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {evidenceFiles.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setPreviewEvidence(ev)}
                      className="text-left bg-surface rounded-lg border border-outline-variant overflow-hidden hover:border-secondary transition-colors flex flex-col"
                    >
                      <div className="h-28 bg-surface-container flex items-center justify-center overflow-hidden">
                        {ev.signedUrl ? (
                          <img
                            src={ev.signedUrl}
                            alt={ev.doc_type}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Icon name="photo_camera" className="text-[28px] text-on-surface-variant" />
                        )}
                      </div>
                      <div className="p-2.5 flex flex-col gap-0.5">
                        <span className="font-title text-[13px] font-semibold text-on-surface truncate">
                          {ev.doc_type}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums truncate">
                          {ev.taken_at ? formatEvidenceTimestamp(ev.taken_at) : '—'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add Incident Modal */}
      {showAddIncident && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增理賠事故"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSaveIncident(e)}
            className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增理賠事故</h2>
              <button
                type="button"
                onClick={() => setShowAddIncident(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {userPolicies.length > 0 && (
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">關聯保單</label>
                <select
                  value={formPolicyId}
                  onChange={(e) => setFormPolicyId(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">不指定保單</option>
                  {userPolicies.map((up) => (
                    <option key={up.id} value={up.id}>
                      {up.insurerDisplay}（{up.policyNumber}）
                    </option>
                  ))}
                </select>
              </div>
            )}

            {flights.length > 0 && (
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  關聯航班（選填）
                </label>
                <select
                  value={formFlightId}
                  onChange={(e) => setFormFlightId(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">不指定航班</option>
                  {flights.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.flightCode} · {f.flightDate}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-on-surface-variant">
                事故類型（將自動從條款計算期限與應備文件）
              </label>
              <input
                list="incident-item-options"
                type="text"
                required
                value={formItem}
                onChange={(e) => setFormItem(e.target.value)}
                placeholder="例如：班機延誤"
                className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
              <datalist id="incident-item-options">
                {suggestedItems.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">發生日期</label>
                <input
                  type="date"
                  required
                  value={formOccurredAt}
                  onChange={(e) => setFormOccurredAt(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  延誤時數（選填）
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={formDelayHours}
                  onChange={(e) => setFormDelayHours(e.target.value)}
                  placeholder="例如：4.5"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {incidentFormError && (
              <p className="text-[12px] text-emergency">{incidentFormError}</p>
            )}

            <button
              type="submit"
              disabled={savingIncident}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {savingIncident ? '建立中…' : '建立事故紀錄'}
            </button>
          </form>
        </div>
      )}

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedIncident.item}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                {selectedIncident.item}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedIncidentId(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[12px] bg-surface-container-low rounded-md p-3">
              <div>
                <div className="text-on-surface-variant">狀態</div>
                <div className="font-semibold text-on-surface">{selectedIncident.status}</div>
              </div>
              <div>
                <div className="text-on-surface-variant">發生日期</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.occurred_at ? selectedIncident.occurred_at.slice(0, 10) : '—'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">通知期限</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.notice_deadline || '依條款'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">申請截止日</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.claim_deadline || '依條款'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedIncidentId(null);
                onNavigate('claim-prep');
              }}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold"
            >
              前往準備應備文件
            </button>
          </div>
        </div>
      )}

      {/* Evidence Preview Modal */}
      {previewEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewEvidence.doc_type}
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-[10px] border border-outline-variant p-4 flex flex-col gap-3 shadow-[0_6px_20px_rgba(31,45,34,0.12)]">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                {previewEvidence.doc_type}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewEvidence(null)}
                aria-label="關閉預覽"
                className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            {previewEvidence.signedUrl ? (
              <img
                src={previewEvidence.signedUrl}
                alt={previewEvidence.doc_type}
                className="w-full max-h-[60vh] object-contain rounded-md bg-surface-container"
              />
            ) : (
              <div className="py-10 text-center text-[13px] text-on-surface-variant bg-surface-container rounded-md">
                暫無法產生預覽網址
              </div>
            )}
            <p className="font-mono text-[11px] text-on-surface-variant break-all">
              {previewEvidence.file_path}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
