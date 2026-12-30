import React from 'react';
import type { AppScreen, Flight, Trip } from '../types';
import { formatTripDatesRange } from '../data/travelData';
import { Icon } from './Icon';

interface NavShellProps {
  activeScreen: AppScreen;
  trip: Trip | null;
  primaryFlight: Flight | null;
  onNavigate: (screen: AppScreen) => void;
  showBottomNav?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: string }> = [
  { id: 'home', label: '首頁', icon: 'home' },
  { id: 'compare', label: '比價', icon: 'balance' },
  { id: 'coverage', label: '我的保障', icon: 'verified_user' },
  { id: 'ai-chat', label: 'AI 問答', icon: 'smart_toy' },
  { id: 'claims', label: '理賠', icon: 'receipt_long' },
];

export const NavShell: React.FC<NavShellProps> = ({
  activeScreen,
  trip,
  primaryFlight,
  onNavigate,
  showBottomNav = true,
  children,
}) => {
  return (
    <div className="min-h-screen bg-page-bg text-on-surface flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail */}
      <aside
        aria-label="桌面導覽欄"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface border-r border-outline-variant p-5 justify-between z-30"
      >
        <div className="flex flex-col gap-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-primary rounded-md p-1"
          >
            <span className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
              <Icon name="flight_takeoff" className="text-[22px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-[17px] font-bold text-on-surface leading-tight">
                旅保通 TravelCare
              </span>
              <span className="font-label text-[11px] text-primary">智慧旅平險同伴</span>
            </div>
          </button>

          {/* Active Trip Pill-free Summary */}
          <div className="rounded-lg bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1">
            {trip ? (
              <>
                <div className="flex items-center justify-between text-[12px] text-on-surface-variant">
                  <span>目前旅程</span>
                  {primaryFlight && (
                    <span className="font-medium text-primary">{primaryFlight.status}</span>
                  )}
                </div>
                <div className="font-title text-[15px] font-semibold text-on-surface">
                  {trip.destination} · {formatTripDatesRange(trip)}
                </div>
                <div className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                  {primaryFlight ? `班機 ${primaryFlight.flightCode}` : '尚未新增航班'}
                </div>
              </>
            ) : (
              <>
                <div className="text-[12px] text-on-surface-variant">目前旅程</div>
                <div className="font-title text-[14px] font-semibold text-on-surface">
                  尚無旅程
                </div>
              </>
            )}
          </div>

          <nav className="flex flex-col gap-1.5" aria-label="主要導覽">
            {NAV_ITEMS.map((item) => {
              const isActive =
                activeScreen === item.id ||
                (item.id === 'compare' && activeScreen === 'recommendations') ||
                (item.id === 'claims' && (activeScreen === 'claim-prep' || activeScreen === 'luggage-check'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-md font-label text-[14px] transition-colors duration-150 min-h-[44px] whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <Icon name={item.icon} className={`text-[21px] ${isActive ? 'filled text-primary' : ''}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('daily-checkin')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border text-[13px] font-medium transition-colors min-h-[44px] ${
              activeScreen === 'daily-checkin'
                ? 'bg-primary-container border-primary/30 text-on-primary-container'
                : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
            }`}
          >
            <span className="flex items-center gap-2">
              <Icon name="health_and_safety" className="text-[18px] text-primary" aria-hidden="true" />
              <span>每日關懷</span>
            </span>
            <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('luggage-check')}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-[13px] font-medium text-on-surface hover:bg-surface-container transition-colors min-h-[44px]"
          >
            <span className="flex items-center gap-2">
              <Icon name="luggage" className="text-[18px] text-primary" aria-hidden="true" />
              <span>快速行李檢查</span>
            </span>
            <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border text-[13px] font-medium transition-colors min-h-[44px] ${
              activeScreen === 'settings'
                ? 'bg-primary-container border-primary/30 text-on-primary-container'
                : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
            }`}
          >
            <span className="flex items-center gap-2">
              <Icon name="settings" className="text-[18px] text-primary" aria-hidden="true" />
              <span>設定</span>
            </span>
            <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-label text-[14px] font-semibold shadow-sm transition-all min-h-[48px] ${
              activeScreen === 'sos'
                ? 'bg-emergency text-on-emergency ring-1 ring-emergency/40'
                : 'bg-emergency text-on-emergency hover:opacity-95'
            }`}
          >
            <Icon name="emergency_share" className="text-[20px]" aria-hidden="true" />
            <span>SOS 緊急救援</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
          {children}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (5 Tabs) */}
      {showBottomNav && (
        <nav
          aria-label="主要導覽"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-outline-variant shadow-none"
        >
          <div className="max-w-md mx-auto grid grid-cols-5 h-16">
            {NAV_ITEMS.map((item) => {
              const isActive =
                activeScreen === item.id ||
                (item.id === 'compare' && activeScreen === 'recommendations') ||
                (item.id === 'claims' && (activeScreen === 'claim-prep' || activeScreen === 'luggage-check'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 ${
                    isActive
                      ? 'text-primary'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  <Icon name={item.icon} className={`text-[22px] ${isActive ? 'filled' : ''}`} aria-hidden="true" />
                  <span className="font-label text-[11px] font-medium whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
