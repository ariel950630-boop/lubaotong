import React, { useState } from 'react';
import { DEFAULT_RECOMMENDATION_CRITERIA } from '../data/travelData';
import type {
  AppScreen,
  PolicyPlan,
  Recommendation,
  RecommendationCriteria,
} from '../types';
import { Icon } from './Icon';

interface RecommendationsViewProps {
  policies: PolicyPlan[];
  initialRecommendations: Recommendation[];
  onNavigate: (screen: AppScreen) => void;
  onInspectClause: (policyTitle: string) => void;
  onShowToast: (msg: string) => void;
}

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  policies,
  initialRecommendations,
  onNavigate,
  onInspectClause,
  onShowToast,
}) => {
  const [criteria, setCriteria] = useState<RecommendationCriteria>(DEFAULT_RECOMMENDATION_CRITERIA);
  const [daysInput, setDaysInput] = useState<string>(String(DEFAULT_RECOMMENDATION_CRITERIA.days));
  const [budgetInput, setBudgetInput] = useState<string>(
    String(DEFAULT_RECOMMENDATION_CRITERIA.budget)
  );
  const [daysError, setDaysError] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [editingCriteria, setEditingCriteria] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [officialModalPlan, setOfficialModalPlan] = useState<PolicyPlan | null>(null);

  const [recommendations, setRecommendations] = useState<Recommendation[]>(() =>
    [...initialRecommendations].sort((a, b) => a.rank - b.rank)
  );

  const handleRunRecommendation = async (e: React.FormEvent) => {
    e.preventDefault();
    setDaysError(null);
    setBudgetError(null);

    const parsedDays = Number(daysInput.trim());
    const parsedBudget = Number(budgetInput.trim());
    let hasError = false;

    if (!daysInput.trim() || !Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 180) {
      setDaysError('請輸入 1～180 的整數天數');
      hasError = true;
    }
    if (!budgetInput.trim() || Number.isNaN(parsedBudget) || parsedBudget <= 0) {
      setBudgetError('請輸入大於 0 的預算金額');
      hasError = true;
    }
    if (hasError) return;

    const nextCriteria: RecommendationCriteria = {
      ...criteria,
      days: parsedDays,
      budget: parsedBudget,
    };
    setCriteria(nextCriteria);

    setLoadingAi(true);
    setAiError(null);
    try {
      const response = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextCriteria),
      });
      const data = (await response.json()) as {
        error?: string;
        recommendations?: Array<{ id: string; subtitle: string; insight: string }>;
      };
      if (!response.ok || !data.recommendations) {
        setAiError(data.error || '暫時無法重新推薦，請稍後再試。');
        return;
      }

      const nextRecs: Recommendation[] = [];
      data.recommendations.forEach((rec, index) => {
        const baseRec = initialRecommendations.find((item) => item.planId === rec.id);
        const planExists = policies.some((p) => p.id === rec.id);
        if (planExists) {
          nextRecs.push({
            planId: rec.id,
            rank: index + 1,
            subtitle: rec.subtitle || baseRec?.subtitle || '',
            highlights: baseRec?.highlights || [],
            insight: rec.insight || baseRec?.insight || '',
            isTopPick: index === 0,
          });
        }
      });
      if (nextRecs.length > 0) {
        setRecommendations(nextRecs);
        setEditingCriteria(false);
        onShowToast('已依你的旅遊需求更新保單推薦排序');
      }
    } catch {
      setAiError('網路連線異常，無法取得 AI 推薦分析。');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('compare')}
          aria-label="返回比價"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <div className="flex flex-col">
          <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
            推薦結果
          </h1>
          <p className="font-body text-[12px] text-on-surface-variant">
            為你精選最適合的 3 張保單
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 flex flex-col gap-5">
        {/* 上方需求摘要卡片 */}
        <section aria-label="你的需求">
          <div className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                  <Icon name="tune" className="text-[20px]" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    你的條件
                  </span>
                  <p className="font-title text-[15px] font-semibold text-on-surface text-balance">
                    {criteria.destination} {criteria.days} 天、預算 {criteria.budget} 元、
                    {criteria.priority}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCriteria((v) => !v)}
                className="px-3 py-2 min-h-[38px] rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors shrink-0 whitespace-nowrap"
              >
                {editingCriteria ? '收起' : '調整條件'}
              </button>
            </div>

            {editingCriteria && (
              <form
                onSubmit={handleRunRecommendation}
                className="pt-3 border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] text-on-surface-variant">目的地</label>
                  <input
                    type="text"
                    value={criteria.destination}
                    onChange={(e) => setCriteria({ ...criteria, destination: e.target.value })}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[14px] text-on-surface"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] text-on-surface-variant">天數</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={daysInput}
                      onChange={(e) => {
                        setDaysInput(e.target.value);
                        if (daysError) setDaysError(null);
                      }}
                      placeholder="1～180"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[14px] text-on-surface tabular-nums"
                    />
                    {daysError && <span className="text-[11px] text-emergency">{daysError}</span>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] text-on-surface-variant">預算（元）</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={budgetInput}
                      onChange={(e) => {
                        setBudgetInput(e.target.value);
                        if (budgetError) setBudgetError(null);
                      }}
                      placeholder="例如：500"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[14px] text-on-surface tabular-nums"
                    />
                    {budgetError && (
                      <span className="text-[11px] text-emergency">{budgetError}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] text-on-surface-variant">最在意的保障</label>
                  <select
                    value={criteria.priority}
                    onChange={(e) => setCriteria({ ...criteria, priority: e.target.value })}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[14px] text-on-surface"
                  >
                    <option value="最在意班機延誤">最在意班機延誤</option>
                    <option value="海外醫療額度高">海外醫療額度高</option>
                    <option value="想省錢且含個人責任險">想省錢且含個人責任險</option>
                    <option value="行李損失與理賠穩定">行李損失與理賠穩定</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 py-2 cursor-pointer text-[13px] text-on-surface">
                    <input
                      type="checkbox"
                      checked={criteria.hasCreditCardCoverage}
                      onChange={(e) =>
                        setCriteria({ ...criteria, hasCreditCardCoverage: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-outline text-primary accent-primary"
                    />
                    <span>信用卡已含行李延誤保障</span>
                  </label>
                </div>
                {aiError && (
                  <div className="sm:col-span-2 rounded-md bg-emergency-container text-on-emergency-container px-3 py-2 text-[12px]">
                    {aiError}
                  </div>
                )}
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={loadingAi}
                    className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-60 inline-flex items-center gap-1.5"
                  >
                    <Icon name="auto_awesome" className="text-[18px]" />
                    <span>{loadingAi ? 'AI 分析中...' : '依條件重新推薦'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* 3 張推薦卡片 */}
        <section aria-label="推薦保單" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {recommendations.map((rec, idx) => {
            const plan = policies.find((p) => p.id === rec.planId);
            if (!plan) return null;
            const isFirst = idx === 0;

            return (
              <article
                key={rec.planId}
                className={`bg-surface rounded-lg p-4 flex flex-col justify-between gap-3 ${
                  isFirst
                    ? 'border-2 border-primary shadow-[0_1px_3px_rgba(31,45,34,0.06)]'
                    : 'border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)]'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <header className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      {isFirst && (
                        <span
                          role="status"
                          className="self-start inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-[11px] font-medium"
                        >
                          <Icon name="thumb_up" className="text-[14px]" aria-hidden="true" />
                          <span>最推薦</span>
                        </span>
                      )}
                      <h2 className="font-title text-[16px] font-semibold text-on-surface">
                        {plan.shortTitle}
                      </h2>
                      {!isFirst && (
                        <p className="font-body text-[12px] text-on-surface-variant">{rec.subtitle}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-headline text-[22px] font-bold text-accent tabular-nums">
                        ${plan.price5Days}
                      </span>
                      <p className="font-body text-[12px] text-on-surface-variant">5 天保費</p>
                    </div>
                  </header>

                  <ul className="flex flex-col gap-1.5 text-[14px] text-on-surface">
                    {rec.highlights.map((h, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Icon name={h.icon} className="text-[18px] text-secondary shrink-0" aria-hidden="true" />
                        <span>{h.text}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-md bg-primary-container text-on-primary-container px-3 py-2.5 flex items-start gap-2">
                    <Icon name="lightbulb" className="text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="font-body text-[12px] leading-[18px] text-pretty">{rec.insight}</p>
                  </div>
                </div>

                <footer className="flex items-center justify-between pt-2 border-t border-outline-variant">
                  <button
                    type="button"
                    onClick={() => onInspectClause(plan.shortTitle)}
                    className="font-label text-[14px] font-semibold text-primary hover:underline py-1.5 px-1"
                  >
                    查看條款
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfficialModalPlan(plan)}
                    className="px-4 py-2.5 min-h-[42px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity duration-150"
                  >
                    前往官網投保
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      </main>

      {/* Official Website Confirmation Modal */}
      {officialModalPlan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="前往保險公司官網投保"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                前往官網投保確認
              </h2>
              <button
                type="button"
                onClick={() => setOfficialModalPlan(null)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="rounded-lg bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-1.5">
              <span className="text-[12px] text-primary font-medium">
                {officialModalPlan.insurer}
              </span>
              <span className="font-title text-[16px] font-semibold text-on-surface">
                {officialModalPlan.planName}
              </span>
              <span className="text-[14px] font-bold text-primary tabular-nums">
                參考保費：${officialModalPlan.price5Days} / 5 天
              </span>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              旅保通僅提供保單比較與試算整理，實際投保作業與條款核保將於保險公司官方網站進行。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOfficialModalPlan(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                先留在旅保通
              </button>
              <a
                href={officialModalPlan.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setOfficialModalPlan(null);
                  onShowToast(`已為您開啟 ${officialModalPlan.insurer} 官網`);
                }}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold text-center hover:opacity-95"
              >
                前往 {officialModalPlan.insurer}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
