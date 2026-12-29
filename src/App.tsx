import { useCallback, useEffect, useRef, useState } from 'react';
import { AiChatView } from './components/AiChatView';
import { ClaimPrepView } from './components/ClaimPrepView';
import { ClaimsView } from './components/ClaimsView';
import { CompareView } from './components/CompareView';
import { CoverageView } from './components/CoverageView';
import { DailyCheckinView } from './components/DailyCheckinView';
import { HomeView } from './components/HomeView';
import { LoginSheetModal } from './components/LoginSheetModal';
import { LuggageCheckView } from './components/LuggageCheckView';
import { NavShell } from './components/NavShell';
import { OnboardingFlow } from './components/OnboardingFlow';
import { RecommendationsView } from './components/RecommendationsView';
import { SettingsView } from './components/SettingsView';
import { SosEmergencyView } from './components/SosEmergencyView';
import { SplashScreen } from './components/SplashScreen';
import {
  COVERAGE_ITEMS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_CHECKED_DOC_IDS,
  INITIAL_CLAIM_EVENTS,
  INITIAL_CLAIM_REVIEWS,
  INITIAL_COMPANIONS,
  INITIAL_CREDIT_CARDS,
  INITIAL_DAILY_CHECKINS,
  INITIAL_EVIDENCE_FILES,
  INITIAL_FLIGHTS,
  INITIAL_RECOMMENDATIONS,
  INITIAL_TRIP,
  INITIAL_USER_POLICIES,
  INITIAL_USER_SETTINGS,
  POLICY_PLANS,
} from './data/travelData';
import {
  deleteAllUserData,
  getCurrentUser,
  signOut as authSignOut,
  updateCurrentUser,
} from './services/authService';
import type {
  AppScreen,
  AuthUser,
  ChatMessage,
  Companion,
  CoverageCategory,
  CreditCard,
  DailyCheckin,
  EvidenceFile,
  UserSettings,
} from './types';
import { Icon } from './components/Icon';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PRIMARY_TAB_SCREENS: AppScreen[] = ['home', 'compare', 'coverage', 'ai-chat', 'claims'];

// Only contextual sub-pages opened from feature actions force the login sheet on navigation.
// Primary tabs 'coverage' and 'claims' render their own signed-out explanation + login CTA.
const AUTH_REQUIRED_REASONS: Partial<Record<AppScreen, string>> = {
  'claim-prep': '登入後即可使用理賠準備清單並上傳證據照片。',
  'daily-checkin': '登入後即可進行每日平安關懷回報並同步給旅伴。',
  'luggage-check': '登入後即可使用抵達後行李檢查與事故紀錄功能。',
};

// Ensures the splash screen only appears once on cold launch (never on tab switch or app resume)
let splashCompletedOnce = false;

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => !splashCompletedOnce);
  const [screen, setScreen] = useState<AppScreen>('home');
  const [previousScreen, setPreviousScreen] = useState<AppScreen>('home');
  const [claimPrepCategory, setClaimPrepCategory] = useState<CoverageCategory>('inconvenience');

  const handleSplashDone = useCallback(() => {
    splashCompletedOnce = true;
    setShowSplash(false);
  }, []);

  const trip = INITIAL_TRIP;
  const primaryFlight = INITIAL_FLIGHTS[0];
  const userPolicy = INITIAL_USER_POLICIES[0];

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [showLoginSheet, setShowLoginSheet] = useState(false);
  const [loginReason, setLoginReason] = useState<string | undefined>(undefined);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    const existing = getCurrentUser();
    return Boolean(existing && (!existing.privacyConsentAccepted || !existing.profileCompleted));
  });
  const pendingActionRef = useRef<(() => void) | null>(null);

  const [companions, setCompanions] = useState<Companion[]>(() =>
    loadStored('tc_companions_v1', INITIAL_COMPANIONS)
  );
  const [selectedPolicyIds, setSelectedPolicyIds] = useState<string[]>(() =>
    loadStored('tc_selected_policies_v1', ['cathay-a', 'fubon-b'])
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadStored('tc_chat_messages_v1', INITIAL_CHAT_MESSAGES)
  );
  const [evidenceFiles, setEvidenceFiles] = useState<EvidenceFile[]>(() =>
    loadStored('tc_evidence_v2', INITIAL_EVIDENCE_FILES)
  );
  const [checkedDocIds, setCheckedDocIds] = useState<Record<string, boolean>>(() =>
    loadStored('tc_checked_docs_v1', INITIAL_CHECKED_DOC_IDS)
  );
  const [dailyCheckins, setDailyCheckins] = useState<DailyCheckin[]>(() =>
    loadStored('tc_daily_checkins_v1', INITIAL_DAILY_CHECKINS)
  );
  const [userSettings, setUserSettings] = useState<UserSettings>(() =>
    loadStored('tc_user_settings_v1', INITIAL_USER_SETTINGS)
  );
  const [creditCards, setCreditCards] = useState<CreditCard[]>(() =>
    loadStored('tc_credit_cards_v1', INITIAL_CREDIT_CARDS)
  );

  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('tc_companions_v1', JSON.stringify(companions));
    } catch {
      // Ignore storage quota errors
    }
  }, [companions]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_selected_policies_v1', JSON.stringify(selectedPolicyIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedPolicyIds]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_chat_messages_v1', JSON.stringify(chatMessages));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_evidence_v2', JSON.stringify(evidenceFiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [evidenceFiles]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_checked_docs_v1', JSON.stringify(checkedDocIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedDocIds]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_daily_checkins_v1', JSON.stringify(dailyCheckins));
    } catch {
      // Ignore storage quota errors
    }
  }, [dailyCheckins]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_user_settings_v1', JSON.stringify(userSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [userSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('tc_credit_cards_v1', JSON.stringify(creditCards));
    } catch {
      // Ignore storage quota errors
    }
  }, [creditCards]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const openLoginSheet = useCallback((reason?: string, pendingAction?: () => void) => {
    pendingActionRef.current = pendingAction ?? null;
    setLoginReason(reason);
    setShowLoginSheet(true);
  }, []);

  const requireAuth = useCallback(
    (reason: string, action: () => void) => {
      if (authUser && !showOnboarding) {
        action();
      } else if (authUser && showOnboarding) {
        pendingActionRef.current = action;
      } else {
        openLoginSheet(reason, action);
      }
    },
    [authUser, showOnboarding, openLoginSheet]
  );

  const performNavigate = useCallback(
    (next: AppScreen) => {
      if (next !== screen) {
        if (next === 'sos') {
          setPreviousScreen(screen);
        }
        setScreen(next);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    [screen]
  );

  const handleNavigate = useCallback(
    (next: AppScreen) => {
      const reason = AUTH_REQUIRED_REASONS[next];
      if (reason && !authUser) {
        openLoginSheet(reason, () => performNavigate(next));
        return;
      }
      performNavigate(next);
    },
    [authUser, openLoginSheet, performNavigate]
  );

  const handleOpenClaimPrep = useCallback(
    (category: CoverageCategory) => {
      setClaimPrepCategory(category);
      handleNavigate('claim-prep');
    },
    [handleNavigate]
  );

  const handleAuthenticated = useCallback(
    (user: AuthUser, isNewUser: boolean) => {
      setAuthUser(user);
      setShowLoginSheet(false);
      if (isNewUser || !user.privacyConsentAccepted || !user.profileCompleted) {
        setShowOnboarding(true);
      } else {
        showToast(`歡迎回來，${user.nickname || user.email}`);
        const pending = pendingActionRef.current;
        pendingActionRef.current = null;
        if (pending) pending();
      }
    },
    [showToast]
  );

  const handleOnboardingComplete = useCallback(
    async (data: {
      medicalRecordConsent: boolean;
      nickname: string;
      avatarId: string;
    }) => {
      const now = new Date().toISOString();
      const updated = await updateCurrentUser({
        privacyConsentAccepted: true,
        privacyConsentAt: now,
        profileCompleted: true,
        nickname: data.nickname,
        avatarId: data.avatarId,
      });
      setAuthUser(updated);
      setUserSettings((prev) => ({
        ...prev,
        medicalRecordConsent: data.medicalRecordConsent,
        consentUpdatedAt: now,
      }));
      setShowOnboarding(false);
      showToast(`設定完成，歡迎 ${updated.nickname}！`);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (pending) pending();
    },
    [showToast]
  );

  const handleUpdateProfile = useCallback(async (nickname: string, avatarId: string) => {
    const updated = await updateCurrentUser({ nickname, avatarId });
    setAuthUser(updated);
  }, []);

  const handleSignOut = useCallback(async () => {
    await authSignOut();
    setAuthUser(null);
    setShowOnboarding(false);
    pendingActionRef.current = null;
    performNavigate('home');
    showToast('已登出帳號');
  }, [performNavigate, showToast]);

  const handleDeleteAllData = useCallback(async () => {
    await deleteAllUserData();
    setAuthUser(null);
    setShowOnboarding(false);
    pendingActionRef.current = null;
    setCompanions(INITIAL_COMPANIONS);
    setSelectedPolicyIds(['cathay-a', 'fubon-b']);
    setChatMessages(INITIAL_CHAT_MESSAGES);
    setEvidenceFiles(INITIAL_EVIDENCE_FILES);
    setCheckedDocIds(INITIAL_CHECKED_DOC_IDS);
    setDailyCheckins(INITIAL_DAILY_CHECKINS);
    setUserSettings(INITIAL_USER_SETTINGS);
    setCreditCards(INITIAL_CREDIT_CARDS);
    performNavigate('home');
    showToast('已刪除所有個人資料並登出');
  }, [performNavigate, showToast]);

  const handleAddCompanion = (name: string, phone: string) => {
    const newComp: Companion = {
      id: `c-${Date.now()}`,
      name,
      role: '同行旅伴',
      phone,
      avatarUrl: '',
      initials: name.slice(0, 1),
    };
    setCompanions((prev) => [...prev, newComp]);
  };

  const handleTogglePolicy = (id: string) => {
    setSelectedPolicyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddChatMessage = (msg: ChatMessage) => {
    setChatMessages((prev) => [...prev, msg]);
  };

  const handleInspectPolicyClause = (policyTitle: string) => {
    setPendingChatPrompt(`請說明「${policyTitle}」的班機延誤與行李損失主要理賠條款與注意事項？`);
    handleNavigate('ai-chat');
  };

  const handleAddEvidence = (file: EvidenceFile) => {
    setEvidenceFiles((prev) => [...prev, file]);
  };

  const handleToggleDoc = (docId: string) => {
    setCheckedDocIds((prev) => ({
      ...prev,
      [docId]: !prev[docId],
    }));
  };

  const handleAddCheckin = (checkin: Omit<DailyCheckin, 'id'>) => {
    const newRecord: DailyCheckin = {
      ...checkin,
      id: `dc-${Date.now()}`,
    };
    setDailyCheckins((prev) => [newRecord, ...prev]);
  };

  const handleUpdateSettings = (next: UserSettings) => {
    setUserSettings(next);
  };

  const handleToggleCreditCard = (cardId: string) => {
    setCreditCards((prev) =>
      prev.map((card) =>
        card.id === cardId ? { ...card, activeForTrip: !card.activeForTrip } : card
      )
    );
    showToast('已更新本次旅程使用的信用卡保障');
  };

  const showBottomNav = PRIMARY_TAB_SCREENS.includes(screen);
  const isAuthenticated = Boolean(authUser);

  return (
    <NavShell
      activeScreen={screen}
      trip={trip}
      primaryFlight={primaryFlight}
      onNavigate={handleNavigate}
      showBottomNav={showBottomNav}
    >
      {/* Primary tabs remain mounted to preserve local state (filters, drafts, selections) */}
      <div className={screen === 'home' ? '' : 'hidden'}>
        <HomeView
          trip={trip}
          primaryFlight={primaryFlight}
          userPolicy={userPolicy}
          dailyCheckins={dailyCheckins}
          companions={companions}
          onAddCompanion={handleAddCompanion}
          coverageItems={COVERAGE_ITEMS}
          onNavigate={handleNavigate}
          requireAuth={requireAuth}
          onShowToast={showToast}
        />
      </div>

      <div className={screen === 'compare' ? '' : 'hidden'}>
        <CompareView
          policies={POLICY_PLANS}
          claimReviews={INITIAL_CLAIM_REVIEWS}
          selectedIds={selectedPolicyIds}
          onTogglePolicy={handleTogglePolicy}
          onNavigate={handleNavigate}
          onAskAboutPolicy={handleInspectPolicyClause}
        />
      </div>

      <div className={screen === 'coverage' ? '' : 'hidden'}>
        <CoverageView
          trip={trip}
          userPolicy={userPolicy}
          coverageItems={COVERAGE_ITEMS}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onOpenClaimPrep={handleOpenClaimPrep}
          onNavigate={handleNavigate}
        />
      </div>

      <div className={screen === 'ai-chat' ? '' : 'hidden'}>
        <AiChatView
          messages={chatMessages}
          onAddMessage={handleAddChatMessage}
          onNavigate={handleNavigate}
          pendingPrompt={pendingChatPrompt}
          onClearPendingPrompt={() => setPendingChatPrompt(null)}
        />
      </div>

      <div className={screen === 'claims' ? '' : 'hidden'}>
        <ClaimsView
          trip={trip}
          primaryFlight={primaryFlight}
          userPolicy={userPolicy}
          claimEvents={INITIAL_CLAIM_EVENTS}
          evidenceFiles={evidenceFiles}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onAddEvidence={handleAddEvidence}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      </div>

      {/* Contextual pages */}
      <div className={screen === 'recommendations' ? '' : 'hidden'}>
        <RecommendationsView
          policies={POLICY_PLANS}
          initialRecommendations={INITIAL_RECOMMENDATIONS}
          onNavigate={handleNavigate}
          onInspectClause={handleInspectPolicyClause}
          onShowToast={showToast}
        />
      </div>

      {screen === 'luggage-check' && (
        <LuggageCheckView onNavigate={handleNavigate} onShowToast={showToast} />
      )}

      {screen === 'claim-prep' && (
        <ClaimPrepView
          coverageItems={COVERAGE_ITEMS}
          selectedCategory={claimPrepCategory}
          checkedDocIds={checkedDocIds}
          onToggleDoc={handleToggleDoc}
          onAddEvidence={handleAddEvidence}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {screen === 'daily-checkin' && (
        <DailyCheckinView
          trip={trip}
          primaryFlight={primaryFlight}
          userSettings={userSettings}
          checkins={dailyCheckins}
          companions={companions}
          onAddCheckin={handleAddCheckin}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          authUser={authUser}
          trip={trip}
          userPolicy={userPolicy}
          creditCards={creditCards}
          settings={userSettings}
          onUpdateSettings={handleUpdateSettings}
          onToggleCreditCard={handleToggleCreditCard}
          onUpdateProfile={handleUpdateProfile}
          onSignOut={handleSignOut}
          onDeleteAllData={handleDeleteAllData}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {screen === 'sos' && (
        <SosEmergencyView
          trip={trip}
          userPolicy={userPolicy}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onBack={() => handleNavigate(previousScreen === 'sos' ? 'home' : previousScreen)}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* Login Bottom Sheet */}
      <LoginSheetModal
        open={showLoginSheet}
        reason={loginReason}
        onClose={() => {
          pendingActionRef.current = null;
          setShowLoginSheet(false);
        }}
        onAuthenticated={handleAuthenticated}
        onShowToast={showToast}
      />

      {/* First-Time Onboarding Flow */}
      {authUser && showOnboarding && (
        <OnboardingFlow
          user={authUser}
          onComplete={handleOnboardingComplete}
        />
      )}

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] bg-on-surface text-surface px-4 py-3 rounded-lg shadow-[0_4px_12px_rgba(31,45,34,0.08)] text-[13px] font-medium flex items-center gap-2"
        >
          <Icon name="check_circle" className="text-[18px] text-secondary shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* One-time Launch Splash Screen */}
      {showSplash && <SplashScreen onDone={handleSplashDone} />}
    </NavShell>
  );
}
