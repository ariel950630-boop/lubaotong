import React, { useMemo, useRef, useState } from 'react';
import type {
  AppScreen,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
} from '../types';
import { Icon } from './Icon';

interface ClaimPrepViewProps {
  incidents: DbIncident[];
  checklistItems: DbIncidentChecklistItem[];
  evidenceFiles: DbEvidenceRow[];
  onToggleChecklistItem: (checklistId: string, done: boolean) => Promise<void>;
  onUploadEvidence: (params: {
    file: File;
    incidentId: string;
    docType: string;
    checklistId?: string;
  }) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimPrepView: React.FC<ClaimPrepViewProps> = ({
  incidents,
  checklistItems,
  evidenceFiles,
  onToggleChecklistItem,
  onUploadEvidence,
  onNavigate,
  onShowToast,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pendingTargetRef = useRef<DbIncidentChecklistItem | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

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

  const evidenceById = useMemo(() => {
    const map = new Map<string, DbEvidenceRow>();
    for (const ev of evidenceFiles) {
      map.set(ev.id, ev);
    }
    return map;
  }, [evidenceFiles]);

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
                <span className="font-label text-[12px] text-primary">
                  {activeIncident.item}
                </span>
              </div>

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

                    return (
                      <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                        <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={() => void handleToggle(item)}
                            className="mt-1 w-4 h-4 rounded border-outline accent-primary shrink-0"
                          />
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span
                              className={`text-[14px] font-medium ${
                                item.done ? 'line-through text-on-surface-variant' : 'text-on-surface'
                              }`}
                            >
                              {item.doc_type}
                            </span>
                            {linkedEvidence && (
                              <span className="text-[11px] text-primary flex items-center gap-1">
                                <Icon name="check_circle" className="text-[14px]" />
                                <span>已附加照片</span>
                              </span>
                            )}
                          </div>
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
                          <span>{isUploading ? '上傳中…' : '拍照'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
