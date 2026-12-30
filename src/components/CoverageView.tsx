import React, { useMemo, useState } from 'react';
import { formatTripDatesRange } from '../data/travelData';
import {
  formatNoticeText,
  formatThresholdText,
  getCategoryIcon,
  isCoverageCategory,
} from '../services/policyService';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type CoverageCategory,
  type DbCoverage,
  type PolicyCatalogData,
  type Trip,
} from '../types';
import { Icon } from './Icon';

interface CoverageViewProps {
  trip: Trip | null;
  catalog: PolicyCatalogData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onOpenClaimPrep: (category: CoverageCategory) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const CoverageView: React.FC<CoverageViewProps> = ({
  trip,
  catalog,
  loading,
  error,
  onRetry,
  isAuthenticated,
  onRequestLogin,
  onOpenClaimPrep,
  onNavigate,
}) => {
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [selectedCoverage, setSelectedCoverage] = useState<DbCoverage | null>(null);

  const policies = catalog?.policies ?? [];
  const activePolicy = useMemo(() => {
    if (policies.length === 0) return null;
    if (selectedPolicyId) {
      const found = policies.find((p) => p.tii_product_id === selectedPolicyId);
      if (found) return found;
    }
    return policies[0];
  }, [policies, selectedPolicyId]);

  const itemNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const ref of catalog?.coverageItemRefs ?? []) {
      map.set(ref.item_code, ref.item);
    }
    return map;
  }, [catalog?.coverageItemRefs]);

  const getCoverageTitle = (cov: DbCoverage): string => {
    return cov.item || (cov.item_code ? itemNameByCode.get(cov.item_code) : undefined) || '保障項目';
  };

  const tripDates = trip ? formatTripDatesRange(trip) : '尚未設定旅程';
  const coverages = activePolicy?.coverages ?? [];

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary">個人保障明細</span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px]">
            我的保障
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

      <main className="px-4 lg:px-8 flex flex-col gap-5">
        {!isAuthenticated ? (
          <section
            aria-label="登入以查看我的保障"
            className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-lg flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="verified_user" className="text-[24px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[17px] font-semibold text-on-surface">
                  查看你的生效保單與保障缺口
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  登入後即可檢視保單保障內容、旅平險／海外醫療／不便險／個人責任門檻條件，並一鍵查看理賠應備文件。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onRequestLogin('登入後即可查看你的個人保障明細與生效保單。')}
                className="flex-1 min-w-[160px] py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
              >
                登入以查看
              </button>
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="py-3 px-4 min-h-[46px] rounded-lg bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
              >
                先逛保單比價
              </button>
            </div>
          </section>
        ) : loading ? (
          <section
            aria-label="載入保單資料中"
            className="bg-surface rounded-lg p-6 border border-outline-variant text-[14px] text-on-surface-variant flex items-center gap-3"
          >
            <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" aria-hidden="true" />
            <span>正在從資料庫載入保單與保障項目…</span>
          </section>
        ) : error ? (
          <section
            role="alert"
            className="bg-surface rounded-lg p-6 border border-emergency/40 flex flex-col gap-3 max-w-xl"
          >
            <div className="flex items-start gap-2.5 text-emergency">
              <Icon name="error" className="text-[22px] shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[16px] font-semibold">讀取保單資料失敗</h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  {error}
                </p>
              </div>
            </div>
            <div>
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
              >
                重新載入
              </button>
            </div>
          </section>
        ) : !activePolicy ? (
          <section
            aria-label="尚無保單資料"
            className="bg-surface rounded-lg p-6 border border-outline-variant text-[14px] text-on-surface-variant"
          >
            目前資料庫尚無可用的保單資料。
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Policy Card */}
            <section
              aria-label="目前檢視保單"
              className="lg:col-span-5 bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4 h-fit"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="verified_user" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[12px] text-on-surface-variant flex items-center gap-1.5">
                      <span>{activePolicy.company_name}</span>
                      {activePolicy.company?.kind && (
                        <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-medium">
                          {activePolicy.company.kind}
                        </span>
                      )}
                    </span>
                    <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">
                      {activePolicy.name_raw}
                    </h2>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-medium shrink-0">
                  最新版
                </span>
              </div>

              {policies.length > 1 && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="coverage-policy-select"
                    className="font-label text-[11px] text-on-surface-variant"
                  >
                    切換檢視保單
                  </label>
                  <select
                    id="coverage-policy-select"
                    value={activePolicy.tii_product_id}
                    onChange={(e) => setSelectedPolicyId(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    {policies.map((p) => (
                      <option key={p.tii_product_id} value={p.tii_product_id}>
                        {p.company_name}｜{p.name_raw}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">保額 / 保費</span>
                  <span className="font-title text-[14px] font-semibold text-primary">
                    依保單內容
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">旅程期間</span>
                  <span className="font-title text-[14px] font-semibold text-on-surface tabular-nums">
                    {tripDates}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">商品類型</span>
                  <span className="font-body text-[13px] text-on-surface">
                    {activePolicy.product_type || activePolicy.category || '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">緊急聯絡電話</span>
                  <span className="font-mono text-[13px] text-on-surface tabular-nums">
                    {activePolicy.company?.emergency_phone || '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('ai-chat')}
                  className="flex-1 py-2.5 px-3 min-h-[44px] rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
                >
                  詢問 AI 保單條款
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('compare')}
                  className="flex-1 py-2.5 px-3 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
                >
                  前往保單比價
                </button>
              </div>
            </section>

            {/* Coverage Breakdown Cards */}
            <section aria-label="保障項目明細" className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  保障項目明細
                </h2>
                <span className="font-label text-[12px] font-medium text-primary tabular-nums">
                  共 {coverages.length} 項
                </span>
              </div>

              {coverages.length === 0 ? (
                <div className="bg-surface rounded-lg p-5 border border-outline-variant text-[13px] text-on-surface-variant">
                  此保單目前尚無已解析的保障項目資料。
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {coverages.map((item, idx) => {
                    const thresholdText = formatThresholdText(item);
                    const noticeText = formatNoticeText(item);
                    const docsCount = item.required_docs?.length ?? 0;
                    const categoryLabel = isCoverageCategory(item.category_code)
                      ? COVERAGE_CATEGORY_LABELS[item.category_code]
                      : item.category_code;

                    return (
                      <button
                        key={`${item.tii_product_id}-${item.item_code ?? item.item}-${idx}`}
                        type="button"
                        onClick={() => setSelectedCoverage(item)}
                        className="text-left rounded-lg p-4 border bg-surface border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary transition-colors duration-150 flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 bg-primary-container text-primary">
                              <Icon
                                name={getCategoryIcon(item.category_code)}
                                className="text-[20px]"
                                aria-hidden="true"
                              />
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-[15px] font-semibold truncate text-on-surface">
                                {getCoverageTitle(item)}
                              </span>
                              {categoryLabel && (
                                <span className="font-label text-[11px] text-on-surface-variant truncate">
                                  {categoryLabel}
                                </span>
                              )}
                            </div>
                          </div>
                          <Icon
                            name="check_circle"
                            className="text-[20px] shrink-0 filled text-primary"
                            aria-label="包含此項目"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="font-label text-[12px] font-semibold text-primary">
                            保額：依保單內容
                            {item.benefit_type ? `（${item.benefit_type}）` : ''}
                          </span>
                          {thresholdText && (
                            <p className="font-body text-[12px] text-on-surface-variant leading-[18px]">
                              {thresholdText}
                            </p>
                          )}
                          {noticeText && (
                            <p className="font-body text-[12px] text-on-surface-variant leading-[18px]">
                              {noticeText}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-[11px] text-on-surface-variant">
                          <span>理賠應備文件 {docsCount} 項</span>
                          <span className="text-primary font-medium">查看詳情</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Coverage Detail Modal */}
      {selectedCoverage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getCoverageTitle(selectedCoverage)}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                  <Icon name={getCategoryIcon(selectedCoverage.category_code)} className="text-[20px]" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-headline text-[18px] font-bold text-on-surface truncate">
                    {getCoverageTitle(selectedCoverage)}
                  </h2>
                  <p className="text-[12px] text-primary font-medium">
                    保額：依保單內容
                    {selectedCoverage.benefit_type ? `・${selectedCoverage.benefit_type}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCoverage(null)}
                aria-label="關閉保障詳情"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant shrink-0"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12px] bg-surface-container-low rounded-md p-3">
              <div>
                <div className="text-on-surface-variant">門檻 / 次數</div>
                <div className="font-medium text-on-surface mt-0.5">
                  {formatThresholdText(selectedCoverage) ?? '依保單條款'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">通知期限 / 申請時效</div>
                <div className="font-medium text-on-surface mt-0.5">
                  {formatNoticeText(selectedCoverage) ?? '依保單條款'}
                </div>
              </div>
            </div>

            {selectedCoverage.required_docs && selectedCoverage.required_docs.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h3 className="font-title text-[13px] font-semibold text-on-surface">
                  應備文件（{selectedCoverage.required_docs.length} 項）
                </h3>
                <ul className="list-disc pl-5 text-[13px] text-on-surface-variant space-y-1">
                  {selectedCoverage.required_docs.map((doc, idx) => (
                    <li key={idx}>{doc}</li>
                  ))}
                </ul>
              </div>
            )}

            {selectedCoverage.exclusions_highlight &&
              selectedCoverage.exclusions_highlight.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-title text-[13px] font-semibold text-on-surface">
                    不保事項重點
                  </h3>
                  <ul className="list-disc pl-5 text-[13px] text-on-surface-variant space-y-1">
                    {selectedCoverage.exclusions_highlight.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}

            {(selectedCoverage.clause_no || selectedCoverage.evidence) && (
              <div className="rounded-sm bg-surface-container px-3 py-2 text-[12px] text-on-surface-variant flex flex-col gap-1">
                {selectedCoverage.clause_no && (
                  <div className="flex items-center gap-1.5 font-medium text-on-surface">
                    <Icon name="menu_book" className="text-[16px] text-primary shrink-0" />
                    <span>條款：{selectedCoverage.clause_no}</span>
                  </div>
                )}
                {selectedCoverage.evidence && (
                  <p className="leading-relaxed">{selectedCoverage.evidence}</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              {isCoverageCategory(selectedCoverage.category_code) && (
                <button
                  type="button"
                  onClick={() => {
                    const cat = selectedCoverage.category_code as CoverageCategory;
                    setSelectedCoverage(null);
                    onOpenClaimPrep(cat);
                  }}
                  className="flex-1 py-3 px-3 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
                >
                  查看理賠準備清單
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedCoverage(null);
                  onNavigate('ai-chat');
                }}
                className="flex-1 py-3 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
              >
                向 AI 詢問理賠細節
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
