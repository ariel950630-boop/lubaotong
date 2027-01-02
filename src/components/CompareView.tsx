import React, { useMemo, useState } from 'react';
import {
  formatNoticeText,
  formatThresholdText,
  isDomesticDestination,
  isDomesticPolicy,
} from '../services/policyService';
import {
  COVERAGE_CATEGORIES,
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type CoverageCategory,
  type DbCoverage,
  type PolicyCatalogData,
} from '../types';
import { Icon } from './Icon';

interface CompareViewProps {
  catalog: PolicyCatalogData | null;
  tripDestination?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selectedIds: string[];
  onTogglePolicy: (id: string) => void;
  onNavigate: (screen: AppScreen) => void;
  onAskAboutPolicy: (policyTitle: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  catalog,
  tripDestination,
  loading,
  error,
  onRetry,
  selectedIds,
  onTogglePolicy,
  onNavigate,
  onAskAboutPolicy,
}) => {
  const [activeTab, setActiveTab] = useState<CoverageCategory>('travel_accident');
  const [showCompareModal, setShowCompareModal] = useState(false);

  const isAbroadTrip = Boolean(tripDestination && !isDomesticDestination(tripDestination));
  const policies = catalog?.policies ?? [];
  const selectedPolicies = policies.filter((p) => selectedIds.includes(p.tii_product_id));

  // Order policies: non-domestic first when abroad, then matching category first
  const orderedPolicies = useMemo(() => {
    return [...policies].sort((a, b) => {
      if (isAbroadTrip) {
        const aDom = isDomesticPolicy(a.name_raw) ? 1 : 0;
        const bDom = isDomesticPolicy(b.name_raw) ? 1 : 0;
        if (aDom !== bDom) return aDom - bDom;
      }
      const aHas = a.category_codes?.includes(activeTab) ? 1 : 0;
      const bHas = b.category_codes?.includes(activeTab) ? 1 : 0;
      return bHas - aHas;
    });
  }, [policies, activeTab, isAbroadTrip]);

  // Unique coverage rows for side-by-side comparison, ordered by coverage_items.sort_order
  const comparisonRows = useMemo(() => {
    const sortOrderByKey = new Map<string, number>();
    const labelByKey = new Map<string, string>();

    for (const ref of catalog?.coverageItemRefs ?? []) {
      labelByKey.set(ref.item_code, ref.item);
      if (ref.sort_order !== null && ref.sort_order !== undefined) {
        sortOrderByKey.set(ref.item_code, ref.sort_order);
      }
    }

    const rowMap = new Map<string, { key: string; label: string; order: number }>();
    for (const policy of selectedPolicies) {
      for (const cov of policy.coverages) {
        const key = cov.item_code || cov.item;
        if (!rowMap.has(key)) {
          rowMap.set(key, {
            key,
            label: (cov.item_code ? labelByKey.get(cov.item_code) : undefined) || cov.item,
            order: cov.item_code
              ? (sortOrderByKey.get(cov.item_code) ?? Number.MAX_SAFE_INTEGER)
              : Number.MAX_SAFE_INTEGER,
          });
        }
      }
    }

    return Array.from(rowMap.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.label.localeCompare(b.label, 'zh-Hant');
    });
  }, [catalog?.coverageItemRefs, selectedPolicies]);

  const findCoverageForRow = (coverages: DbCoverage[], rowKey: string): DbCoverage | undefined => {
    return coverages.find((c) => (c.item_code || c.item) === rowKey);
  };

  return (
    <div className="flex flex-col pb-40 lg:pb-24">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary">旅保通比價</span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px]">
            挑選最適合你的保單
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
      <main className="px-4 lg:px-8 flex flex-col gap-5">
        {/* 醒目推薦按鈕 */}
        <button
          type="button"
          onClick={() => onNavigate('recommendations')}
          className="w-full lg:max-w-md inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold shadow-[0_1px_3px_rgba(31,45,34,0.08)] hover:opacity-95 active:scale-[0.99] transition-transform duration-150"
        >
          <Icon name="auto_awesome" className="text-[20px]" aria-hidden="true" />
          <span>說出你的需求，幫你推薦</span>
        </button>

        {/* 篩選標籤列 */}
        <div role="tablist" aria-label="險種篩選" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {COVERAGE_CATEGORIES.map((cat) => {
            const isSelected = activeTab === cat;
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => setActiveTab(cat)}
                className={`px-4 py-2 min-h-[40px] rounded-full font-label text-[12px] font-medium whitespace-nowrap transition-colors duration-150 shrink-0 ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface text-on-surface-variant border border-outline-variant hover:bg-surface-container'
                }`}
              >
                {COVERAGE_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        {/* 載入 / 錯誤 / 保單卡片列表 */}
        {loading ? (
          <section
            aria-label="載入保單資料中"
            className="bg-surface rounded-lg p-6 border border-outline-variant text-[14px] text-on-surface-variant flex items-center gap-3"
          >
            <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" aria-hidden="true" />
            <span>正在從資料庫載入保單清單…</span>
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
        ) : orderedPolicies.length === 0 ? (
          <section
            aria-label="尚無保單資料"
            className="bg-surface rounded-lg p-6 border border-outline-variant text-[14px] text-on-surface-variant"
          >
            目前資料庫尚無可用的保單資料。
          </section>
        ) : (
          <section aria-label="保單列表" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {orderedPolicies.map((policy) => {
              const isChecked = selectedIds.includes(policy.tii_product_id);
              const matchesTab = Boolean(policy.category_codes?.includes(activeTab));
              const matchingCoverages = policy.coverages.filter(
                (c) => c.category_code === activeTab
              );
              const previewCoverages = policy.coverages.slice(0, 4);
              const remainingCount = Math.max(0, policy.coverages.length - previewCoverages.length);

              return (
                <article
                  key={policy.tii_product_id}
                  className={`bg-surface rounded-lg p-4 flex flex-col justify-between gap-3 transition-all duration-150 ${
                    isChecked
                      ? 'border-2 border-primary shadow-[0_1px_3px_rgba(31,45,34,0.06)]'
                      : 'border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)]'
                  } ${!matchesTab ? 'opacity-80' : ''}`}
                >
                  <div className="flex flex-col gap-3">
                    <header className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label text-[12px] font-medium text-primary flex items-center gap-1.5 flex-wrap">
                          <span>{policy.company_name}</span>
                          {policy.company?.kind && (
                            <span className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant text-[10px] font-medium">
                              {policy.company.kind}
                            </span>
                          )}
                          {isAbroadTrip && isDomesticPolicy(policy.name_raw) && (
                            <span className="px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container text-[10px] font-medium">
                              國內旅遊適用
                            </span>
                          )}
                        </span>
                        <h2 className="font-title text-[16px] font-semibold text-on-surface leading-snug">
                          {policy.name_raw}
                        </h2>
                        {(policy.product_type || policy.category) && (
                          <span className="font-body text-[11px] text-on-surface-variant">
                            {[policy.product_type, policy.category].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0 min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onTogglePolicy(policy.tii_product_id)}
                          className="w-5 h-5 rounded border-outline text-primary focus:ring-primary accent-primary"
                        />
                        <span className="font-label text-[11px] font-medium text-on-surface-variant">
                          比較
                        </span>
                      </label>
                    </header>

                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-[20px] font-bold text-accent leading-[28px]">
                        依保單內容
                      </span>
                      <span className="font-body text-[12px] text-on-surface-variant">保費 / 保額</span>
                    </div>

                    {activeTab !== 'travel_accident' && (
                      <div
                        className={`px-3 py-2 rounded-sm text-[12px] font-medium ${
                          matchesTab
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {COVERAGE_CATEGORY_LABELS[activeTab]}：
                        {matchesTab
                          ? `包含 ${matchingCoverages.length} 項保障`
                          : '此保單未標記此類別'}
                      </div>
                    )}

                    <ul className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                      {previewCoverages.length === 0 ? (
                        <li className="font-body text-[13px] text-on-surface-variant">
                          尚無保障項目明細
                        </li>
                      ) : (
                        previewCoverages.map((cov, idx) => {
                          const meta = [formatThresholdText(cov), formatNoticeText(cov)]
                            .filter(Boolean)
                            .join('・');
                          return (
                            <li
                              key={`${cov.item_code ?? cov.item}-${idx}`}
                              className="flex items-start gap-2 font-body text-[13px] text-on-surface"
                            >
                              <Icon
                                name="check_circle"
                                className="text-[18px] text-secondary shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <div className="flex flex-col min-w-0">
                                <span>{cov.item}</span>
                                {meta && (
                                  <span className="text-[11px] text-on-surface-variant">
                                    {meta}
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })
                      )}
                      {remainingCount > 0 && (
                        <li className="font-body text-[12px] text-on-surface-variant pl-6">
                          另有 {remainingCount} 項保障，勾選後可並列查看
                        </li>
                      )}
                    </ul>
                  </div>

                  {policy.company?.emergency_phone && (
                    <p className="font-body text-[12px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-sm tabular-nums">
                      緊急聯絡：{policy.company.emergency_phone}
                    </p>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* 頁面最下方免責小字 */}
        <p className="text-center font-body text-[12px] text-on-surface-variant pb-4">
          本平台僅提供比較與資訊整理，保費與保額以保險公司實際保單內容為準
        </p>
      </main>

      {/* 底部浮動比較列 */}
      <div className="fixed bottom-16 lg:bottom-4 left-0 lg:left-64 right-0 z-20 px-4 pb-3 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <button
            type="button"
            disabled={selectedPolicies.length === 0}
            onClick={() => setShowCompareModal(true)}
            className="w-full flex items-center justify-between px-4 py-3 min-h-[48px] rounded-lg bg-on-surface text-surface shadow-[0_4px_12px_rgba(31,45,34,0.08)] hover:opacity-95 disabled:opacity-50 transition-opacity duration-150"
          >
            <span className="font-label text-[14px] font-semibold tabular-nums">
              {selectedPolicies.length > 0
                ? `已選 ${selectedPolicies.length} 張，開始比較`
                : '請至少勾選 1 張保單比較'}
            </span>
            <Icon name="arrow_forward" className="text-[20px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison Sheet */}
      {showCompareModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="保單並排比較表"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-3xl bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[18px] font-bold text-on-surface">
                  保單並列比較（{selectedPolicies.length} 張）
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  依資料庫最新保單條款對照保障條件；保費與保額依保單內容為準
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                aria-label="關閉比較表"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-outline-variant">
                    <th className="py-2.5 pr-3 text-on-surface-variant font-medium min-w-[120px]">
                      項目
                    </th>
                    {selectedPolicies.map((p) => (
                      <th key={p.tii_product_id} className="py-2.5 px-3 font-semibold text-on-surface min-w-[160px]">
                        <div className="text-[11px] text-primary">
                          {p.company_name}
                          {p.company?.kind ? `（${p.company.kind}）` : ''}
                        </div>
                        <div className="leading-snug">{p.name_raw}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">保費 / 保額</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.tii_product_id} className="py-3 px-3 font-semibold text-primary">
                        依保單內容
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">緊急聯絡電話</td>
                    {selectedPolicies.map((p) => {
                      const hotline = p.company?.emergency_phone?.trim();
                      return (
                        <td key={p.tii_product_id} className="py-3 px-3 text-on-surface tabular-nums">
                          {hotline ? (
                            <a
                              href={`tel:${hotline.replace(/\s+/g, '')}`}
                              className="font-mono text-primary hover:underline"
                            >
                              {hotline}
                            </a>
                          ) : (
                            <span className="text-[12px] text-on-surface-variant">
                              請查看保單上的 24 小時救援專線
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  {comparisonRows.map((row) => (
                    <tr key={row.key}>
                      <td className="py-3 pr-3 text-on-surface-variant align-top">{row.label}</td>
                      {selectedPolicies.map((p) => {
                        const cov = findCoverageForRow(p.coverages, row.key);
                        if (!cov) {
                          return (
                            <td key={p.tii_product_id} className="py-3 px-3 text-on-surface-variant align-top">
                              —
                            </td>
                          );
                        }
                        const thresholdText = formatThresholdText(cov);
                        const noticeText = formatNoticeText(cov);
                        const docsCount = cov.required_docs?.length ?? 0;

                        return (
                          <td key={p.tii_product_id} className="py-3 px-3 text-on-surface align-top">
                            <div className="flex flex-col gap-0.5 text-[12px]">
                              <span className="font-semibold text-primary">
                                依保單內容{cov.benefit_type ? `（${cov.benefit_type}）` : ''}
                              </span>
                              {thresholdText && <span>{thresholdText}</span>}
                              {noticeText && (
                                <span className="text-on-surface-variant">{noticeText}</span>
                              )}
                              <span className="text-on-surface-variant">
                                應備文件 {docsCount} 項
                              </span>
                              {cov.clause_no && (
                                <span className="text-[11px] text-on-surface-variant">
                                  條款：{cov.clause_no}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowCompareModal(false);
                  onAskAboutPolicy(selectedPolicies.map((p) => p.name_raw).join(' 與 '));
                }}
                className="flex-1 py-2.5 px-4 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
              >
                用 AI 比較這 {selectedPolicies.length} 張條款差異
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCompareModal(false);
                  onNavigate('recommendations');
                }}
                className="flex-1 py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
              >
                查看智慧推薦排序
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
