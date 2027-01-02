import React, { useEffect, useRef, useState } from 'react';
import { CHAT_SUGGESTIONS } from '../data/travelData';
import { supabase } from '../lib/supabase';
import type { AppScreen, ChatMessage, ChatMessagePoint } from '../types';
import { Icon } from './Icon';

interface AiChatViewProps {
  messages: ChatMessage[];
  selectedProductIds?: string[];
  onAddMessage: (msg: ChatMessage) => void;
  onNavigate: (screen: AppScreen) => void;
  requireAuth?: (reason: string, action: () => void) => void;
  pendingPrompt?: string | null;
  onClearPendingPrompt?: () => void;
}

// Safe renderer for <strong>...</strong> segments without raw HTML injection
function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(<strong>.*?<\/strong>)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('<strong>') && part.endsWith('</strong>')) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(8, -9)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AiChatView: React.FC<AiChatViewProps> = ({
  messages,
  selectedProductIds = [],
  onAddMessage,
  onNavigate,
  requireAuth,
  pendingPrompt,
  onClearPendingPrompt,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  useEffect(() => {
    if (pendingPrompt) {
      setInputValue(pendingPrompt);
      onClearPendingPrompt?.();
      inputRef.current?.focus();
    }
  }, [pendingPrompt, onClearPendingPrompt]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      if (requireAuth) {
        requireAuth('登入後即可使用 AI 條款問答。', () => {});
      } else {
        onAddMessage({
          id: `auth-${Date.now()}`,
          role: 'assistant',
          text: '請先登入後再使用 AI 條款問答。',
          isError: true,
        });
      }
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    onAddMessage(userMsg);
    setInputValue('');
    setIsSending(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => {
        const plainText = m.summary
          ? [m.summary, ...(m.points ?? []).map((p) => `- ${p.text}`)].join('\n')
          : m.text.replace(/<\/?strong>/g, '');
        return {
          role: m.role,
          text: plainText,
        };
      });

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          ...(selectedProductIds.length > 0 ? { product_ids: selectedProductIds } : {}),
        }),
      });

      const data = (await response.json()) as {
        summary?: string;
        points?: ChatMessagePoint[];
        disclaimer?: string;
        error?: string;
      };

      if (response.status === 429) {
        onAddMessage({
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: '使用太頻繁，請稍後再試',
          isError: true,
        });
        return;
      }

      if (!response.ok || !data.summary) {
        onAddMessage({
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: data.error || 'AI 保單助理暫時無法回應，請稍後再試。',
          isError: true,
        });
        return;
      }

      onAddMessage({
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.summary,
        summary: data.summary,
        points: Array.isArray(data.points) ? data.points : [],
        disclaimer: data.disclaimer || '實際理賠以保險公司審核為準',
      });
    } catch {
      onAddMessage({
        id: `err-${Date.now()}`,
        role: 'assistant',
        text: '無法連線至伺服器，請確認網路狀態後再試一次。',
        isError: true,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(inputValue);
  };

  return (
    <div className="flex flex-col min-h-screen lg:min-h-screen pb-44 lg:pb-36">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3 bg-page-bg sticky top-0 z-10 border-b border-outline-variant/60 lg:border-b-0">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Icon name="smart_toy" className="text-[20px]" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
              AI 保單助理
            </h1>
            <p className="font-body text-[12px] text-on-surface-variant">
              {selectedProductIds.length > 0
                ? `已鎖定 ${selectedProductIds.length} 張保單條款查詢`
                : '查詢全部最新保單條款'}
            </p>
          </div>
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

      {/* Chat Messages */}
      <main className="px-4 lg:px-8 flex-1 flex flex-col gap-4 pt-3 max-w-3xl w-full">
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-lg rounded-br-sm bg-primary text-on-primary px-4 py-3 shadow-sm">
                  <p className="font-body text-[14px] leading-[22px] text-pretty">
                    {renderFormattedText(msg.text)}
                  </p>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="max-w-[90%] flex flex-col gap-2">
                <div
                  className={`rounded-lg rounded-bl-sm px-4 py-3.5 border shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3 ${
                    msg.isError
                      ? 'bg-emergency-container text-on-emergency-container border-emergency/40'
                      : 'bg-surface text-on-surface border-outline-variant'
                  }`}
                >
                  {msg.summary ? (
                    <>
                      <p className="font-body text-[14px] font-semibold leading-[22px] text-pretty">
                        {msg.summary}
                      </p>
                      {msg.points && msg.points.length > 0 && (
                        <ul className="list-disc pl-5 flex flex-col gap-2.5">
                          {msg.points.map((point, idx) => (
                            <li key={idx} className="font-body text-[14px] leading-[22px] text-pretty">
                              <div>{point.text}</div>
                              {point.citation && (
                                <div className="font-label text-[11px] text-on-surface-variant mt-0.5">
                                  {point.citation}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : (
                    <p className="font-body text-[14px] leading-[22px] text-pretty">
                      {renderFormattedText(msg.text)}
                    </p>
                  )}
                </div>
                {msg.disclaimer && (
                  <p className="font-body text-[12px] text-on-surface-variant px-1">
                    {msg.disclaimer}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex justify-start">
            <div className="rounded-lg rounded-bl-sm bg-surface text-on-surface-variant px-4 py-3 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center gap-2 text-[13px]">
              <Icon name="progress_activity" className="text-[18px] text-primary animate-spin" />
              <span>正在查詢條款…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      {/* 建議問題泡泡 + 輸入框 */}
      <div className="fixed bottom-16 lg:bottom-0 left-0 lg:left-64 right-0 z-20 bg-page-bg border-t border-outline-variant">
        <div className="max-w-md lg:max-w-3xl mx-auto lg:mx-0 px-4 lg:px-8 py-2.5 flex flex-col gap-2">
          {/* 3 個建議問題泡泡 */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {CHAT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendQuestion(s)}
                disabled={isSending}
                className="px-3 py-1.5 min-h-[34px] rounded-full bg-surface text-primary border border-outline-variant font-label text-[11px] font-medium whitespace-nowrap hover:bg-primary-container transition-colors shrink-0 disabled:opacity-60"
              >
                {s}
              </button>
            ))}
          </div>

          {/* 輸入列 */}
          <form className="flex items-center gap-2" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              id="chat-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="輸入你想問的保單問題..."
              disabled={isSending}
              className="flex-1 rounded-full bg-surface border border-outline-variant px-4 py-2.5 min-h-[44px] font-body text-[14px] text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !inputValue.trim()}
              aria-label="送出問題"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary shrink-0 hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              <Icon name="send" className="text-[20px]" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
