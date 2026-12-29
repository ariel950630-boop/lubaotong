import type { AuthProvider, AuthUser, AvatarOption } from '../types';

/**
 * Auth service layer.
 * Currently uses localStorage to simulate authentication flows.
 * Replace each method's implementation with Supabase Auth SDK calls later
 * (e.g. supabase.auth.signInWithOAuth, supabase.auth.signInWithOtp, supabase.auth.signOut).
 */

const SESSION_KEY = 'tc_auth_user_v1';
const ACCOUNTS_KEY = 'tc_auth_accounts_v1';

const APP_DATA_STORAGE_KEYS = [
  SESSION_KEY,
  ACCOUNTS_KEY,
  'tc_companions_v1',
  'tc_selected_policies_v1',
  'tc_chat_messages_v1',
  'tc_evidence_v2',
  'tc_checked_docs_v1',
  'tc_daily_checkins_v1',
  'tc_user_settings_v1',
  'tc_credit_cards_v1',
];

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'avatar-flight',
    label: '旅人',
    icon: 'flight_takeoff',
    bgClass: 'bg-primary-container',
    textClass: 'text-primary',
  },
  {
    id: 'avatar-explore',
    label: '探索',
    icon: 'explore',
    bgClass: 'bg-secondary-container',
    textClass: 'text-on-secondary-container',
  },
  {
    id: 'avatar-luggage',
    label: '背包',
    icon: 'luggage',
    bgClass: 'bg-warning-container',
    textClass: 'text-on-warning-container',
  },
  {
    id: 'avatar-camera',
    label: '攝影',
    icon: 'photo_camera',
    bgClass: 'bg-primary',
    textClass: 'text-on-primary',
  },
  {
    id: 'avatar-landscape',
    label: '山海',
    icon: 'landscape',
    bgClass: 'bg-secondary',
    textClass: 'text-on-primary',
  },
  {
    id: 'avatar-smile',
    label: '微笑',
    icon: 'sentiment_satisfied',
    bgClass: 'bg-surface-container-high',
    textClass: 'text-on-surface',
  },
];

export function getAvatarOption(avatarId: string): AvatarOption {
  return AVATAR_OPTIONS.find((item) => item.id === avatarId) ?? AVATAR_OPTIONS[0];
}

function loadAccounts(): Record<string, AuthUser> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, AuthUser>;
  } catch {
    return {};
  }
}

function saveAccounts(accounts: Record<string, AuthUser>): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function persistSession(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function createOrResumeUser(email: string, provider: AuthProvider): {
  user: AuthUser;
  isNewUser: boolean;
} {
  const normalizedEmail = email.trim().toLowerCase();
  const accounts = loadAccounts();
  const existing = accounts[normalizedEmail];

  if (existing) {
    const resumed: AuthUser = { ...existing, provider };
    accounts[normalizedEmail] = resumed;
    saveAccounts(accounts);
    persistSession(resumed);
    return {
      user: resumed,
      isNewUser: !resumed.privacyConsentAccepted || !resumed.profileCompleted,
    };
  }

  const newUser: AuthUser = {
    id: `user-${Date.now()}`,
    email: normalizedEmail,
    provider,
    nickname: '',
    avatarId: AVATAR_OPTIONS[0].id,
    privacyConsentAccepted: false,
    profileCompleted: false,
    createdAt: new Date().toISOString(),
  };

  accounts[normalizedEmail] = newUser;
  saveAccounts(accounts);
  persistSession(newUser);
  return { user: newUser, isNewUser: true };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getCurrentUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<{ user: AuthUser; isNewUser: boolean }> {
  // Supabase swap point: await supabase.auth.signInWithOAuth({ provider: 'google' })
  await delay(450);
  return createOrResumeUser('traveler.demo@gmail.com', 'google');
}

export async function sendEmailLoginLink(
  email: string
): Promise<{ sent: boolean; email: string }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('請輸入有效的 Email 地址');
  }
  // Supabase swap point: await supabase.auth.signInWithOtp({ email: normalized })
  await delay(450);
  return { sent: true, email: normalized };
}

export async function completeEmailLinkSignIn(
  email: string
): Promise<{ user: AuthUser; isNewUser: boolean }> {
  const normalized = email.trim().toLowerCase();
  // Supabase swap point: session is established automatically from magic-link callback
  await delay(300);
  return createOrResumeUser(normalized, 'email');
}

export async function updateCurrentUser(
  updates: Partial<
    Pick<
      AuthUser,
      | 'nickname'
      | 'avatarId'
      | 'privacyConsentAccepted'
      | 'privacyConsentAt'
      | 'profileCompleted'
    >
  >
): Promise<AuthUser> {
  const current = getCurrentUser();
  if (!current) {
    throw new Error('尚未登入');
  }
  const updated: AuthUser = { ...current, ...updates };
  const accounts = loadAccounts();
  accounts[updated.email] = updated;
  saveAccounts(accounts);
  persistSession(updated);
  return updated;
}

export async function signOut(): Promise<void> {
  // Supabase swap point: await supabase.auth.signOut()
  await delay(150);
  persistSession(null);
}

export async function deleteAllUserData(): Promise<void> {
  // Supabase swap point: invoke RPC/edge function to delete user profile & storage records, then signOut()
  await delay(250);
  try {
    APP_DATA_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}
