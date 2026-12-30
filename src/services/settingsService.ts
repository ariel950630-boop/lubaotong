import { supabase } from '../lib/supabase';
import type { ReminderFrequency, UserSettings } from '../types';

interface DbUserSettingsRow {
  user_id: string;
  reminder_frequency: ReminderFrequency | null;
  reminder_time: string | null;
  health_consent: boolean | null;
  consent_updated_at: string | null;
}

const USER_SETTINGS_COLUMNS =
  'user_id, reminder_frequency, reminder_time, health_consent, consent_updated_at';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  reminderFrequency: 'off',
  reminderTime: '20:00',
  medicalRecordConsent: false,
};

function normalizeReminderTime(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_USER_SETTINGS.reminderTime;
  return raw.slice(0, 5);
}

function mapSettingsRow(row: DbUserSettingsRow | null): UserSettings {
  if (!row) return { ...DEFAULT_USER_SETTINGS };
  return {
    reminderFrequency: row.reminder_frequency ?? DEFAULT_USER_SETTINGS.reminderFrequency,
    reminderTime: normalizeReminderTime(row.reminder_time),
    medicalRecordConsent: Boolean(row.health_consent),
    consentUpdatedAt: row.consent_updated_at ?? undefined,
  };
}

export async function fetchUserSettings(): Promise<UserSettings> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    return { ...DEFAULT_USER_SETTINGS };
  }

  const { data, error } = await supabase
    .from('user_settings')
    .select(USER_SETTINGS_COLUMNS)
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`讀取提醒與隱私設定失敗：${error.message}`);
  }

  return mapSettingsRow(data as DbUserSettingsRow | null);
}

/**
 * Updates the signed-in user's `user_settings` row.
 * Rows are auto-created by database trigger on signup; always use update, never insert.
 */
export async function updateUserSettings(next: UserSettings): Promise<UserSettings> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再更新設定');
  }

  const { data, error } = await supabase
    .from('user_settings')
    .update({
      reminder_frequency: next.reminderFrequency,
      reminder_time: next.reminderTime,
      health_consent: next.medicalRecordConsent,
      consent_updated_at: next.consentUpdatedAt ?? null,
    })
    .eq('user_id', session.user.id)
    .select(USER_SETTINGS_COLUMNS)
    .single();

  if (error) {
    throw new Error(`更新設定失敗：${error.message}`);
  }

  return mapSettingsRow(data as DbUserSettingsRow);
}
