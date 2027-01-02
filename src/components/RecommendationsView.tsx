import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  AppScreen,
  PolicyCatalogData,
  PolicyWithCoverages,
  RecommendationCriteria,
} from '../types';
import { Icon } from './Icon';

interface RecommendationsViewProps {
  catalog: PolicyCatalogData | null;
  tripDestination?: string;
  onNavigate: (screen: AppScreen) => void;
  onInspectClause: (policyTitle: string) => void;
  requireAuth?: (reason: string, action: () => void) => void;
  onShowToast: (msg: string) => void;
}

interface RealRecommendationItem {
  policy: PolicyWithCoverages;
  rank: number;
  subtitle: string;
  insight: string;
}

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  catalog,
  tripDestination,
  onNavigate,
  onInspectClause,
  requireAuth,
  onShowToast,
}) => {
  const [criteria, setCriteria] = useState<RecommendationCriteria>({
    destination: tripDestination?.trim() || '日本',
    days: 5,
    budget: 500,
    priority: '最在意班機延誤',
    hasCreditCardCoverage: true,
  });
  const [daysInput, setDaysInput] = useState<string>('5');
  const [budgetInput, setBudgetInput] = useState<string>('500');
  const [daysError, setDaysError] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [editingCriteria, setEditingCriteria] = useState(true);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<RealRecommendationItem[]>([]);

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

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      if (requireAuth) {
        requireAuth('登入後即可使用 AI 保單推薦。', () => {});
      } else {
        setAiError('請先登入後再查詢 AI 保單推薦。');
      }
      return;
    }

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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(nextCriteria),
      });
      const data = (await response.json()) as {
        error?: string;
        recommendations?: Array<{ id: string; subtitle: string; insight: string }>;
      };

      if (response.status === 429) {
        setAiError('使用太頻繁，請稍後再試');
        return;
      }
      if (!response.ok || !data.recommendations) {
        setAiError(data.error || '暫時無法取得推薦結果，請稍後再試。');
        return;
      }

      const catalogPolicies = catalog?.policies ?? [];
      const nextRecs: RealRecommendationItem[] = [];
      data.recommendations.forEach((rec, index) => {
        const matched = catalogPolicies.find((p) => p.tii_product_id === rec.id);
        if (matched) {
          nextRecs.push({
            policy: matched,
            rank: index + 1,
            subtitle: rec.subtitle || matched.category || '旅遊保險方案',
            insight: rec.insight || '',
          });
        }
      });

      if (nextRecs.length === 0) {
        setAiError('目前找不到符合條件的保單，請調整條件後再試。');
        return;
      }

      setRecommendations(nextRecs);
      setEditingCriteria(false);
      onShowToast('已依你的旅遊需求產生保單推薦');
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
            AI 推薦保單
          </h1>
          <p className="font-body text-[12px] text-on-surface-variant">
            依旅遊條件從保單資料庫挑選最適合的 3 張方案
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 flex flex-col gap-5">
        {/* 條件卡 */}
        <section aria-label="推薦條件">
          <div className="bg-surface rounded-lg border border-outline-variant p-4 flex flex-col gap-3 shadow-[0_1px_2px_rgba(31,45,34,0.04)]">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-primary font-label text-[12px] font-medium">
                  <Icon name="flight" className="text-[14px]" aria-hidden="true" />
                  <span>
                    {criteria.destination} {criteria.days} 天
                  </span>
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container text-on-surface font-label text-[12px] font-medium">
                  預算 ${criteria.budget} 內
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label text-[12px]">
                  {criteria.priority}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingCriteria((v) => !v)}
                className="font-label text-[13px] font-semibold text-primary hover:underline py-1.5 px-2"
              >
                {editingCriteria ? '收合條件' : '修改條件'}
              </button>
            </div>

            {editingCriteria && (
              <form
                onSubmit={(e) => void handleRunRecommendation(e)}
                className="pt-3 border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">目的地</label>
                  <input
                    type="text"
                    value={criteria.destination}
                    onChange={(e) => setCriteria({ ...criteria, destination: e.target.value })}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">天數</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={daysInput}
                      onChange={(e) => {
                        setDaysInput(e.target.value);
                        if (daysError) setDaysError(null);
                      }}
                      placeholder="1～180"
                      className={`rounded-md border bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:outline-none ${
                        daysError
                          ? 'border-emergency focus:border-emergency'
                          : 'border-outline-variant focus:border-primary'
                      }`}
                    />
                    {daysError && <p className="text-[11px] text-emergency">{daysError}</p>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">預算</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={budgetInput}
                      onChange={(e) => {
                        setBudgetInput(e.target.value);
                        if (budgetError) setBudgetError(null);
                      }}
                      placeholder="例如 500"
                      className={`rounded-md border bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:outline-none ${
                        budgetError
                          ? 'border-emergency focus:border-emergency'
                          : 'border-outline-variant focus:border-primary'
                      }`}
                    />
                    {budgetError && <p className="text-[11px] text-emergency">{budgetError}</p>}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">優先考量</label>
                  <select
                    value={criteria.priority}
                    onChange={(e) => setCriteria({ ...criteria, priority: e.target.value })}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="最在意班機延誤">最在意班機延誤</option>
                    <option value="最在意海外醫療保障">最在意海外醫療保障</option>
                    <option value="預算優先、CP值高">預算優先、CP值高</option>
                    <option value="行程取消與急難救助">行程取消與急難救助</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-[13px] text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={criteria.hasCreditCardCoverage}
                      onChange={(e) =>
                        setCriteria({ ...criteria, hasCreditCardCoverage: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-outline text-primary accent-primary"
                    />
                    <span>信用卡已含不便險保障</span>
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
                    <span>{loadingAi ? 'AI 分析中...' : '查詢推薦保單'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* 推薦結果或空狀態 */}
        {recommendations.length === 0 ? (
          <section
            aria-label="尚未查詢推薦"
            className="bg-surface rounded-lg border border-outline-variant p-8 flex flex-col items-center text-center gap-3"
          >
            <span className="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center">
              <Icon name="auto_awesome" className="text-[26px]" aria-hidden="true" />
            </span>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              尚未產生推薦結果
            </h2>
            <p className="font-body text-[13px] text-on-surface-variant max-w-md">
              請在上方設定目的地、天數與優先考量後，點擊「查詢推薦保單」，AI 會從保單資料庫為你挑選最適合的 3 張方案。
            </p>
          </section>
        ) : (
          <section aria-label="推薦保單" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {recommendations.map((rec, idx) => {
              const isFirst = idx === 0;
              const topCoverages = rec.policy.coverages.slice(0, 3);
              const hotline = rec.policy.company?.emergency_phone?.trim();

              return (
                <article
                  key={rec.policy.tii_product_id}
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
                        <span className="font-label text-[11px] font-semibold text-primary">
                          {rec.policy.company_name}
                        </span>
                        <h2 className="font-title text-[16px] font-semibold text-on-surface">
                          {rec.policy.name_raw}
                        </h2>
                        {rec.subtitle && (
                          <p className="font-body text-[12px] text-on-surface-variant">
                            {rec.subtitle}
                          </p>
                        )}
                      </div>
                    </header>

                    {topCoverages.length > 0 && (
                      <ul className="flex flex-col gap-1.5 text-[13px] text-on-surface">
                        {topCoverages.map((cov) => (
                          <li key={cov.item} className="flex items-center gap-2">
                            <Icon
                              name="check_circle"
                              className="text-[17px] text-secondary shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {cov.item}
                              {cov.threshold_hours ? `（${cov.threshold_hours}小時起賠）` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="rounded-md bg-primary-container text-on-primary-container px-3 py-2.5 flex items-start gap-2">
                      <Icon
                        name="lightbulb"
                        className="text-[18px] text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <p className="font-body text-[12px] leading-[18px] text-pretty">
                        {rec.insight}
                      </p>
                    </div>

                    <div className="text-[11px] text-on-surface-variant">
                      緊急聯絡：
                      {hotline ? (
                        <a
                          href={`tel:${hotline.replace(/\s+/g, '')}`}
                          className="font-mono text-primary hover:underline"
                        >
                          {hotline}
                        </a>
                      ) : (
                        <span>請查看保單上的 24 小時救援專線</span>
                      )}
                    </div>
                  </div>

                  <footer className="flex items-center justify-between pt-2 border-t border-outline-variant">
                    <button
                      type="button"
                      onClick={() => onInspectClause(rec.policy.name_raw)}
                      className="font-label text-[14px] font-semibold text-primary hover:underline py-1.5 px-1"
                    >
                      查看條款
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('compare')}
                      className="px-3.5 py-2 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container"
                    >
                      前往比價
                    </button>
                  </footer>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
};
