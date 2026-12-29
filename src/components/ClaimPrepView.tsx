import React, { useMemo, useRef } from 'react';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type CoverageItem,
  type EvidenceDocType,
  type EvidenceFile,
  type PrepChecklistItem,
} from '../types';
import { Icon } from './Icon';

interface ClaimPrepViewProps {
  coverageItems: CoverageItem[];
  selectedCategory?: CoverageItem['category'];
  checkedDocIds: Record<string, boolean>;
  onToggleDoc: (docId: string) => void;
  onAddEvidence: (file: EvidenceFile) => void;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimPrepView: React.FC<ClaimPrepViewProps> = ({
  coverageItems,
  selectedCategory = 'inconvenience',
  checkedDocIds,
  onToggleDoc,
  onAddEvidence,
  onNavigate,
  onShowToast,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pendingDocTypeRef = useRef<EvidenceDocType>('damage_photo');

  const activeCoverage = useMemo(
    () => coverageItems.find((item) => item.category === selectedCategory) || coverageItems[0],
    [coverageItems, selectedCategory]
  );

  // Checklist generated strictly from CoverageItem.requiredDocs
  const checklist: PrepChecklistItem[] = useMemo(
    () =>
      (activeCoverage?.requiredDocs || []).map((doc) => ({
        id: doc.id,
        docType: doc.docType,
        title: doc.title,
        description: doc.description,
        required: doc.required,
        checked: Boolean(checkedDocIds[doc.id]),
        hasCameraAction: doc.hasCameraAction,
      })),
    [activeCoverage, checkedDocIds]
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      onAddEvidence({
        id: `ev-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, '').slice(0, 18) || '行李損壞現場照',
        takenAt: new Date().toISOString(),
        locationName: '機場取證上傳',
        lat: 35.7719,
        lng: 140.3881,
        uploadedBy: '我',
        incidentId: 'inc-luggage-damage',
        docType: pendingDocTypeRef.current,
        imageUrl: typeof reader.result === 'string' ? reader.result : '',
        alt: file.name,
        fallbackIcon: 'photo_camera',
      });
      onShowToast('已將現場照片存進證據收納夾！');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('luggage-check')}
          aria-label="返回行李檢查"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
          理賠準備
        </h1>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 flex flex-col gap-5 max-w-2xl">
        {/* 上方琥珀色提醒條 */}
        <div
          role="alert"
          className="rounded-lg bg-warning-container text-on-warning-container border border-warning px-4 py-3.5 flex items-center gap-3"
        >
          <Icon name="warning" className="text-[22px] text-on-warning-container shrink-0" aria-hidden="true" />
          <p className="font-title text-[15px] font-semibold">離開機場前請先完成以下步驟</p>
        </div>

        {/* 步驟清單卡片（由保單保障項目 requiredDocs 動態產生） */}
        <section
          aria-label="取證步驟清單"
          className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">必備證明文件</h2>
            {activeCoverage && (
              <span className="font-label text-[12px] text-primary">
                {COVERAGE_CATEGORY_LABELS[activeCoverage.category]}
              </span>
            )}
          </div>

          <div className="flex flex-col divide-y divide-outline-variant">
            {checklist.map((item) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between gap-3">
                <label className="flex items-start gap-3 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => onToggleDoc(item.id)}
                    className="mt-0.5 w-5 h-5 rounded border-outline text-primary focus:ring-primary accent-primary shrink-0"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span
                      className={`font-title text-[15px] font-semibold ${
                        item.checked ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {item.description}
                    </span>
                  </div>
                </label>

                {item.hasCameraAction && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        pendingDocTypeRef.current = item.docType;
                        cameraInputRef.current?.click();
                      }}
                      aria-label="開啟相機拍照"
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors duration-150 shrink-0"
                    >
                      <Icon name="photo_camera" className="text-[18px]" aria-hidden="true" />
                      <span>拍照</span>
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </section>

        {/* 下方適用保單卡片 */}
        <section aria-label="適用保單資訊">
          <article className="bg-primary-container text-on-primary-container rounded-lg p-4 border border-outline-variant flex items-start gap-3">
            <span className="w-10 h-10 rounded-md bg-surface text-primary flex items-center justify-center shrink-0">
              <Icon name="verified_user" className="text-[22px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-medium text-primary">預估理賠試算</span>
              <p className="font-title text-[15px] font-semibold text-on-primary-container text-pretty tabular-nums">
                {activeCoverage?.estimatedPayoutText}
              </p>
            </div>
          </article>
        </section>

        <button
          type="button"
          onClick={() => onNavigate('claims')}
          className="w-full py-3.5 min-h-[48px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold text-center shadow-sm hover:opacity-95 transition-opacity duration-150"
        >
          前往理賠管理與證據收納夾
        </button>
      </main>
    </div>
  );
};
