import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { AuthProvider, AuthUser, AvatarOption } from '../types';

/**
 * Auth service layer backed by Supabase Auth and the `profiles` table.
 * - OAuth: supabase.auth.signInWithOAuth({ provider: 'google' })
 * - Email magic link: supabase.auth.signInWithOtp({ email })
 * - Session: supabase.auth.getSession() & supabase.auth.onAuthStateChange()
 * - Profile fields (`display_name`, `avatar_id`, `privacy_consent_at`, `profile_completed`):
 *   read via select, written via update only (rows are created automatically on signup).
 */

const APP_DATA_STORAGE_KEYS = [
  'tc_auth_user_v1',
  'tc_auth_accounts_v1',
  'tc_auth_local_flags_v1',
  'tc_companions_v1',
  'tc_selected_policies_v1',
  'tc_chat_messages_v1',
  'tc_evidence_v2',
  'tc_checked_docs_v1',
  'tc_daily_checkins_v1',
  'tc_user_settings_v1',
  'tc_credit_cards_v1',
];

const PROFILE_COLUMNS =
  'user_id, display_name, avatar_id, phone, privacy_consent_at, profile_completed';

interface ProfileRow {
  user_id: string;
  display_name: string | null;
  avatar_id: string | null;
  phone: string | null;
  privacy_consent_at: string | null;
  profile_completed: boolean | null;
}

let cachedUser: AuthUser | null = null;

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

function resolveAuthProvider(user: User): AuthProvider {
  if (
    user.app_metadata?.provider === 'google' ||
    user.identities?.some((identity) => identity.provider === 'google')
  ) {
    return 'google';
  }
  return 'email';
}

async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.warn('讀取 profiles 失敗：', error.message);
    return null;
  }

  return data as ProfileRow | null;
}

async function buildAuthUser(user: User): Promise<AuthUser> {
  const profile = await fetchProfile(user.id);
  const storedAvatarId = profile?.avatar_id?.trim();
  const validAvatarId = storedAvatarId
    ? getAvatarOption(storedAvatarId).id
    : AVATAR_OPTIONS[0].id;
  const privacyConsentAt = profile?.privacy_consent_at ?? undefined;

  return {
    id: user.id,
    email: (user.email ?? '').trim().toLowerCase(),
    provider: resolveAuthProvider(user),
    nickname: profile?.display_name ?? '',
    avatarId: validAvatarId,
    phone: profile?.phone ?? '',
    privacyConsentAccepted: Boolean(privacyConsentAt),
    privacyConsentAt,
    profileCompleted: Boolean(profile?.profile_completed),
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

export function getCurrentUser(): AuthUser | null {
  return cachedUser;
}

/**
 * Loads the current Supabase session and subscribes to auth state changes.
 * Returns an unsubscribe callback for React effect cleanup.
 */
function formatAuthErrorMessage(error: { message?: string; code?: string } | null | undefined): string {
  const raw = (error?.message ?? '').toLowerCase();
  const code = (error?.code ?? '').toLowerCase();

  if (raw.includes('invalid login credentials') || code === 'invalid_credentials') {
    return '帳號或密碼錯誤';
  }
  if (
    raw.includes('user already registered') ||
    raw.includes('already registered') ||
    code === 'user_already_exists'
  ) {
    return '這個 Email 已經註冊過';
  }
  if (
    raw.includes('password should be at least') ||
    raw.includes('weak password') ||
    code === 'weak_password'
  ) {
    return '密碼太短，至少需要 6 碼';
  }
  if (raw.includes('invalid email') || raw.includes('unable to validate email')) {
    return '請輸入有效的 Email 地址';
  }
  if (raw.includes('rate limit') || code === 'over_email_send_rate_limit') {
    return '寄信次數過多，請稍後再試';
  }
  if (raw.includes('same_password') || raw.includes('different from the old password')) {
    return '新密碼不能與舊密碼相同';
  }
  if (raw.includes('auth session missing')) {
    return '重設連結已失效，請重新申請忘記密碼';
  }

  return error?.message || '登入驗證失敗，請稍後再試';
}

export function subscribeToAuthStateChange(
  onChange: (user: AuthUser | null) => void,
  onPasswordRecovery?: () => void
): () => void {
  let cancelled = false;
  let requestSeq = 0;

  const syncUser = async (sessionUser: User | null) => {
    const seq = ++requestSeq;
    if (!sessionUser) {
      cachedUser = null;
      if (!cancelled && seq === requestSeq) {
        onChange(null);
      }
      return;
    }

    const nextUser = await buildAuthUser(sessionUser);
    if (!cancelled && seq === requestSeq) {
      cachedUser = nextUser;
      onChange(nextUser);
    }
  };

  void supabase.auth
    .getSession()
    .then(({ data: { session }, error }) => {
      if (error) {
        console.warn('取得 Supabase session 失敗：', error.message);
      }
      return syncUser(session?.user ?? null);
    });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      setTimeout(() => {
        if (!cancelled) {
          onPasswordRecovery?.();
        }
      }, 0);
    }
    // Defer DB reads out of the auth callback to avoid deadlocking the client lock.
    const nextSessionUser = session?.user ?? null;
    setTimeout(() => {
      if (!cancelled) {
        void syncUser(nextSessionUser);
      }
    }, 0);
  });

  return () => {
    cancelled = true;
    subscription.unsubscribe();
  };
}

export async function signInWithGoogle(): Promise<{ user: AuthUser; isNewUser: boolean }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }

  // Browser redirects to Google OAuth; keep promise pending until navigation occurs.
  return new Promise<{ user: AuthUser; isNewUser: boolean }>(() => {});
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: AuthUser; isNewUser: boolean }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('請輸入有效的 Email 地址');
  }
  if (!password) {
    throw new Error('請輸入密碼');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalized,
    password,
  });

  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }
  if (!data.user) {
    throw new Error('登入失敗，請稍後再試');
  }

  const user = await buildAuthUser(data.user);
  cachedUser = user;
  return {
    user,
    isNewUser: !user.privacyConsentAccepted || !user.profileCompleted,
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  nickname: string
): Promise<{ user: AuthUser; isNewUser: boolean }> {
  const normalized = email.trim().toLowerCase();
  const trimmedName = nickname.trim();
  if (!trimmedName) {
    throw new Error('請輸入顯示暱稱');
  }
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('請輸入有效的 Email 地址');
  }
  if (password.length < 6) {
    throw new Error('密碼太短，至少需要 6 碼');
  }

  const { data, error } = await supabase.auth.signUp({
    email: normalized,
    password,
    options: {
      data: {
        name: trimmedName,
      },
    },
  });

  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }

  // Supabase returns an empty identities array if the email is already registered (anti-enumeration mode)
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('這個 Email 已經註冊過');
  }

  if (!data.session?.user) {
    throw new Error('註冊完成，請先完成驗證後登入');
  }

  const user = await buildAuthUser(data.session.user);
  cachedUser = user;
  return {
    user,
    isNewUser: !user.privacyConsentAccepted || !user.profileCompleted,
  };
}

export async function sendPasswordResetEmail(email: string): Promise<{ sent: boolean; email: string }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('請輸入有效的 Email 地址');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }

  return { sent: true, email: normalized };
}

export async function updatePassword(newPassword: string): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error('密碼太短，至少需要 6 碼');
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(formatAuthErrorMessage(error));
  }
}

export async function updateCurrentUser(
  updates: Partial<
    Pick<
      AuthUser,
      | 'nickname'
      | 'avatarId'
      | 'phone'
      | 'privacyConsentAccepted'
      | 'privacyConsentAt'
      | 'profileCompleted'
    >
  >
): Promise<AuthUser> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(sessionError.message || '無法取得登入狀態');
  }

  const sessionUser = session?.user;
  if (!sessionUser) {
    throw new Error('尚未登入');
  }

  // Only update existing `profiles` rows (created by database trigger on signup); never insert.
  const profileUpdates: {
    display_name?: string;
    avatar_id?: string;
    phone?: string | null;
    privacy_consent_at?: string | null;
    profile_completed?: boolean;
  } = {};

  if (updates.nickname !== undefined) {
    profileUpdates.display_name = updates.nickname;
  }
  if (updates.avatarId !== undefined) {
    profileUpdates.avatar_id = updates.avatarId;
  }
  if (updates.phone !== undefined) {
    profileUpdates.phone = updates.phone.trim() || null;
  }
  if (updates.privacyConsentAt !== undefined) {
    profileUpdates.privacy_consent_at = updates.privacyConsentAt;
  } else if (updates.privacyConsentAccepted === true) {
    profileUpdates.privacy_consent_at = new Date().toISOString();
  } else if (updates.privacyConsentAccepted === false) {
    profileUpdates.privacy_consent_at = null;
  }
  if (updates.profileCompleted !== undefined) {
    profileUpdates.profile_completed = updates.profileCompleted;
  }

  if (Object.keys(profileUpdates).length > 0) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update(profileUpdates)
      .eq('user_id', sessionUser.id);

    if (profileError) {
      throw new Error(profileError.message || '更新個人資料失敗，請稍後再試');
    }
  }

  const baseUser =
    cachedUser && cachedUser.id === sessionUser.id
      ? cachedUser
      : await buildAuthUser(sessionUser);

  const nextConsentAt =
    profileUpdates.privacy_consent_at !== undefined
      ? (profileUpdates.privacy_consent_at ?? undefined)
      : baseUser.privacyConsentAt;

  const updated: AuthUser = {
    ...baseUser,
    nickname: updates.nickname !== undefined ? updates.nickname : baseUser.nickname,
    avatarId: updates.avatarId !== undefined ? updates.avatarId : baseUser.avatarId,
    phone: updates.phone !== undefined ? updates.phone.trim() : baseUser.phone,
    privacyConsentAt: nextConsentAt,
    privacyConsentAccepted: Boolean(nextConsentAt),
    profileCompleted:
      updates.profileCompleted !== undefined
        ? updates.profileCompleted
        : baseUser.profileCompleted,
  };

  cachedUser = updated;
  return updated;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  cachedUser = null;
  if (error) {
    throw new Error(error.message || '登出失敗，請稍後再試');
  }
}

export async function deleteAllUserData(): Promise<void> {
  // TODO: Invoke RPC/edge function to delete user profile & server-side records before signing out.
  try {
    APP_DATA_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    Object.keys(localStorage)
      .filter((key) => key.startsWith('tc_auth_local_flags_v1:'))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }

  await signOut();
}
