import { useCallback, useEffect, useRef, useState } from 'react';
import { AiChatView } from './components/AiChatView';
import { ClaimPrepView } from './components/ClaimPrepView';
import { ClaimsView } from './components/ClaimsView';
import { CompareView } from './components/CompareView';
import { CoverageView } from './components/CoverageView';
import { CreditCardsView } from './components/CreditCardsView';
import { DailyCheckinView } from './components/DailyCheckinView';
import { HomeView } from './components/HomeView';
import { LoginSheetModal } from './components/LoginSheetModal';
import { LuggageCheckView } from './components/LuggageCheckView';
import { NavShell } from './components/NavShell';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { RecommendationsView } from './components/RecommendationsView';
import { SettingsView } from './components/SettingsView';
import { SosEmergencyView } from './components/SosEmergencyView';
import { SplashScreen } from './components/SplashScreen';
import {
  addUserCard,
  deleteUserCard,
  fetchUserCardsWithCoverages,
  toggleUserCardActive,
} from './services/cardService';
import { fetchDailyCheckins, saveDailyCheckin } from './services/checkinService';
import { fetchTripCompanions } from './services/companionService';
import {
  addEmergencyContact,
  deleteEmergencyContact,
  fetchEmergencyContacts,
} from './services/emergencyContactService';
import {
  createIncident,
  deleteEvidenceFile,
  fetchChecklistsByIncidents,
  fetchEvidenceByIncidents,
  fetchIncidents,
  toggleChecklistItem,
  updateIncidentStatus,
  uploadEvidenceFile,
} from './services/incidentService';
import { fetchPolicyCatalog } from './services/policyService';
import { cleanupPushOnSignOut } from './services/pushService';
import {
  DEFAULT_USER_SETTINGS,
  fetchUserSettings,
  updateUserSettings,
} from './services/settingsService';
import {
  createFlight,
  createTrip,
  deleteFlight,
  fetchUpcomingTripWithFlights,
  fetchUserTrips,
  joinTripByCode,
  refreshFlightStatus,
  reportFlightIssue,
  saveManualDepartureDelay,
} from './services/tripService';
import {
  createUserPolicy,
  deleteUserPolicy,
  fetchUserPolicies,
  updateUserPolicy,
} from './services/userPolicyService';
import {
  deleteAllUserData,
  getCurrentUser,
  signOut as authSignOut,
  subscribeToAuthStateChange,
  updateCurrentUser,
  updatePassword,
} from './services/authService';
import type {
  AppScreen,
  AuthUser,
  ChatMessage,
  ClaimStatus,
  Companion,
  CoverageCategory,
  CreateFlightInput,
  CreateIncidentInput,
  CreateIncidentPreset,
  CreateTripInput,
  CreateUserPolicyInput,
  DailyCheckin,
  DbEmergencyContact,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
  Flight,
  FlightStatus,
  PolicyCatalogData,
  Trip,
  UserCardItem,
  UserPolicy,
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
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPath = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const [showSplash, setShowSplash] = useState<boolean>(() => !splashCompletedOnce);
  const [screen, setScreen] = useState<AppScreen>('home');
  const [previousScreen, setPreviousScreen] = useState<AppScreen>('home');
  const [claimPrepCategory, setClaimPrepCategory] = useState<CoverageCategory>('inconvenience');

  const handleSplashDone = useCallback(() => {
    splashCompletedOnce = true;
    setShowSplash(false);
  }, []);

  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [trip, setTrip] = useState<Trip | null>(null);
  const [userTrips, setUserTrips] = useState<Trip[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [tripLoading, setTripLoading] = useState<boolean>(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const primaryFlight = flights[0] ?? null;
  const [userPolicies, setUserPolicies] = useState<UserPolicy[]>([]);
  const userPolicy = userPolicies[0] ?? null;
  const [showLoginSheet, setShowLoginSheet] = useState(false);
  const [loginReason, setLoginReason] = useState<string | undefined>(undefined);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    const existing = getCurrentUser();
    return Boolean(existing && (!existing.privacyConsentAccepted || !existing.profileCompleted));
  });
  const [showPasswordRecovery, setShowPasswordRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [savingRecovery, setSavingRecovery] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const pendingNotifRouteRef = useRef<{
    screen: AppScreen;
    incidentId: string | null;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetScreen = params.get('screen') as AppScreen | null;
    const targetIncident = params.get('incident');
    const validScreens: AppScreen[] = [
      'home',
      'compare',
      'coverage',
      'ai-chat',
      'claims',
      'recommendations',
      'luggage-check',
      'claim-prep',
      'sos',
      'daily-checkin',
      'credit-cards',
      'settings',
    ];
    if (targetScreen && validScreens.includes(targetScreen)) {
      pendingNotifRouteRef.current = {
        screen: targetScreen,
        incidentId: targetIncident,
      };
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    return subscribeToAuthStateChange(
      (user) => {
        setAuthUser(user);
        if (user) {
          setShowLoginSheet(false);
          const needsOnboarding = !user.privacyConsentAccepted || !user.profileCompleted;
          setShowOnboarding(needsOnboarding);
          if (!needsOnboarding) {
            const pending = pendingActionRef.current;
            pendingActionRef.current = null;
            if (pending) pending();
          }
        } else {
          setShowOnboarding(false);
        }
      },
      () => {
        setRecoveryError(null);
        setNewPassword('');
        setConfirmNewPassword('');
        setShowPasswordRecovery(true);
      }
    );
  }, []);

  const [companions, setCompanions] = useState<Companion[]>([]);
  const [selectedPolicyIds, setSelectedPolicyIds] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [incidents, setIncidents] = useState<DbIncident[]>([]);
  const [checklistItems, setChecklistItems] = useState<DbIncidentChecklistItem[]>([]);
  const [evidenceFiles, setEvidenceFiles] = useState<DbEvidenceRow[]>([]);
  const [focusIncidentId, setFocusIncidentId] = useState<string | null>(null);
  const [createIncidentPreset, setCreateIncidentPreset] = useState<CreateIncidentPreset | null>(
    null
  );
  const [delayHoursByFlightId, setDelayHoursByFlightId] = useState<Record<string, number>>({});
  const [delayMetaByFlightId, setDelayMetaByFlightId] = useState<
    Record<string, { delayMinutes: number; isEstimated: boolean }>
  >({});
  const [dailyCheckins, setDailyCheckins] = useState<DailyCheckin[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings>(() => ({
    ...DEFAULT_USER_SETTINGS,
  }));
  const [userCards, setUserCards] = useState<UserCardItem[]>([]);
  const [userCardsLoading, setUserCardsLoading] = useState<boolean>(false);
  const [emergencyContacts, setEmergencyContacts] = useState<DbEmergencyContact[]>([]);

  // Clean up legacy localStorage keys once on startup
  useEffect(() => {
    try {
      localStorage.removeItem('tc_credit_cards_v1');
      localStorage.removeItem('tc_selected_policies_v1');
      localStorage.removeItem('tc_chat_messages_v1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [policyCatalog, setPolicyCatalog] = useState<PolicyCatalogData | null>(null);
  const [policyCatalogLoading, setPolicyCatalogLoading] = useState<boolean>(true);
  const [policyCatalogError, setPolicyCatalogError] = useState<string | null>(null);

  const loadTripData = useCallback(async () => {
    setTripLoading(true);
    setTripError(null);
    try {
      const [{ trip: nextTrip, flights: nextFlights }, allTrips] = await Promise.all([
        fetchUpcomingTripWithFlights(),
        fetchUserTrips(),
      ]);
      setTrip(nextTrip);
      setFlights(nextFlights);
      setUserTrips(allTrips);
    } catch (err) {
      setTrip(null);
      setFlights([]);
      setUserTrips([]);
      setTripError(err instanceof Error ? err.message : '無法讀取旅程資料，請稍後再試。');
    } finally {
      setTripLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authUser) {
      void loadTripData();
    } else {
      setTrip(null);
      setUserTrips([]);
      setFlights([]);
      setTripError(null);
      setTripLoading(false);
    }
  }, [authUser, loadTripData]);

  const loadPolicyCatalog = useCallback(async () => {
    setPolicyCatalogLoading(true);
    setPolicyCatalogError(null);
    try {
      const data = await fetchPolicyCatalog();
      setPolicyCatalog(data);
    } catch (err) {
      setPolicyCatalog(null);
      setPolicyCatalogError(
        err instanceof Error ? err.message : '讀取保單資料失敗，請稍後再試。'
      );
    } finally {
      setPolicyCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPolicyCatalog();
  }, [loadPolicyCatalog]);

  useEffect(() => {
    if (!authUser || !trip) {
      setEmergencyContacts([]);
      return;
    }
    let cancelled = false;
    fetchEmergencyContacts(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setEmergencyContacts(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 emergency_contacts 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser) {
      setUserSettings({ ...DEFAULT_USER_SETTINGS });
      return;
    }
    let cancelled = false;
    fetchUserSettings()
      .then((loaded) => {
        if (!cancelled) {
          setUserSettings(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 user_settings 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !trip) {
      setDailyCheckins([]);
      return;
    }
    let cancelled = false;
    fetchDailyCheckins(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setDailyCheckins(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 daily_checkins 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser || !trip) {
      setCompanions([]);
      return;
    }
    let cancelled = false;
    fetchTripCompanions(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setCompanions(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 trip_members 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser || !trip) {
      setEmergencyContacts([]);
      return;
    }
    let cancelled = false;
    fetchEmergencyContacts(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setEmergencyContacts(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 emergency_contacts 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser) {
      setUserPolicies([]);
      return;
    }
    let cancelled = false;
    fetchUserPolicies()
      .then((loaded) => {
        if (!cancelled) {
          setUserPolicies(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 user_policies 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]);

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
    if (!authUser || !trip) {
      setEmergencyContacts([]);
      return;
    }
    let cancelled = false;
    fetchEmergencyContacts(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setEmergencyContacts(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 emergency_contacts 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser) {
      setIncidents([]);
      setChecklistItems([]);
      setEvidenceFiles([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const loadedIncidents = await fetchIncidents();
        if (cancelled) return;
        setIncidents(loadedIncidents);
        const ids = loadedIncidents.map((i) => i.id);
        const [loadedChecklist, loadedEvidence] = await Promise.all([
          fetchChecklistsByIncidents(ids),
          fetchEvidenceByIncidents(ids),
        ]);
        if (cancelled) return;
        setChecklistItems(loadedChecklist);
        setEvidenceFiles(loadedEvidence);
      } catch (err) {
        console.warn('讀取 incidents / evidence 失敗：', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !trip) {
      setEmergencyContacts([]);
      return;
    }
    let cancelled = false;
    fetchEmergencyContacts(trip.id)
      .then((loaded) => {
        if (!cancelled) {
          setEmergencyContacts(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 emergency_contacts 失敗：', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, trip]);

  useEffect(() => {
    if (!authUser) {
      setUserCards([]);
      setUserCardsLoading(false);
      return;
    }
    let cancelled = false;
    setUserCardsLoading(true);
    fetchUserCardsWithCoverages()
      .then((loaded) => {
        if (!cancelled) {
          setUserCards(loaded);
        }
      })
      .catch((err) => {
        console.warn('讀取 user_cards 失敗：', err);
      })
      .finally(() => {
        if (!cancelled) {
          setUserCardsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const handleCreateTrip = useCallback(
    async (input: CreateTripInput) => {
      const created = await createTrip(input);
      setTrip(created);
      setFlights([]);
      showToast(`已新增 ${created.destination} 旅程`);
    },
    [showToast]
  );

  const handleCreateFlight = useCallback(
    async (input: CreateFlightInput) => {
      const created = await createFlight(input);
      setFlights((prev) =>
        [...prev, created].sort((a, b) =>
          `${a.flightDate} ${a.scheduledDeparture}`.localeCompare(
            `${b.flightDate} ${b.scheduledDeparture}`
          )
        )
      );
      showToast(`已新增航班 ${created.flightCode}`);
    },
    [showToast]
  );

  const handleReportFlightIssue = useCallback(
    async (flight: Flight, issue: { status: '延誤' | '取消'; delayHours?: number }) => {
      const updated = await reportFlightIssue(flight, issue);
      setFlights((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      showToast(`已回報 ${updated.flightCode} 狀態為「${updated.status}」`);
    },
    [showToast]
  );

  const handleDeleteFlight = useCallback(
    async (flightId: string) => {
      await deleteFlight(flightId);
      setFlights((prev) => prev.filter((f) => f.id !== flightId));
      showToast('已刪除航班');
    },
    [showToast]
  );

  const handleSaveManualDepartureDelay = useCallback(
    async (flight: Flight, delayHours: number) => {
      const updated = await saveManualDepartureDelay(flight, delayHours);
      setFlights((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      showToast(`已儲存 ${updated.flightCode} 起飛延誤時數`);
    },
    [showToast]
  );

  const handleRefreshFlightStatus = useCallback(
    async (flightId: string, silent = false) => {
      try {
        const {
          flight: updated,
          delayHours,
          delayMinutes,
          isEstimatedDelay,
        } = await refreshFlightStatus(flightId);
        setFlights((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        if (delayHours !== null) {
          setDelayHoursByFlightId((prev) => ({ ...prev, [flightId]: delayHours }));
        }
        if (delayMinutes !== null) {
          setDelayMetaByFlightId((prev) => ({
            ...prev,
            [flightId]: { delayMinutes, isEstimated: isEstimatedDelay },
          }));
        }
        if (!silent) {
          showToast(`已更新 ${updated.flightCode} 即時狀態：${updated.status || '尚未更新'}`);
        }
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : '更新航班狀態失敗');
        }
        throw err;
      }
    },
    [showToast]
  );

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

  useEffect(() => {
    const pending = pendingNotifRouteRef.current;
    if (!pending) return;
    if (!authUser) {
      openLoginSheet('登入後即可查看通知內容。');
      return;
    }
    pendingNotifRouteRef.current = null;
    if (pending.incidentId) {
      setFocusIncidentId(pending.incidentId);
    }
    performNavigate(pending.screen);
  }, [authUser, openLoginSheet, performNavigate]);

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
      const nextSettings: UserSettings = {
        ...userSettings,
        medicalRecordConsent: data.medicalRecordConsent,
        consentUpdatedAt: now,
      };
      const savedSettings = await updateUserSettings(nextSettings);
      setUserSettings(savedSettings);
      setShowOnboarding(false);
      showToast(`設定完成，歡迎 ${updated.nickname}！`);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (pending) pending();
    },
    [showToast, userSettings]
  );

  const handleUpdateProfile = useCallback(
    async (nickname: string, avatarId: string, phone?: string) => {
      const updated = await updateCurrentUser({ nickname, avatarId, phone });
      setAuthUser(updated);
      if (trip) {
        try {
          const refreshed = await fetchTripCompanions(trip.id);
          setCompanions(refreshed);
        } catch {
          // Ignore refresh error
        }
      }
    },
    [trip]
  );

  const handleCreateUserPolicy = useCallback(
    async (input: CreateUserPolicyInput) => {
      const created = await createUserPolicy(input);
      setUserPolicies((prev) => [created, ...prev]);
      showToast(
        created.policyNumber
          ? `已新增保單 ${created.policyNumber}`
          : `已新增保單 ${created.insurerDisplay}`
      );
    },
    [showToast]
  );

  const handleUpdateUserPolicy = useCallback(
    async (userPolicyId: string, input: CreateUserPolicyInput) => {
      const updated = await updateUserPolicy(userPolicyId, input);
      setUserPolicies((prev) =>
        prev.map((up) => (up.id === updated.id ? updated : up))
      );
      showToast('已更新保單資料');
    },
    [showToast]
  );

  const handleDeleteUserPolicy = useCallback(
    async (userPolicyId: string) => {
      await deleteUserPolicy(userPolicyId);
      setUserPolicies((prev) => prev.filter((up) => up.id !== userPolicyId));
      showToast('已刪除保單');
    },
    [showToast]
  );

  const handleJoinTripByCode = useCallback(
    async (code: string) => {
      await joinTripByCode(code);
      await loadTripData();
      showToast('已加入旅程！');
    },
    [loadTripData, showToast]
  );

  const handleSignOut = useCallback(async () => {
    await cleanupPushOnSignOut();
    await authSignOut();
    setAuthUser(null);
    setUserSettings({ ...DEFAULT_USER_SETTINGS });
    setDailyCheckins([]);
    setCompanions([]);
    setUserPolicies([]);
    setIncidents([]);
    setChecklistItems([]);
    setEvidenceFiles([]);
    setUserCards([]);
    setEmergencyContacts([]);
    setSelectedPolicyIds([]);
    setChatMessages([]);
    setShowOnboarding(false);
    pendingActionRef.current = null;
    performNavigate('home');
    showToast('已登出帳號');
  }, [performNavigate, showToast]);

  const handleDeleteAllData = useCallback(async () => {
    await cleanupPushOnSignOut();
    await deleteAllUserData();
    setAuthUser(null);
    setShowOnboarding(false);
    pendingActionRef.current = null;
    setCompanions([]);
    setUserPolicies([]);
    setIncidents([]);
    setChecklistItems([]);
    setEvidenceFiles([]);
    setSelectedPolicyIds([]);
    setChatMessages([]);
    setDailyCheckins([]);
    setUserSettings({ ...DEFAULT_USER_SETTINGS });
    setUserCards([]);
    setEmergencyContacts([]);
    performNavigate('home');
    showToast('已刪除所有個人資料並登出');
  }, [performNavigate, showToast]);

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

  const handleCreateIncident = useCallback(
    async (input: CreateIncidentInput) => {
      const { incident, checklist } = await createIncident(input);
      setIncidents((prev) => [incident, ...prev]);
      if (checklist.length > 0) {
        setChecklistItems((prev) => [...prev, ...checklist]);
      }
      showToast(`已新增事故「${incident.item}」`);
      return incident;
    },
    [showToast]
  );

  const handleUpdateIncidentStatus = useCallback(
    async (
      incidentId: string,
      status: ClaimStatus,
      extra?: { paidAt?: string | null; paidAmount?: number | null }
    ) => {
      const updated = await updateIncidentStatus(incidentId, status, extra);
      setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      showToast(`已將理賠狀態更新為「${updated.status}」`);
    },
    [showToast]
  );

  const handleToggleChecklistItem = useCallback(
    async (checklistId: string, done: boolean) => {
      const updated = await toggleChecklistItem(checklistId, done);
      setChecklistItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    },
    []
  );

  const handleUploadEvidence = useCallback(
    async (params: {
      file: File;
      incidentId: string;
      docType: string;
      checklistId?: string;
    }) => {
      let lat: number | null = null;
      let lng: number | null = null;
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              timeout: 3000,
              enableHighAccuracy: true,
            });
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        } catch {
          // Ignore if location permission is denied or unavailable
        }
      }

      const takenAt = params.file.lastModified
        ? new Date(params.file.lastModified).toISOString()
        : new Date().toISOString();

      const { evidence, updatedChecklist } = await uploadEvidenceFile({
        ...params,
        takenAt,
        lat,
        lng,
      });
      setEvidenceFiles((prev) => [evidence, ...prev]);
      if (updatedChecklist) {
        setChecklistItems((prev) =>
          prev.map((item) => (item.id === updatedChecklist.id ? updatedChecklist : item))
        );
      }
      showToast('已上傳照片至證據收納夾！');
    },
    [showToast]
  );

  const handleDeleteEvidence = useCallback(
    async (evidenceId: string) => {
      const { deletedEvidenceId, updatedChecklists } = await deleteEvidenceFile(evidenceId);
      setEvidenceFiles((prev) => prev.filter((ev) => ev.id !== deletedEvidenceId));
      if (updatedChecklists.length > 0) {
        const updatedMap = new Map(updatedChecklists.map((c) => [c.id, c]));
        setChecklistItems((prev) =>
          prev.map((item) => updatedMap.get(item.id) ?? item)
        );
      }
      showToast('已刪除照片');
    },
    [showToast]
  );

  const handleAddCheckin = useCallback(
    async (checkin: Omit<DailyCheckin, 'id'>) => {
      if (!checkin.tripId) {
        showToast('請先新增一趟旅程再進行每日關懷回報');
        throw new Error('請先新增旅程');
      }
      if (checkin.status === 'unwell' && !userSettings.medicalRecordConsent) {
        showToast('請先至設定開啟「同意記錄就醫狀況」後再回報身體不適');
        throw new Error('尚未同意記錄就醫狀況');
      }
      try {
        const { checkin: saved, updated } = await saveDailyCheckin(checkin);
        setDailyCheckins((prev) => {
          const rest = prev.filter((item) => item.id !== saved.id);
          return [saved, ...rest].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
        });
        showToast(
          saved.status === 'need_help'
            ? '已送出求助回報，建議立即前往 SOS 緊急救援'
            : updated
            ? '已更新今日平安關懷回報'
            : '已完成每日平安關懷回報'
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : '送出回報失敗，請稍後再試';
        showToast(message);
        throw err;
      }
    },
    [showToast, userSettings.medicalRecordConsent]
  );

  const handleUpdateSettings = useCallback(
    async (next: UserSettings) => {
      const previous = userSettings;
      setUserSettings(next);
      if (!authUser) return;
      try {
        const saved = await updateUserSettings(next);
        setUserSettings(saved);
      } catch (err) {
        setUserSettings(previous);
        showToast(err instanceof Error ? err.message : '更新設定失敗，請稍後再試');
      }
    },
    [authUser, showToast, userSettings]
  );

  const handleAddUserCard = useCallback(
    async (input: { cardId: string }) => {
      const created = await addUserCard(input);
      setUserCards((prev) => [created, ...prev]);
      showToast(`已新增信用卡 ${created.bankName} ${created.cardName}`);
    },
    [showToast]
  );

  const handleToggleCreditCard = useCallback(
    async (cardId: string, nextActive?: boolean) => {
      const target = userCards.find((c) => c.id === cardId);
      if (!target) return;
      const desired = nextActive !== undefined ? nextActive : !target.activeForTrip;
      setUserCards((prev) =>
        prev.map((card) =>
          card.id === cardId ? { ...card, activeForTrip: desired } : card
        )
      );
      try {
        await toggleUserCardActive(cardId, desired);
        showToast('已更新本次旅程使用的信用卡保障');
      } catch (err) {
        setUserCards((prev) =>
          prev.map((card) =>
            card.id === cardId ? { ...card, activeForTrip: target.activeForTrip } : card
          )
        );
        showToast(err instanceof Error ? err.message : '更新信用卡狀態失敗');
      }
    },
    [showToast, userCards]
  );

  const handleDeleteUserCard = useCallback(
    async (userCardId: string) => {
      await deleteUserCard(userCardId);
      setUserCards((prev) => prev.filter((c) => c.id !== userCardId));
      showToast('已移除信用卡');
    },
    [showToast]
  );

  const handleAddEmergencyContact = useCallback(
    async (input: { name: string; phone: string; relation?: string }) => {
      if (!trip) {
        throw new Error('請先建立行程');
      }
      const created = await addEmergencyContact({
        tripId: trip.id,
        ...input,
      });
      setEmergencyContacts((prev) => [...prev, created]);
      showToast(`已新增緊急聯絡人 ${created.name}`);
    },
    [showToast, trip]
  );

  const handleDeleteEmergencyContact = useCallback(
    async (contactId: string) => {
      await deleteEmergencyContact(contactId);
      setEmergencyContacts((prev) => prev.filter((c) => c.id !== contactId));
      showToast('已刪除緊急聯絡人');
    },
    [showToast]
  );

  const showBottomNav = PRIMARY_TAB_SCREENS.includes(screen);
  const isAuthenticated = Boolean(authUser);

  if (pathname === '/privacy') {
    return <PrivacyPolicyView onBack={() => navigateToPath('/')} />;
  }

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
          flights={flights}
          primaryFlight={primaryFlight}
          tripLoading={tripLoading}
          tripError={tripError}
          isAuthenticated={isAuthenticated}
          onRetryTrip={() => void loadTripData()}
          onCreateTrip={handleCreateTrip}
          onCreateFlight={handleCreateFlight}
          onReportFlightIssue={handleReportFlightIssue}
          onSaveManualDepartureDelay={handleSaveManualDepartureDelay}
          onDeleteFlight={handleDeleteFlight}
          onRefreshFlight={handleRefreshFlightStatus}
          delayHoursByFlightId={delayHoursByFlightId}
          delayMetaByFlightId={delayMetaByFlightId}
          onJoinTripByCode={handleJoinTripByCode}
          authUser={authUser}
          userPolicy={userPolicy}
          userPolicies={userPolicies}
          policyCatalog={policyCatalog}
          emergencyContacts={emergencyContacts}
          incidents={incidents}
          onOpenIncident={(incidentId) => {
            setFocusIncidentId(incidentId);
            handleNavigate('claims');
          }}
          onCreateClaimFromFlight={(preset) => {
            setCreateIncidentPreset(preset);
            handleNavigate('claims');
          }}
          dailyCheckins={dailyCheckins}
          userSettings={userSettings}
          companions={companions}
          coverageItems={(policyCatalog?.coverageItemRefs ?? []).map((ref) => {
            const category =
              ref.category_code === 'travel_accident' ||
              ref.category_code === 'medical' ||
              ref.category_code === 'inconvenience' ||
              ref.category_code === 'liability'
                ? ref.category_code
                : 'inconvenience';
            return {
              id: ref.item_code,
              category,
              title: ref.item,
              icon: 'shield',
              covered: userPolicies.some((up) => {
                const p = policyCatalog?.policies.find(
                  (cp) => cp.tii_product_id === (up.tiiProductId || up.planId)
                );
                return p?.coverages.some(
                  (c) => c.item_code === ref.item_code || c.item === ref.item
                );
              }),
              limitLabel: '依保單內容',
              summary: '',
              detail: '',
              triggerCondition: '',
              requiredDocs: [],
              clauseRef: '',
              policySource: '',
              estimatedPayoutText: '依保單內容',
            };
          })}
          onNavigate={handleNavigate}
          requireAuth={requireAuth}
          onShowToast={showToast}
        />
      </div>

      <div className={screen === 'compare' ? '' : 'hidden'}>
        <CompareView
          catalog={policyCatalog}
          tripDestination={trip?.destination}
          loading={policyCatalogLoading}
          error={policyCatalogError}
          onRetry={() => void loadPolicyCatalog()}
          selectedIds={selectedPolicyIds}
          onTogglePolicy={handleTogglePolicy}
          onNavigate={handleNavigate}
          onAskAboutPolicy={handleInspectPolicyClause}
        />
      </div>

      <div className={screen === 'coverage' ? '' : 'hidden'}>
        <CoverageView
          trip={trip}
          catalog={policyCatalog}
          userPolicies={userPolicies}
          userCards={userCards}
          onCreateUserPolicy={handleCreateUserPolicy}
          onUpdateUserPolicy={handleUpdateUserPolicy}
          onDeleteUserPolicy={handleDeleteUserPolicy}
          loading={policyCatalogLoading}
          error={policyCatalogError}
          onRetry={() => void loadPolicyCatalog()}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onOpenClaimPrep={handleOpenClaimPrep}
          onNavigate={handleNavigate}
        />
      </div>

      <div className={screen === 'ai-chat' ? '' : 'hidden'}>
        <AiChatView
          messages={chatMessages}
          selectedProductIds={(policyCatalog?.policies ?? [])
            .map((p) => p.tii_product_id)
            .filter((id) => selectedPolicyIds.includes(id))}
          onAddMessage={handleAddChatMessage}
          onNavigate={handleNavigate}
          requireAuth={requireAuth}
          pendingPrompt={pendingChatPrompt}
          onClearPendingPrompt={() => setPendingChatPrompt(null)}
        />
      </div>

      <div className={screen === 'claims' ? '' : 'hidden'}>
        <ClaimsView
          trip={trip}
          userTrips={userTrips}
          flights={flights}
          primaryFlight={primaryFlight}
          userPolicy={userPolicy}
          userPolicies={userPolicies}
          policyCatalog={policyCatalog}
          incidents={incidents}
          focusIncidentId={focusIncidentId}
          onClearFocusIncident={() => setFocusIncidentId(null)}
          createIncidentPreset={createIncidentPreset}
          onClearCreateIncidentPreset={() => setCreateIncidentPreset(null)}
          checklistItems={checklistItems}
          evidenceFiles={evidenceFiles}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onCreateIncident={handleCreateIncident}
          onUpdateIncidentStatus={handleUpdateIncidentStatus}
          onUploadEvidence={handleUploadEvidence}
          onDeleteEvidence={handleDeleteEvidence}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      </div>

      {/* Contextual pages */}
      <div className={screen === 'recommendations' ? '' : 'hidden'}>
        <RecommendationsView
          catalog={policyCatalog}
          tripDestination={trip?.destination}
          onNavigate={handleNavigate}
          onInspectClause={handleInspectPolicyClause}
          requireAuth={requireAuth}
          onShowToast={showToast}
        />
      </div>

      {screen === 'luggage-check' && (
        <LuggageCheckView
          destination={trip?.destination}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {screen === 'claim-prep' && (
        <ClaimPrepView
          incidents={incidents}
          checklistItems={checklistItems}
          evidenceFiles={evidenceFiles}
          userPolicies={userPolicies}
          policyCatalog={policyCatalog}
          onToggleChecklistItem={handleToggleChecklistItem}
          onUploadEvidence={handleUploadEvidence}
          onDeleteEvidence={handleDeleteEvidence}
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

      {screen === 'credit-cards' && (
        <CreditCardsView
          userCards={userCards}
          loading={userCardsLoading}
          isAuthenticated={isAuthenticated}
          onRequestLogin={(reason) => openLoginSheet(reason)}
          onAddCard={handleAddUserCard}
          onToggleCardActive={handleToggleCreditCard}
          onDeleteCard={handleDeleteUserCard}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          authUser={authUser}
          trip={trip}
          userPolicy={userPolicy}
          userPolicies={userPolicies}
          policyCatalog={policyCatalog}
          onCreateUserPolicy={handleCreateUserPolicy}
          userCards={userCards}
          settings={userSettings}
          onUpdateSettings={handleUpdateSettings}
          onToggleCreditCard={(id) => void handleToggleCreditCard(id)}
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
          emergencyContacts={emergencyContacts}
          onAddEmergencyContact={handleAddEmergencyContact}
          onDeleteEmergencyContact={handleDeleteEmergencyContact}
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
      {authUser && showOnboarding && !showPasswordRecovery && (
        <OnboardingFlow
          user={authUser}
          onComplete={handleOnboardingComplete}
        />
      )}

      {/* Password Recovery Modal */}
      {showPasswordRecovery && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="設定新密碼"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setRecoveryError(null);
              if (newPassword.length < 6) {
                setRecoveryError('密碼太短，至少需要 6 碼');
                return;
              }
              if (newPassword !== confirmNewPassword) {
                setRecoveryError('兩次輸入的密碼不一致');
                return;
              }
              setSavingRecovery(true);
              void updatePassword(newPassword)
                .then(() => {
                  setShowPasswordRecovery(false);
                  setNewPassword('');
                  setConfirmNewPassword('');
                  if (window.location.pathname === '/reset-password') {
                    window.history.replaceState(null, '', '/');
                  }
                  showToast('已更新密碼，請使用新密碼登入');
                })
                .catch((err) => {
                  setRecoveryError(
                    err instanceof Error ? err.message : '更新密碼失敗，請稍後再試'
                  );
                })
                .finally(() => {
                  setSavingRecovery(false);
                });
            }}
            className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                設定新密碼
              </h2>
              <button
                type="button"
                onClick={() => setShowPasswordRecovery(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                新密碼（至少 6 碼）
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="請輸入新密碼"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                確認新密碼
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="請再次輸入新密碼"
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            {recoveryError && (
              <p className="text-[12px] text-emergency font-medium">{recoveryError}</p>
            )}
            <button
              type="submit"
              disabled={savingRecovery}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {savingRecovery ? '更新中…' : '確認更新密碼'}
            </button>
          </form>
        </div>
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
