import React, { useState } from 'react';
import { formatTripDatesRange } from '../data/travelData';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type CoverageCategory,
  type CoverageItem,
  type Trip,
  type UserPolicy,
} from '../types';
import { Icon } from './Icon';

interface CoverageViewProps {
  trip: Trip;
  userPolicy: UserPolicy;
  coverageItems: CoverageItem[];
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onOpenClaimPrep: (category: CoverageCategory) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const CoverageView: React.FC<CoverageViewProps> = ({
  trip,
  userPolicy,
  coverageItems,
  isAuthenticated,
  onRequestLogin,
  onOpenClaimPrep,
  onNavigate,
}) => {
  const [selectedCoverage, setSelectedCoverage] = useState<CoverageItem | null>(null);
  const coveredCount = coverageItems.filter((c) => c.covered).length;
  const tripDates = formatTripDatesRange(trip);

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
                  登入後即可檢視目前旅程的保單號碼、旅平險／海外醫療／不便險／個人責任給付額度，並一鍵查看理賠應備文件。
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
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Policy Card */}
            <section
              aria-label="目前生效保單"
              className="lg:col-span-5 bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4 h-fit"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="verified_user" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label text-[12px] text-on-surface-variant">
                      目前生效保單
                    </span>
                    <h2 className="font-title text-[16px] font-semibold text-on-surface">
                      {userPolicy.insurerDisplay}
                    </h2>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-medium shrink-0">
                  保障中
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">保單號碼</span>
                  <span className="font-mono text-[13px] font-medium text-primary tabular-nums">
                    {userPolicy.policyNumber}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] text-on-surface-variant">保障期間</span>
                  <span className="font-title text-[14px] font-semibold text-on-surface tabular-nums">
                    {tripDates}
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
                  補足個人責任險
                </button>
              </div>
            </section>

            {/* Coverage Breakdown Cards */}
            <section aria-label="保障項目明細" className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  保障項目與額度
                </h2>
                <span className="font-label text-[12px] font-medium text-primary tabular-nums">
                  已涵蓋 {coveredCount}/{coverageItems.length} 項
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {coverageItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedCoverage(item)}
                    className={`text-left rounded-lg p-4 border transition-colors duration-150 flex flex-col gap-3 ${
                      item.covered
                        ? 'bg-surface border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary'
                        : 'bg-surface-container border-outline-variant hover:border-outline'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                            item.covered
                              ? 'bg-primary-container text-primary'
                              : 'bg-surface text-on-surface-variant'
                          }`}
                        >
                          <Icon name={item.icon} className="text-[20px]" aria-hidden="true" />
                        </span>
                        <span
                          className={`font-title text-[15px] font-semibold truncate ${
                            item.covered ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {COVERAGE_CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                      <Icon name={item.covered ? 'check_circle' : 'radio_button_unchecked'} className={`text-[20px] shrink-0 ${
                          item.covered ? 'filled text-primary' : 'text-on-surface-variant'
                        }`} aria-label={item.covered ? '已涵蓋' : '未涵蓋'} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span
                        className={`font-label text-[12px] font-semibold ${
                          item.covered ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {item.limitLabel}
                      </span>
                      <p className="font-body text-[12px] text-on-surface-variant leading-[18px] line-clamp-2">
                        {item.detail}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-[11px] text-on-surface-variant">
                      <span>理賠應備文件 {item.requiredDocs.length} 項</span>
                      <span className="text-primary font-medium">查看詳情</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Coverage Detail Modal */}
      {selectedCoverage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={COVERAGE_CATEGORY_LABELS[selectedCoverage.category]}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center">
                  <Icon name={selectedCoverage.icon} className="text-[20px]" />
                </span>
                <div>
                  <h2 className="font-headline text-[18px] font-bold text-on-surface">
                    {COVERAGE_CATEGORY_LABELS[selectedCoverage.category]}
                  </h2>
                  <p className="text-[12px] text-primary font-medium">
                    {selectedCoverage.limitLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCoverage(null)}
                aria-label="關閉保障詳情"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[14px] text-on-surface leading-relaxed">{selectedCoverage.detail}</p>
            <div className="rounded-sm bg-surface-container px-3 py-2 text-[12px] text-on-surface-variant flex items-center gap-1.5">
              <Icon name="menu_book" className="text-[16px] text-primary" />
              <span>{selectedCoverage.policySource}</span>
            </div>
            <div className="flex items-center gap-2">
              {selectedCoverage.covered && (
                <button
                  type="button"
                  onClick={() => {
                    const cat = selectedCoverage.category;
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
                  const isUncovered = !selectedCoverage.covered;
                  setSelectedCoverage(null);
                  onNavigate(isUncovered ? 'compare' : 'ai-chat');
                }}
                className="flex-1 py-3 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
              >
                {selectedCoverage.covered ? '向 AI 詢問理賠細節' : '前往比價補足此保障'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
