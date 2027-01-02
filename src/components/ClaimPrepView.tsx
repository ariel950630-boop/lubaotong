import React, { useMemo, useRef, useState } from 'react';
import type {
  AppScreen,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
  PolicyCatalogData,
  UserPolicy,
} from '../types';
import { Icon } from './Icon';

interface ClaimPrepViewProps {
  incidents: DbIncident[];
  checklistItems: DbIncidentChecklistItem[];
  evidenceFiles: DbEvidenceRow[];
  userPolicies: UserPolicy[];
  policyCatalog: PolicyCatalogData | null;
  onToggleChecklistItem: (checklistId: string, done: boolean) => Promise<void>;
  onUploadEvidence: (params: {
    file: File;
    incidentId: string;
    docType: string;
    checklistId?: string;
  }) => Promise<void>;
  onDeleteEvidence: (evidenceId: string) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimPrepView: React.FC<ClaimPrepViewProps> = ({
  incidents,
  checklistItems,
  evidenceFiles,
  userPolicies,
  policyCatalog,
  onToggleChecklistItem,
  onUploadEvidence,
  onDeleteEvidence,
  onNavigate,
  onShowToast,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pendingTargetRef = useRef<DbIncidentChecklistItem | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [deletingEvidenceId, setDeletingEvidenceId] = useState<string | null>(null);
  const [previewEvidence, setPreviewEvidence] = useState<DbEvidenceRow | null>(null);
  const [generatedSummary, setGeneratedSummary] = useState<string | null>(null);

  const activeIncident = useMemo(() => {
    if (incidents.length === 0) return null;
    if (selectedIncidentId) {
      const found = incidents.find((i) => i.id === selectedIncidentId);
      if (found) return found;
    }
    return incidents[0];
  }, [incidents, selectedIncidentId]);

  const activeChecklist = useMemo(() => {
    if (!activeIncident) return [];
    return checklistItems.filter((c) => c.incident_id === activeIncident.id);
  }, [activeIncident, checklistItems]);

  const usingFallbackDocs = useMemo(() => {
    if (!activeIncident || !policyCatalog) return false;
    const up = userPolicies.find((p) => p.id === activeIncident.user_policy_id);
    if (!up) return false;
    const productId = up.tiiProductId || up.planId;
    const cov = policyCatalog.policies
      .find((p) => p.tii_product_id === productId)
      ?.coverages.find((c) => c.item === activeIncident.item);
    return !cov?.required_docs || cov.required_docs.length === 0;
  }, [activeIncident, policyCatalog, userPolicies]);

  const evidenceById = useMemo(() => {
    const map = new Map<string, DbEvidenceRow>();
    for (const ev of evidenceFiles) {
      map.set(ev.id, ev);
    }
    return map;
  }, [evidenceFiles]);

  const doneCount = activeChecklist.filter((c) => c.done).length;
  const allDocsReady = activeChecklist.length > 0 && doneCount === activeChecklist.length;

  const buildSubmissionSummary = (): string => {
    if (!activeIncident) return '';
    const up = userPolicies.find((p) => p.id === activeIncident.user_policy_id) ?? userPolicies[0];
    const productId = up?.tiiProductId || up?.planId;
    const catalogPolicy = productId
      ? policyCatalog?.policies.find((p) => p.tii_product_id === productId)
      : undefined;
    const cov = catalogPolicy?.coverages.find((c) => c.item === activeIncident.item);

    const checklistLines =
      activeChecklist.length > 0
        ? activeChecklist.map((c) => `  - ${c.doc_type}：${c.done ? '已備齊' : '未備齊'}`)
        : ['  （尚無文件清單）'];

    const clauseLine = cov?.clause_no ? `條款編號：${cov.clause_no}` : '條款編號：依保單條款';
    const evidenceSnippet = cov?.evidence
      ? `條款原文節錄：${cov.evidence.slice(0, 140)}${cov.evidence.length > 140 ? '…' : ''}`
      : '';

    return [
      '【旅保通 TravelCare 理賠送件摘要】',
      `保險公司：${up?.insurerName || catalogPolicy?.company_name || '未填寫'}`,
      `保單名稱：${up?.planName || catalogPolicy?.name_raw || '未填寫'}`,
      `保單號碼：${up?.policyNumber || '未填寫'}`,
      `保障項目：${activeIncident.item}`,
      `事故發生時間：${activeIncident.occurred_at ? activeIncident.occurred_at.slice(0, 10) : '未填寫'}`,
      ...(activeIncident.delay_hours !== null && activeIncident.delay_hours !== undefined
        ? [`延誤時數：${activeIncident.delay_hours} 小時`]
        : []),
      `通知期限：${activeIncident.notice_deadline || '依保單條款'}`,
      `理賠申請期限：${activeIncident.claim_deadline || '依保單條款'}`,
      '應備文件清單：',
      ...checklistLines,
      clauseLine,
      ...(evidenceSnippet ? [evidenceSnippet] : []),
      '本摘要由旅保通整理，實際理賠以保險公司審核為準',
    ].join('\n');
  };

  const handleToggle = async (item: DbIncidentChecklistItem) => {
    try {
      await onToggleChecklistItem(item.id, !item.done);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '更新勾選狀態失敗');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = pendingTargetRef.current;
    pendingTargetRef.current = null;
    if (!file || !target || !activeIncident) return;

    setUploadingId(target.id);
    try {
      await onUploadEvidence({
        file,
        incidentId: activeIncident.id,
        docType: target.doc_type,
        checklistId: target.id,
      });
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '上傳照片失敗');
    } finally {
      setUploadingId(null);
    }
  };

  const handleDeletePhoto = async (evidenceId: string) => {
    setDeletingEvidenceId(evidenceId);
    try {
      await onDeleteEvidence(evidenceId);
      if (previewEvidence?.id === evidenceId) {
        setPreviewEvidence(null);
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '刪除照片失敗');
    } finally {
      setDeletingEvidenceId(null);
    }
  };

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('claims')}
          aria-label="返回理賠管理"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
          理賠準備
        </h1>
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-5 max-w-2xl">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handlePhotoUpload(e)}
        />

        {!activeIncident ? (
          <section className="bg-surface rounded-lg p-6 border border-outline-variant flex flex-col gap-3">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              尚未建立理賠事故
            </h2>
            <p className="font-body text-[13px] text-on-surface-variant">
              建立事故後，系統會依據保單條款的應備文件（`coverages.required_docs`）自動產生準備清單。
            </p>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('claims')}
                className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
              >
                前往新增事故
              </button>
            </div>
          </section>
        ) : (
          <>
            <div
              role="alert"
              className="rounded-lg bg-warning-container text-on-warning-container border border-warning px-4 py-3.5 flex items-center gap-3"
            >
              <Icon name="warning" className="text-[22px] text-on-warning-container shrink-0" aria-hidden="true" />
              <p className="font-title text-[15px] font-semibold">離開機場前請先完成以下步驟</p>
            </div>

            {incidents.length > 1 && (
              <div className="flex flex-col gap-1">
                <label className="font-label text-[12px] text-on-surface-variant">
                  切換事故
                </label>
                <select
                  value={activeIncident.id}
                  onChange={(e) => setSelectedIncidentId(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  {incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.item}（{inc.occurred_at ? inc.occurred_at.slice(0, 10) : '—'}）
                    </option>
                  ))}
                </select>
              </div>
            )}

            <section
              aria-label="應備文件清單"
              className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  必備證明文件
                </h2>
                <span className="font-label text-[12px] text-primary tabular-nums">
                  {activeIncident.item} · {doneCount}/{activeChecklist.length}
                </span>
              </div>

              {usingFallbackDocs && (
                <div className="rounded-md bg-warning-container/60 border border-warning/40 px-3 py-2 text-[12px] text-on-warning-container">
                  這張保單條款沒有列出應備文件，以下是常見文件，請以保險公司要求為準
                </div>
              )}

              {activeChecklist.length === 0 ? (
                <p className="text-[13px] text-on-surface-variant">
                  此事故目前沒有對應的條款應備文件清單。
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {activeChecklist.map((item) => {
                    const linkedEvidence = item.evidence_id
                      ? evidenceById.get(item.evidence_id)
                      : undefined;
                    const isUploading = uploadingId === item.id;
                    const isDeleting = linkedEvidence
                      ? deletingEvidenceId === linkedEvidence.id
                      : false;

                    return (
                      <li key={item.id} className="py-3 flex flex-col gap-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={() => void handleToggle(item)}
                              className="mt-1 w-4 h-4 rounded border-outline accent-primary shrink-0"
                            />
                            <span
                              className={`text-[14px] font-medium ${
                                item.done ? 'line-through text-on-surface-variant' : 'text-on-surface'
                              }`}
                            >
                              {item.doc_type}
                            </span>
                          </label>
                          <button
                            type="button"
                            disabled={isUploading}
                            onClick={() => {
                              pendingTargetRef.current = item;
                              cameraInputRef.current?.click();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container shrink-0 disabled:opacity-60"
                          >
                            <Icon name="photo_camera" className="text-[15px]" />
                            <span>{isUploading ? '上傳中…' : '拍照／上傳'}</span>
                          </button>
                        </div>

                        {linkedEvidence && (
                          <div className="ml-6 flex items-center gap-3 bg-surface-container-low border border-outline-variant rounded-md p-2">
                            <button
                              type="button"
                              onClick={() => setPreviewEvidence(linkedEvidence)}
                              className="w-14 h-14 rounded overflow-hidden bg-surface-container shrink-0 border border-outline-variant flex items-center justify-center"
                              aria-label={`預覽 ${item.doc_type} 照片`}
                            >
                              {linkedEvidence.signedUrl ? (
                                <img
                                  src={linkedEvidence.signedUrl}
                                  alt={item.doc_type}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Icon name="photo_camera" className="text-[20px] text-on-surface-variant" />
                              )}
                            </button>
                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                              <span className="text-[12px] font-medium text-primary">
                                已附加照片（點擊縮圖可放大）
                              </span>
                              {linkedEvidence.lat !== null && linkedEvidence.lng !== null && (
                                <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                  GPS：{linkedEvidence.lat.toFixed(4)}, {linkedEvidence.lng.toFixed(4)}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeletePhoto(linkedEvidence.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-emergency hover:bg-emergency-container/50 shrink-0 disabled:opacity-50"
                            >
                              <Icon name="delete" className="text-[15px]" />
                              <span>{isDeleting ? '刪除中…' : '刪除照片'}</span>
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Direct Submission Summary Section */}
            {activeChecklist.length > 0 && (
              <section
                aria-label="產生送件摘要"
                className={`rounded-lg p-4 border flex flex-col gap-3 ${
                  allDocsReady
                    ? 'bg-secondary-container/40 border-primary/40'
                    : 'bg-surface border-outline-variant'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      {allDocsReady ? '文件都備齊了！' : '整理理賠送件資料'}
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {allDocsReady
                        ? '送出申請後記得回來按「我已經送出申請」，也可先在這裡產生送件摘要。'
                        : `目前已完成 ${doneCount}/${activeChecklist.length} 項，也可先產生目前進度摘要。`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGeneratedSummary(buildSubmissionSummary())}
                    className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 shrink-0"
                  >
                    產生送件摘要
                  </button>
                </div>

                {generatedSummary && (
                  <div className="rounded-md bg-surface border border-outline-variant p-3.5 flex flex-col gap-3">
                    <pre className="whitespace-pre-wrap font-body text-[12px] text-on-surface leading-relaxed">
                      {generatedSummary}
                    </pre>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(generatedSummary);
                          onShowToast('已複製送件摘要');
                        }}
                        className="flex-1 min-w-[110px] py-2 px-3 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Icon name="content_copy" className="text-[16px]" aria-hidden="true" />
                        <span>複製</span>
                      </button>
                      {typeof navigator !== 'undefined' &&
                        typeof navigator.share === 'function' && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator
                                .share({
                                  title: `理賠送件摘要：${activeIncident.item}`,
                                  text: generatedSummary,
                                })
                                .catch(() => {});
                            }}
                            className="flex-1 min-w-[110px] py-2 px-3 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Icon name="share" className="text-[16px]" aria-hidden="true" />
                            <span>分享</span>
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => onNavigate('claims')}
                        className="w-full py-2 px-3 rounded-md bg-surface-container text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container-high"
                      >
                        返回理賠管理更新狀態（已送件）
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Full-size Evidence Preview Modal */}
      {previewEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewEvidence.doc_type}
          className="fixed inset-0 z-50 bg-on-surface/60 flex items-center justify-center p-4"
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
            <button
              type="button"
              disabled={deletingEvidenceId === previewEvidence.id}
              onClick={() => void handleDeletePhoto(previewEvidence.id)}
              className="w-full py-2 px-3 rounded-md border border-emergency/40 bg-emergency-container/40 text-emergency font-label text-[13px] font-semibold hover:bg-emergency-container disabled:opacity-50"
            >
              {deletingEvidenceId === previewEvidence.id ? '刪除中…' : '刪除這張照片'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
