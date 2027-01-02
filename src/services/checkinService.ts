import { supabase } from '../lib/supabase';
import type { CheckinStatus, DailyCheckin } from '../types';

interface DbDailyCheckinRow {
  id: string;
  trip_id: string;
  user_id: string;
  local_date: string;
  status: CheckinStatus;
  note: string | null;
  location: string | null;
  created_at: string;
}

const CHECKIN_COLUMNS =
  'id, trip_id, user_id, local_date, status, note, location, created_at';

function mapCheckinRow(row: DbDailyCheckinRow): DailyCheckin {
  return {
    id: row.id,
    tripId: row.trip_id,
    userId: row.user_id,
    date: row.local_date,
    checkedAt: row.created_at,
    status: row.status,
    note: row.note ?? '',
    location: row.location ?? '',
  };
}

export async function fetchDailyCheckins(tripId: string): Promise<DailyCheckin[]> {
  const { data, error } = await supabase
    .from('daily_checkins')
    .select(CHECKIN_COLUMNS)
    .eq('trip_id', tripId)
    .order('local_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`讀取每日關懷紀錄失敗：${error.message}`);
  }

  return ((data ?? []) as DbDailyCheckinRow[]).map(mapCheckinRow);
}

/**
 * Saves a daily check-in for the given trip and local date.
 * At most one record exists per trip per day; updates if already present, otherwise inserts.
 */
export async function saveDailyCheckin(
  input: Omit<DailyCheckin, 'id'>
): Promise<{ checkin: DailyCheckin; updated: boolean }> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再送出回報');
  }

  const { data: existing, error: lookupError } = await supabase
    .from('daily_checkins')
    .select('id')
    .eq('trip_id', input.tripId)
    .eq('local_date', input.date)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`查詢既有回報失敗：${lookupError.message}`);
  }

  if (existing?.id) {
    const { data, error } = await supabase
      .from('daily_checkins')
      .update({
        status: input.status,
        note: input.note,
        location: input.location,
        created_at: input.checkedAt,
      })
      .eq('id', existing.id)
      .select(CHECKIN_COLUMNS)
      .single();

    if (error) {
      throw new Error(`更新今日回報失敗：${error.message}`);
    }

    return { checkin: mapCheckinRow(data as DbDailyCheckinRow), updated: true };
  }

  const { data, error } = await supabase
    .from('daily_checkins')
    .insert({
      trip_id: input.tripId,
      user_id: session.user.id,
      local_date: input.date,
      status: input.status,
      note: input.note,
      location: input.location,
      created_at: input.checkedAt,
    })
    .select(CHECKIN_COLUMNS)
    .single();

  if (error) {
    throw new Error(`送出回報失敗：${error.message}`);
  }

  return { checkin: mapCheckinRow(data as DbDailyCheckinRow), updated: false };
}
