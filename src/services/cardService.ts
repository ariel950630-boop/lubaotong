import { supabase } from '../lib/supabase';
import type {
  DbCardCoverage,
  DbCreditCardOption,
  UserCardItem,
} from '../types';

interface DbUserCardRow {
  id: string;
  user_id: string;
  card_id: string;
  active_for_trip: boolean | null;
}

type RawRecord = Record<string, unknown>;

function pickString(row: RawRecord, keys: string[]): string {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function mapCreditCardOption(row: RawRecord): DbCreditCardOption {
  return {
    id: String(row.id ?? ''),
    bankName: pickString(row, ['bank_name', 'bank', 'issuer_name', 'issuer']),
    cardName: pickString(row, ['card_name', 'name', 'title']),
  };
}

function mapCardCoverage(row: RawRecord, idx: number): DbCardCoverage {
  const title =
    pickString(row, ['item', 'title', 'coverage_name', 'category', 'category_code']) ||
    '保障項目';
  const parts = [
    pickString(row, ['limit_text', 'amount_text', 'coverage_amount', 'limit']),
    pickString(row, ['rule', 'description', 'detail', 'condition', 'flight_delay_rule', 'baggage_delay_rule']),
  ].filter(Boolean);

  return {
    id: String(row.id ?? `${row.card_id ?? 'cov'}-${idx}`),
    cardId: String(row.card_id ?? ''),
    title,
    summary: parts.join('・') || '詳見發卡銀行條款',
  };
}

export async function fetchCatalogCreditCards(): Promise<DbCreditCardOption[]> {
  const { data, error } = await supabase.from('credit_cards').select('*');
  if (error) {
    throw new Error(`讀取信用卡清單失敗：${error.message}`);
  }
  return ((data ?? []) as RawRecord[])
    .map(mapCreditCardOption)
    .filter((c) => Boolean(c.id))
    .sort((a, b) =>
      `${a.bankName} ${a.cardName}`.localeCompare(`${b.bankName} ${b.cardName}`, 'zh-Hant')
    );
}

export async function fetchUserCardsWithCoverages(): Promise<UserCardItem[]> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    return [];
  }

  const { data: userCardsData, error: userCardsError } = await supabase
    .from('user_cards')
    .select('id, user_id, card_id, active_for_trip')
    .eq('user_id', session.user.id);

  if (userCardsError) {
    throw new Error(`讀取我的信用卡失敗：${userCardsError.message}`);
  }

  const rows = (userCardsData ?? []) as DbUserCardRow[];
  if (rows.length === 0) return [];

  const cardIds = Array.from(new Set(rows.map((r) => r.card_id).filter(Boolean)));
  const [{ data: cardData, error: cardError }, { data: covData, error: covError }] =
    await Promise.all([
      supabase.from('credit_cards').select('*').in('id', cardIds),
      supabase.from('card_coverages').select('*').in('card_id', cardIds),
    ]);

  if (cardError) {
    throw new Error(`讀取信用卡資訊失敗：${cardError.message}`);
  }
  if (covError) {
    console.warn('讀取 card_coverages 失敗：', covError.message);
  }

  const cardById = new Map<string, DbCreditCardOption>();
  for (const row of (cardData ?? []) as RawRecord[]) {
    const mapped = mapCreditCardOption(row);
    if (mapped.id) {
      cardById.set(mapped.id, mapped);
    }
  }

  const coveragesByCardId = new Map<string, DbCardCoverage[]>();
  ((covData ?? []) as RawRecord[]).forEach((row, idx) => {
    const cov = mapCardCoverage(row, idx);
    if (!cov.cardId) return;
    const list = coveragesByCardId.get(cov.cardId) ?? [];
    list.push(cov);
    coveragesByCardId.set(cov.cardId, list);
  });

  return rows.map((row) => {
    const meta = cardById.get(row.card_id);
    return {
      id: row.id,
      cardId: row.card_id,
      bankName: meta?.bankName || '銀行信用卡',
      cardName: meta?.cardName || '',
      activeForTrip: Boolean(row.active_for_trip),
      coverages: coveragesByCardId.get(row.card_id) ?? [],
    };
  });
}

export async function addUserCard(input: {
  cardId: string;
}): Promise<UserCardItem> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再新增信用卡');
  }

  const { data, error } = await supabase
    .from('user_cards')
    .insert({
      user_id: session.user.id,
      card_id: input.cardId,
      active_for_trip: true,
    })
    .select('id, user_id, card_id, active_for_trip')
    .single();

  if (error) {
    throw new Error(`新增信用卡失敗：${error.message}`);
  }

  const inserted = data as DbUserCardRow;
  const all = await fetchUserCardsWithCoverages();
  const match = all.find((c) => c.id === inserted.id);
  if (match) return match;

  return {
    id: inserted.id,
    cardId: inserted.card_id,
    bankName: '銀行信用卡',
    cardName: '',
    activeForTrip: Boolean(inserted.active_for_trip),
    coverages: [],
  };
}

export async function toggleUserCardActive(
  userCardId: string,
  activeForTrip: boolean
): Promise<void> {
  const { error } = await supabase
    .from('user_cards')
    .update({ active_for_trip: activeForTrip })
    .eq('id', userCardId);

  if (error) {
    throw new Error(`更新信用卡狀態失敗：${error.message}`);
  }
}

export async function deleteUserCard(userCardId: string): Promise<void> {
  const { error } = await supabase
    .from('user_cards')
    .delete()
    .eq('id', userCardId);

  if (error) {
    throw new Error(`刪除信用卡失敗：${error.message}`);
  }
}
