import React, { useState } from 'react';
import { formatPolicyClaimReport } from '../data/travelData';
import {
  COVERAGE_CATEGORIES,
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type ClaimReview,
  type CoverageCategory,
  type PolicyPlan,
} from '../types';
import { Icon } from './Icon';

interface CompareViewProps {
  policies: PolicyPlan[];
  claimReviews: ClaimReview[];
  selectedIds: string[];
  onTogglePolicy: (id: string) => void;
  onNavigate: (screen: AppScreen) => void;
  onAskAboutPolicy: (policyTitle: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  policies,
  claimReviews,
  selectedIds,
  onTogglePolicy,
  onNavigate,
  onAskAboutPolicy,
}) => {
  const [activeTab, setActiveTab] = useState<CoverageCategory>('travel_accident');
  const [showCompareModal, setShowCompareModal] = useState(false);

  const selectedPolicies = policies.filter((p) => selectedIds.includes(p.id));

  // Order policies so matching category (especially 個人責任) appears first when filtered
  const orderedPolicies = [...policies].sort((a, b) => {
    const aHas = a.categories.includes(activeTab) ? 1 : 0;
    const bHas = b.categories.includes(activeTab) ? 1 : 0;
    return bHas - aHas;
  });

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

        {/* 保單卡片列表 */}
        <section aria-label="保單列表" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {orderedPolicies.map((policy) => {
            const isChecked = selectedIds.includes(policy.id);
            const matchesTab = policy.categories.includes(activeTab);
            const focusBullet = policy.categoryBullets[activeTab];

            return (
              <article
                key={policy.id}
                className={`bg-surface rounded-lg p-4 flex flex-col justify-between gap-3 transition-all duration-150 ${
                  isChecked
                    ? 'border-2 border-primary shadow-[0_1px_3px_rgba(31,45,34,0.06)]'
                    : 'border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)]'
                } ${!matchesTab ? 'opacity-80' : ''}`}
              >
                <div className="flex flex-col gap-3">
                  <header className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-[12px] font-medium text-primary">
                        {policy.insurer}
                      </span>
                      <h2 className="font-title text-[16px] font-semibold text-on-surface">
                        {policy.planName}
                      </h2>
                    </div>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0 min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onTogglePolicy(policy.id)}
                        className="w-5 h-5 rounded border-outline text-primary focus:ring-primary accent-primary"
                      />
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        比較
                      </span>
                    </label>
                  </header>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-[28px] font-bold text-accent leading-[36px] tracking-[-0.3px] tabular-nums">
                      ${policy.price5Days}
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">/ 5 天保費</span>
                  </div>

                  {activeTab !== 'travel_accident' && (
                    <div
                      className={`px-3 py-2 rounded-sm text-[12px] font-medium ${
                        matchesTab
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {COVERAGE_CATEGORY_LABELS[activeTab]}：{focusBullet}
                    </div>
                  )}

                  <ul className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                    {policy.bullets.map((b, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 font-body text-[14px] text-on-surface"
                      >
                        <Icon name="check_circle" className="text-[18px] text-secondary shrink-0" aria-hidden="true" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="font-body text-[12px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-sm tabular-nums">
                  {formatPolicyClaimReport(policy, claimReviews)}
                </p>
              </article>
            );
          })}
        </section>

        {/* 頁面最下方免責小字 */}
        <p className="text-center font-body text-[12px] text-on-surface-variant pb-4">
          本平台僅提供比較與資訊整理，推薦僅供參考
        </p>
      </main>

      {/* 底部浮動比較列 */}
      <div className="fixed bottom-16 lg:bottom-4 left-0 lg:left-64 right-0 z-20 px-4 pb-3 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => setShowCompareModal(true)}
            className="w-full flex items-center justify-between px-4 py-3 min-h-[48px] rounded-lg bg-on-surface text-surface shadow-[0_4px_12px_rgba(31,45,34,0.08)] hover:opacity-95 disabled:opacity-50 transition-opacity duration-150"
          >
            <span className="font-label text-[14px] font-semibold tabular-nums">
              {selectedIds.length > 0
                ? `已選 ${selectedIds.length} 張，開始比較`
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
          <div className="w-full max-w-2xl bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[18px] font-bold text-on-surface">
                  保單並列比較（{selectedPolicies.length} 張）
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  以日本 5 天旅遊方案基準對照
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
                    <th className="py-2.5 pr-3 text-on-surface-variant font-medium w-24">項目</th>
                    {selectedPolicies.map((p) => (
                      <th key={p.id} className="py-2.5 px-3 font-semibold text-on-surface">
                        <div className="text-[11px] text-primary">{p.insurer}</div>
                        <div>{p.planName.split('·')[0]}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">5 天保費</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-bold text-primary tabular-nums">
                        ${p.price5Days}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">班機延誤</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-medium text-on-surface tabular-nums">
                        4 小時賠 ${p.flightDelayAmount.toLocaleString()}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">海外突發醫療</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-on-surface tabular-nums">
                        {p.medicalAmount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">行李 / 行程</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-on-surface tabular-nums">
                        {p.baggageAmount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">個人責任險</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-on-surface tabular-nums">
                        {p.liabilityAmount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-on-surface-variant">平均理賠天數</td>
                    {selectedPolicies.map((p) => (
                      <td key={p.id} className="py-3 px-3 text-on-surface tabular-nums">
                        {p.avgClaimDays} 天（{p.claimCount} 筆）
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowCompareModal(false);
                  onAskAboutPolicy(selectedPolicies.map((p) => p.shortTitle).join(' 與 '));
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
