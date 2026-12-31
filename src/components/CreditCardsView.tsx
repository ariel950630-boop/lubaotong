import React, { useEffect, useState } from 'react';
import { fetchCatalogCreditCards } from '../services/cardService';
import type { AppScreen, DbCreditCardOption, UserCardItem } from '../types';
import { Icon } from './Icon';

interface CreditCardsViewProps {
  userCards: UserCardItem[];
  loading: boolean;
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onAddCard: (input: { cardId: string }) => Promise<void>;
  onToggleCardActive: (userCardId: string, activeForTrip: boolean) => Promise<void>;
  onDeleteCard: (userCardId: string) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const CreditCardsView: React.FC<CreditCardsViewProps> = ({
  userCards,
  loading,
  isAuthenticated,
  onRequestLogin,
  onAddCard,
  onToggleCardActive,
  onDeleteCard,
  onNavigate,
  onShowToast,
}) => {
  const [catalogCards, setCatalogCards] = useState<DbCreditCardOption[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [cardPendingDelete, setCardPendingDelete] = useState<UserCardItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!showAddModal || catalogCards.length > 0) return;
    setLoadingCatalog(true);
    fetchCatalogCreditCards()
      .then((cards) => {
        setCatalogCards(cards);
        if (cards[0]) {
          setSelectedCardId((prev) => prev || cards[0].id);
        }
      })
      .catch((err) => {
        setFormError(err instanceof Error ? err.message : '無法讀取信用卡清單');
      })
      .finally(() => setLoadingCatalog(false));
  }, [showAddModal, catalogCards.length]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedCardId) {
      setFormError('請選擇信用卡');
      return;
    }
    setSubmitting(true);
    try {
      await onAddCard({ cardId: selectedCardId });
      setShowAddModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '新增信用卡失敗');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!cardPendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteCard(cardPendingDelete.id);
      setCardPendingDelete(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '刪除信用卡失敗');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="返回首頁"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors shrink-0"
          >
            <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
          </button>
          <div>
            <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
              我的信用卡
            </h1>
            <p className="font-body text-[12px] text-on-surface-variant">
              管理信用卡附加旅遊保障，避免重複投保
            </p>
          </div>
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 shrink-0"
          >
            <Icon name="add" className="text-[18px]" aria-hidden="true" />
            <span>新增卡片</span>
          </button>
        )}
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-4 max-w-3xl">
        {!isAuthenticated ? (
          <section className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
            <p className="font-body text-[14px] text-on-surface-variant">
              登入後可以新增你的信用卡，並查看各張卡片的旅遊保障項目。
            </p>
            <div>
              <button
                type="button"
                onClick={() => onRequestLogin('登入後即可管理你的信用卡與附加旅遊保障。')}
                className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95"
              >
                登入後才能使用
              </button>
            </div>
          </section>
        ) : loading ? (
          <section className="bg-surface rounded-lg p-6 border border-outline-variant flex items-center gap-3 text-[14px] text-on-surface-variant">
            <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" />
            <span>正在載入你的信用卡…</span>
          </section>
        ) : userCards.length === 0 ? (
          <section className="bg-surface rounded-lg p-6 border border-outline-variant flex flex-col gap-3">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              尚未新增信用卡
            </h2>
            <p className="font-body text-[13px] text-on-surface-variant">
              新增你用來刷機票或團費的信用卡，即可查看附加的班機延誤與行李保障。
            </p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setShowAddModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
              >
                <Icon name="add" className="text-[18px]" aria-hidden="true" />
                <span>新增信用卡</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-4">
            {userCards.map((card) => (
              <article
                key={card.id}
                className={`rounded-lg border p-4 sm:p-5 flex flex-col gap-3 transition-colors ${
                  card.activeForTrip
                    ? 'bg-surface border-primary shadow-[0_1px_2px_rgba(31,45,34,0.04)]'
                    : 'bg-surface border-outline-variant'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[12px] font-medium text-primary">
                      {card.bankName}
                    </span>
                    <h2 className="font-title text-[16px] font-semibold text-on-surface">
                      {card.cardName || '信用卡'}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={card.activeForTrip}
                      aria-label={`本次旅程啟用 ${card.bankName} ${card.cardName}`}
                      onClick={() => void onToggleCardActive(card.id, !card.activeForTrip)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
                        card.activeForTrip
                          ? 'bg-primary border-primary'
                          : 'bg-surface-container border-outline-variant'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-surface shadow transition-transform ${
                          card.activeForTrip ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardPendingDelete(card)}
                      aria-label={`刪除 ${card.bankName} ${card.cardName}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emergency/40 bg-emergency-container/40 text-emergency font-label text-[12px] font-semibold hover:bg-emergency-container transition-colors"
                    >
                      <Icon name="delete_forever" className="text-[16px]" aria-hidden="true" />
                      <span>刪除</span>
                    </button>
                  </div>
                </div>
                <p className="font-body text-[11px] text-on-surface-variant">
                  本次旅程使用：打開代表這趟旅程的機票或團費會用這張卡支付，保障才會生效
                </p>

                <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                  <span className="font-label text-[12px] font-semibold text-on-surface">
                    旅遊保障項目
                  </span>
                  {card.coverages.length === 0 ? (
                    <p className="text-[13px] text-on-surface-variant">
                      這張卡的旅遊保障資料整理中
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {card.coverages.map((cov) => (
                        <li
                          key={cov.id}
                          className="text-[13px] text-on-surface bg-surface-container-low rounded-md px-3 py-2 flex flex-col gap-0.5"
                        >
                          <span className="font-semibold">{cov.title}</span>
                          <span className="text-[12px] text-on-surface-variant">
                            {cov.summary}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Add Card Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增信用卡"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleAddSubmit(e)}
            className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增信用卡</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                選擇信用卡
              </label>
              {loadingCatalog ? (
                <div className="text-[13px] text-on-surface-variant py-2">載入信用卡清單中…</div>
              ) : (
                <select
                  required
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">請選擇信用卡</option>
                  {catalogCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.bankName} {c.cardName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {formError && <p className="text-[12px] text-emergency">{formError}</p>}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || loadingCatalog}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold disabled:opacity-50"
              >
                {submitting ? '儲存中…' : '新增卡片'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {cardPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認刪除信用卡"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-emergency">
                確定要刪除這張信用卡嗎？
              </h2>
              <button
                type="button"
                onClick={() => setCardPendingDelete(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              確定要刪除「
              <strong className="text-on-surface">
                {cardPendingDelete.bankName} {cardPendingDelete.cardName}
              </strong>
              」嗎？刪除後可隨時重新新增。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setCardPendingDelete(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="flex-1 py-2.5 px-3 rounded-md bg-emergency text-on-emergency font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
              >
                {deleting ? '刪除中…' : '確定刪除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
