import { supabase } from '../lib/supabase';
import type { Companion } from '../types';

interface DbTripMemberRow {
  user_id: string;
  role: string | null;
}

interface DbProfileMemberRow {
  user_id: string;
  display_name: string | null;
  avatar_id: string | null;
  phone: string | null;
}

export async function fetchTripCompanions(tripId: string): Promise<Companion[]> {
  const { data: memberData, error: memberError } = await supabase
    .from('trip_members')
    .select('user_id, role')
    .eq('trip_id', tripId);

  if (memberError) {
    throw new Error(`讀取同行旅伴失敗：${memberError.message}`);
  }

  const members = (memberData ?? []) as DbTripMemberRow[];
  if (members.length === 0) {
    return [];
  }

  const userIds = Array.from(new Set(members.map((m) => m.user_id).filter(Boolean)));
  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('user_id, display_name, avatar_id, phone')
    .in('user_id', userIds);

  if (profileError) {
    throw new Error(`讀取旅伴個人資料失敗：${profileError.message}`);
  }

  const profileById = new Map<string, DbProfileMemberRow>();
  for (const p of (profileData ?? []) as DbProfileMemberRow[]) {
    profileById.set(p.user_id, p);
  }

  return members.map((member) => {
    const profile = profileById.get(member.user_id);
    const name = profile?.display_name?.trim() || '同行旅伴';
    const roleLabel =
      member.role === 'owner' ? '旅程建立者' : member.role || '同行旅伴';

    return {
      id: member.user_id,
      name,
      role: roleLabel,
      phone: profile?.phone?.trim() || '',
      avatarUrl: '',
      avatarId: profile?.avatar_id ?? undefined,
      initials: name.slice(0, 1),
    };
  });
}
