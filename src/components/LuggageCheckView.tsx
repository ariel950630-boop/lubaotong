import React, { useState } from 'react';
import type { AppScreen } from '../types';
import { Icon } from './Icon';

interface LuggageCheckViewProps {
  destination?: string;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const LuggageCheckView: React.FC<LuggageCheckViewProps> = ({
  destination,
  onNavigate,
  onShowToast,
}) => {
  const [gotLuggage, setGotLuggage] = useState<'yes' | 'no' | null>('yes');

  return (
    <div className="flex flex-col pb-12">
      {/* Contextual Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="返回首頁"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150 shrink-0"
        >
          <Icon name="arrow_back" className="text-[20px]" aria-hidden="true" />
        </button>
        <h1 className="font-headline text-[18px] lg:text-[22px] font-bold text-on-surface leading-[26px]">
          行李檢查
        </h1>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 flex flex-col gap-6 max-w-2xl">
        {/* 上方通知卡 */}
        <div className="bg-primary-container text-on-primary-container rounded-lg p-4 border border-outline-variant flex items-start gap-3">
          <span className="w-10 h-10 rounded-md bg-surface text-primary flex items-center justify-center shrink-0">
            <Icon name="flight_land" className="text-[22px]" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-[11px] font-medium text-primary">CI100 抵達通知</span>
            <p className="font-title text-[15px] font-semibold text-on-primary-container text-balance">
              你的班機已落地，行李約 25 分鐘後可領取
            </p>
          </div>
        </div>

        {/* 問題 1 */}
        <section className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-primary-container text-primary flex items-center justify-center font-label text-[12px] font-medium shrink-0">
              1
            </span>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              行李順利領到了嗎？
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setGotLuggage('yes')}
              className={`py-4 min-h-[76px] rounded-lg font-title text-[16px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors duration-150 ${
                gotLuggage === 'yes'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container'
              }`}
            >
              <Icon name="check_circle" className="text-[24px]" aria-hidden="true" />
              <span>有</span>
            </button>
            <button
              type="button"
              onClick={() => setGotLuggage('no')}
              className={`py-4 min-h-[76px] rounded-lg font-title text-[16px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors duration-150 ${
                gotLuggage === 'no'
                  ? 'bg-warning-container text-on-warning-container border border-warning shadow-sm'
                  : 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container'
              }`}
            >
              <Icon name="cancel" className="text-[24px]" aria-hidden="true" />
              <span>沒有</span>
            </button>
          </div>

          {gotLuggage === 'no' && (
            <div className="rounded-md bg-warning-container/70 border border-warning px-3.5 py-3 flex flex-col gap-2">
              <p className="text-[13px] text-on-warning-container font-medium">
                若行李未隨班機抵達或疑似遺失，請在離開行李轉盤區前立刻前往航空公司櫃台開立行李延誤／遺失報告（PIR）。
              </p>
              <button
                type="button"
                onClick={() => onNavigate('claim-prep')}
                className="self-start px-3.5 py-2 rounded-md bg-primary text-on-primary text-[12px] font-semibold"
              >
                立即進入機場取證步驟
              </button>
            </div>
          )}
        </section>

        {/* 問題 2 */}
        <section className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-primary-container text-primary flex items-center justify-center font-label text-[12px] font-medium shrink-0">
              2
            </span>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              行李有損壞嗎？
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('claim-prep')}
              className="py-4 min-h-[76px] rounded-lg bg-warning-container text-on-warning-container border border-warning font-title text-[16px] font-semibold flex flex-col items-center justify-center gap-1 hover:opacity-95 transition-opacity duration-150"
            >
              <Icon name="report_problem" className="text-[24px]" aria-hidden="true" />
              <span>有</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onShowToast(
                  destination?.trim()
                    ? `太好了！行李確認完好，祝你${destination.trim()}旅程順利`
                    : '太好了！行李確認完好，祝你旅途順利'
                );
                onNavigate('home');
              }}
              className="py-4 min-h-[76px] rounded-lg bg-surface-container-low text-on-surface border border-outline-variant font-title text-[16px] font-semibold flex flex-col items-center justify-center gap-1 hover:bg-surface-container transition-colors duration-150"
            >
              <Icon name="verified" className="text-[24px]" aria-hidden="true" />
              <span>沒有</span>
            </button>
          </div>
          <p className="font-body text-[12px] text-on-surface-variant text-center">
            若行李遺失或損壞，我們會立即帶你完成機場取證步驟
          </p>
        </section>
      </main>
    </div>
  );
};
