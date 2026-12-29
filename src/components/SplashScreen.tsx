import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

const MIN_DURATION_MS = 800;
const MAX_DURATION_MS = 1500;
const FADE_OUT_MS = 280;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const startTime = Date.now();
    let dismissed = false;
    let fadeTimer: number | undefined;
    let doneTimer: number | undefined;

    const triggerExit = () => {
      if (dismissed) return;
      dismissed = true;
      setFadingOut(true);
      doneTimer = window.setTimeout(() => {
        onDone();
      }, FADE_OUT_MS);
    };

    const scheduleExitWhenReady = () => {
      const elapsed = Date.now() - startTime;
      const wait = Math.max(0, MIN_DURATION_MS - elapsed);
      fadeTimer = window.setTimeout(triggerExit, wait);
    };

    // Wait for fonts & initial document load, bounded between 0.8s and 1.5s
    const readyPromise = Promise.all([
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready.catch(() => undefined)
        : Promise.resolve(),
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            window.addEventListener('load', () => resolve(), { once: true });
          }),
    ]);

    let cancelled = false;
    readyPromise.then(() => {
      if (!cancelled && !dismissed) {
        scheduleExitWhenReady();
      }
    });

    // Hard ceiling: exit at MAX_DURATION_MS even if resources are still loading
    const maxTimer = window.setTimeout(triggerExit, MAX_DURATION_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(maxTimer);
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
      if (doneTimer !== undefined) window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      role="status"
      aria-label="旅保通啟動中"
      className={`fixed inset-0 z-[100] bg-primary text-on-primary flex flex-col items-center justify-between px-6 py-12 transition-opacity ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ transitionDuration: `${FADE_OUT_MS}ms` }}
    >
      {/* Top spacer for balanced vertical centering */}
      <div className="h-5" aria-hidden="true" />

      {/* Center logo mark & brand name */}
      <div className="flex flex-col items-center gap-4">
        <div className="splash-mark flex items-center justify-center">
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M36 6 L62 15.5 C62 38.5 52.5 54.5 36 65.5 C19.5 54.5 10 38.5 10 15.5 Z"
              stroke="#F7F5EE"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M36 51 C23 44 21 30 36 18 C51 30 49 44 36 51 Z"
              stroke="#F7F5EE"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M36 23 L36 51"
              stroke="#F7F5EE"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M36 33 L43 29"
              stroke="#F7F5EE"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M36 40 L29 36"
              stroke="#F7F5EE"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1 className="splash-text font-headline text-[24px] font-semibold tracking-[0.12em] text-on-primary">
          旅保通
        </h1>
      </div>

      {/* Bottom tagline at 70% opacity */}
      <p className="splash-text font-body text-[13px] tracking-[0.06em] text-on-primary/70 text-center">
        旅途中，主動守護你的權益
      </p>
    </div>
  );
};
