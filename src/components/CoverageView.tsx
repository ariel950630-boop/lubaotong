import React, { useMemo, useState } from 'react';
import { formatTripDatesRange } from '../data/travelData';
import {
  formatNoticeText,
  formatThresholdText,
  getCategoryIcon,
  isCoverageCategory,
  isDomesticDestination,
  isDomesticPolicy,
} from '../services/policyService';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type CoverageCategory,
  type CreateUserPolicyInput,
  type DbCoverage,
  type PolicyCatalogData,
  type Trip,
  type UserCardItem,
  type UserPolicy,
} from '../types';
import { Icon } from './Icon';

interface CoverageViewProps {
  trip: Trip | null;
  catalog: PolicyCatalogData | null;
  userPolicies: UserPolicy[];
  userCards: UserCardItem[];
  onCreateUserPolicy: (input: CreateUserPolicyInput) => Promise<void>;
  onUpdateUserPolicy: (userPolicyId: string, input: CreateUserPolicyInput) => Promise<void>;
  onDeleteUserPolicy: (userPolicyId: string) => Promise<void>;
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
  userPolicies,
  userCards,
  onCreateUserPolicy,
  onUpdateUserPolicy,
  onDeleteUserPolicy,
  loading,
  error,
  onRetry,
  isAuthenticated,
  onRequestLogin,
  onOpenClaimPrep,
  onNavigate,
}) => {
  const [selectedUserPolicyId, setSelectedUserPolicyId] = useState<string | null>(null);
  const [selectedCoverage, setSelectedCoverage] = useState<DbCoverage | null>(null);

  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);
  const [policySearch, setPolicySearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [policyStartAt, setPolicyStartAt] = useState('');
  const [policyEndAt, setPolicyEndAt] = useState('');
  const [policyDateError, setPolicyDateError] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyFormError, setPolicyFormError] = useState<string | null>(null);

  const [policyPendingDelete, setPolicyPendingDelete] = useState<UserPolicy | null>(null);
  const [deletingPolicy, setDeletingPolicy] = useState(false);

  const activeUserPolicy = useMemo(() => {
    if (userPolicies.length === 0) return null;
    if (selectedUserPolicyId) {
      const found = userPolicies.find((up) => up.id === selectedUserPolicyId);
      if (found) return found;
    }
    return userPolicies[0];
  }, [userPolicies, selectedUserPolicyId]);

  const matchedCatalogPolicy = useMemo(() => {
    if (!activeUserPolicy || !catalog) return null;
    const productId = activeUserPolicy.tiiProductId || activeUserPolicy.planId;
    if (!productId) return null;
    return catalog.policies.find((p) => p.tii_product_id === productId) ?? null;
  }, [activeUserPolicy, catalog]);

  const itemNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const ref of catalog?.coverageItemRefs ?? []) {
      map.set(ref.item_code, ref.item);
    }
    return map;
  }, [catalog?.coverageItemRefs]);

  const isAbroadTrip = Boolean(trip?.destination && !isDomesticDestination(trip.destination));

  const filteredCatalogPolicies = useMemo(() => {
    const q = policySearch.trim().toLowerCase();
    const list = (catalog?.policies ?? []).filter((p) => {
      if (!q) return true;
      return (
        p.company_name.toLowerCase().includes(q) ||
        p.name_raw.toLowerCase().includes(q)
      );
    });
    if (!isAbroadTrip) return list;
    return [...list].sort((a, b) => {
      const aDom = isDomesticPolicy(a.name_raw) ? 1 : 0;
      const bDom = isDomesticPolicy(b.name_raw) ? 1 : 0;
      return aDom - bDom;
    });
  }, [catalog?.policies, policySearch, isAbroadTrip]);

  const getCoverageTitle = (cov: DbCoverage): string => {
    return cov.item || (cov.item_code ? itemNameByCode.get(cov.item_code) : undefined) || '保障項目';
  };

  const handleOpenAddPolicy = () => {
    setEditingPolicyId(null);
    setPolicySearch('');
    setSelectedProductId('');
    setPolicyNo('');
    setPolicyFormError(null);
    setPolicyDateError(null);
    setPolicyStartAt(trip?.startDate || '');
    setPolicyEndAt(trip?.endDate || '');
    setShowPolicyModal(true);
  };

  const handleOpenEditPolicy = (policy: UserPolicy) => {
    setEditingPolicyId(policy.id);
    setPolicySearch('');
    setSelectedProductId(policy.tiiProductId || policy.planId || '');
    setPolicyNo(policy.policyNumber || '');
    setPolicyStartAt(policy.effectiveFrom || trip?.startDate || '');
    setPolicyEndAt(policy.effectiveTo || trip?.endDate || '');
    setPolicyFormError(null);
    setPolicyDateError(null);
    setShowPolicyModal(true);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolicyFormError(null);
    setPolicyDateError(null);
    if (!selectedProductId) {
      setPolicyFormError('請先搜尋並選擇保單商品');
      return;
    }
    if (policyStartAt && policyEndAt && policyEndAt < policyStartAt) {
      setPolicyDateError('結束日期不能早於起保日期');
      return;
    }
    setSavingPolicy(true);
    try {
      const payload: CreateUserPolicyInput = {
        tripId: trip?.id ?? null,
        tiiProductId: selectedProductId,
        policyNo: policyNo.trim() || undefined,
        startAt: policyStartAt,
        endAt: policyEndAt,
      };
      if (editingPolicyId) {
        await onUpdateUserPolicy(editingPolicyId, payload);
      } else {
        await onCreateUserPolicy(payload);
      }
      setPolicySearch('');
      setSelectedProductId('');
      setPolicyNo('');
      setEditingPolicyId(null);
      setShowPolicyModal(false);
    } catch (err) {
      setPolicyFormError(err instanceof Error ? err.message : '儲存保單失敗，請稍後再試');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleConfirmDeletePolicy = async () => {
    if (!policyPendingDelete) return;
    setDeletingPolicy(true);
    try {
      await onDeleteUserPolicy(policyPendingDelete.id);
      if (selectedUserPolicyId === policyPendingDelete.id) {
        setSelectedUserPolicyId(null);
      }
      setPolicyPendingDelete(null);
    } finally {
      setDeletingPolicy(false);
    }
  };

  const tripDates = trip ? formatTripDatesRange(trip) : '尚未設定旅程';
  const coverages = matchedCatalogPolicy?.coverages ?? [];
  const activeCreditCards = userCards.filter((c) => c.activeForTrip);

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary">個人保障明細</span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px]">
            我的保障
          </h1>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleOpenAddPolicy}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 shrink-0"
            >
              <Icon name="add" className="text-[18px]" aria-hidden="true" />
              <span>新增保單</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            aria-label="SOS 緊急救援"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-emergency text-on-emergency font-label text-[12px] font-semibold shadow-sm hover:opacity-95 shrink-0"
          >
            <span>SOS</span>
          </button>
        </div>
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-6">
        {!isAuthenticated ? (
          <section
            aria-label="登入後查看你的保障"
            className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-lg flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="verified_user" className="text-[24px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[17px] font-semibold text-on-surface">
                  登入後查看你的保障
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  登入後即可檢視你加入的保單、保障明細與信用卡附加旅遊保障，並一鍵查看理賠應備文件。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onRequestLogin('登入後即可查看你的個人保障明細與生效保單。')}
                className="flex-1 min-w-[160px] py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
              >
                登入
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
          <>
            {loading ? (
              <section
                aria-label="載入保單資料中"
                className="bg-surface rounded-lg p-6 border border-outline-variant text-[14px] text-on-surface-variant flex items-center gap-3"
              >
                <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" aria-hidden="true" />
                <span>正在載入保障資料…</span>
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
            ) : !activeUserPolicy ? (
              <section
                aria-label="尚未加入保單"
                className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-xl flex flex-col gap-4"
              >
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-lg bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0">
                    <Icon name="verified_user" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-title text-[17px] font-semibold text-on-surface">
                      你還沒加入保單
                    </h2>
                    <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                      加入你已購買的旅平險保單後，即可在此查看所有保障項目與理賠條件。
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('compare')}
                    className="py-2.5 px-4 min-h-[44px] rounded-lg bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
                  >
                    去比價挑保單
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddPolicy}
                    className="py-2.5 px-4 min-h-[44px] rounded-lg bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 transition-opacity"
                  >
                    新增我已經買的保單
                  </button>
                </div>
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
                          <span>{activeUserPolicy.insurerName || matchedCatalogPolicy?.company_name}</span>
                          {matchedCatalogPolicy?.company?.kind && (
                            <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-medium">
                              {matchedCatalogPolicy.company.kind}
                            </span>
                          )}
                        </span>
                        <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">
                          {activeUserPolicy.planName || activeUserPolicy.insurerDisplay}
                        </h2>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px] font-medium shrink-0">
                      我的保單
                    </span>
                  </div>

                  {userPolicies.length > 1 && (
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="coverage-policy-select"
                        className="font-label text-[11px] text-on-surface-variant"
                      >
                        切換檢視保單
                      </label>
                      <select
                        id="coverage-policy-select"
                        value={activeUserPolicy.id}
                        onChange={(e) => setSelectedUserPolicyId(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                      >
                        {userPolicies.map((up) => (
                          <option key={up.id} value={up.id}>
                            {up.insurerDisplay}（{up.policyNumber}）
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-[11px] text-on-surface-variant">保單號碼</span>
                      <span className="font-mono text-[13px] font-medium text-primary tabular-nums">
                        {activeUserPolicy.policyNumber || '—'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-[11px] text-on-surface-variant">保障期間</span>
                      <span className="font-title text-[13px] font-semibold text-on-surface tabular-nums">
                        {activeUserPolicy.effectiveFrom && activeUserPolicy.effectiveTo
                          ? `${activeUserPolicy.effectiveFrom} ~ ${activeUserPolicy.effectiveTo}`
                          : tripDates}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-[11px] text-on-surface-variant">保額 / 保費</span>
                      <span className="font-body text-[13px] font-medium text-on-surface">
                        依保單內容
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-[11px] text-on-surface-variant">緊急聯絡電話</span>
                      {(() => {
                        const hotline = (
                          activeUserPolicy.emergencyHotline ||
                          matchedCatalogPolicy?.company?.emergency_phone ||
                          ''
                        ).trim();
                        return hotline ? (
                          <a
                            href={`tel:${hotline.replace(/\s+/g, '')}`}
                            className="font-mono text-[13px] text-primary hover:underline tabular-nums"
                          >
                            {hotline}
                          </a>
                        ) : (
                          <span className="font-body text-[12px] text-on-surface-variant">
                            請查看保單上的 24 小時救援專線
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('ai-chat')}
                      className="flex-1 min-w-[140px] py-2.5 px-3 min-h-[44px] rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container transition-colors"
                    >
                      詢問 AI 保單條款
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditPolicy(activeUserPolicy)}
                      className="inline-flex items-center gap-1 py-2.5 px-3 min-h-[44px] rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold hover:bg-surface-container-high transition-colors"
                    >
                      <Icon name="edit" className="text-[16px]" aria-hidden="true" />
                      <span>編輯</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPolicyPendingDelete(activeUserPolicy)}
                      className="inline-flex items-center gap-1 py-2.5 px-3 min-h-[44px] rounded-md border border-emergency/40 bg-emergency-container/40 text-emergency font-label text-[13px] font-semibold hover:bg-emergency-container transition-colors"
                    >
                      <Icon name="delete_forever" className="text-[16px]" aria-hidden="true" />
                      <span>刪除</span>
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

            {/* Credit Card Coverages Section (shown whenever active cards exist, even without user policies) */}
            {activeCreditCards.length > 0 && (
              <section aria-label="信用卡保障" className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    信用卡保障
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('credit-cards')}
                    className="font-label text-[12px] font-medium text-primary hover:underline"
                  >
                    管理信用卡
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {activeCreditCards.flatMap((card) => {
                    const cardLabel = `來自信用卡：${[card.bankName, card.cardName]
                      .filter(Boolean)
                      .join(' ')}`;
                    if (card.coverages.length === 0) {
                      return [
                        <div
                          key={`${card.id}-empty`}
                          className="rounded-lg p-4 border border-outline-variant bg-surface flex flex-col gap-2"
                        >
                          <span className="inline-flex items-center gap-1.5 font-label text-[12px] font-semibold text-primary">
                            <Icon name="credit_card" className="text-[16px]" aria-hidden="true" />
                            <span>{cardLabel}</span>
                          </span>
                          <p className="font-body text-[12px] text-on-surface-variant">
                            這張卡的旅遊保障資料整理中
                          </p>
                        </div>,
                      ];
                    }
                    return card.coverages.map((cov) => (
                      <div
                        key={`${card.id}-${cov.id}`}
                        className="rounded-lg p-4 border border-outline-variant bg-surface shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {cov.title}
                          </span>
                          <Icon
                            name="credit_card"
                            className="text-[18px] text-primary shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="font-body text-[12px] text-on-surface-variant leading-[18px]">
                          {cov.summary}
                        </p>
                        <span className="pt-2 border-t border-outline-variant font-label text-[11px] font-medium text-primary">
                          {cardLabel}
                        </span>
                      </div>
                    ));
                  })}
                </div>
              </section>
            )}
          </>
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

      {/* Add / Edit User Policy Dialog */}
      {showPolicyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingPolicyId ? '編輯保單' : '新增保單'}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSavePolicy(e)}
            className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                {editingPolicyId ? '編輯保單' : '新增我已經買的保單'}
              </h2>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                搜尋保險公司或商品名稱
              </label>
              <input
                type="text"
                value={policySearch}
                onChange={(e) => setPolicySearch(e.target.value)}
                placeholder="例如：國泰、富邦、海外旅遊"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
              <select
                required
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">
                  {filteredCatalogPolicies.length > 0
                    ? `請選擇保單（共 ${filteredCatalogPolicies.length} 筆）`
                    : '找不到符合的保單'}
                </option>
                {filteredCatalogPolicies.map((p) => (
                  <option key={p.tii_product_id} value={p.tii_product_id}>
                    {p.company_name}｜{p.name_raw}
                    {isAbroadTrip && isDomesticPolicy(p.name_raw) ? '（國內旅遊適用）' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                保單號碼（選填，理賠和救援時會用到）
              </label>
              <input
                type="text"
                value={policyNo}
                onChange={(e) => setPolicyNo(e.target.value)}
                placeholder="輸入保單號碼"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-[12px] font-medium text-on-surface-variant">
                    起保日期
                  </label>
                  <input
                    type="date"
                    value={policyStartAt}
                    onChange={(e) => {
                      setPolicyStartAt(e.target.value);
                      if (policyDateError) setPolicyDateError(null);
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-[12px] font-medium text-on-surface-variant">
                    結束日期
                  </label>
                  <input
                    type="date"
                    value={policyEndAt}
                    onChange={(e) => {
                      setPolicyEndAt(e.target.value);
                      if (policyDateError) setPolicyDateError(null);
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              {policyDateError && (
                <p className="text-[12px] text-emergency">{policyDateError}</p>
              )}
            </div>

            {policyFormError && (
              <p className="text-[12px] text-emergency">{policyFormError}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={savingPolicy}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold disabled:opacity-50"
              >
                {savingPolicy ? '儲存中…' : editingPolicyId ? '儲存變更' : '新增保單'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Policy Confirmation Modal */}
      {policyPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認刪除保單"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-emergency">
                確定要刪除這張保單嗎？
              </h2>
              <button
                type="button"
                onClick={() => setPolicyPendingDelete(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              確定要刪除「
              <strong className="text-on-surface">{policyPendingDelete.insurerDisplay}</strong>
              」嗎？刪除後可隨時重新新增。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deletingPolicy}
                onClick={() => setPolicyPendingDelete(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deletingPolicy}
                onClick={() => void handleConfirmDeletePolicy()}
                className="flex-1 py-2.5 px-3 rounded-md bg-emergency text-on-emergency font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
              >
                {deletingPolicy ? '刪除中…' : '確定刪除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
