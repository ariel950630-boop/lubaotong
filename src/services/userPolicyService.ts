import { supabase } from '../lib/supabase';
import type { CreateUserPolicyInput, UserPolicy } from '../types';

interface DbUserPolicyRow {
  id: string;
  user_id: string;
  trip_id: string | null;
  tii_product_id: string | null;
  plan_id: string | null;
  policy_no: string | null;
  start_at: string | null;
  end_at: string | null;
}

interface DbPolicyMetaRow {
  tii_product_id: string;
  company_code: string;
  name_raw: string;
}

interface DbCompanyMetaRow {
  code: string;
  name: string;
  emergency_phone: string | null;
}

const USER_POLICY_COLUMNS =
  'id, user_id, trip_id, tii_product_id, plan_id, policy_no, start_at, end_at';

function toDateOnly(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 10);
}

async function hydrateUserPolicies(rows: DbUserPolicyRow[]): Promise<UserPolicy[]> {
  if (rows.length === 0) return [];

  const productIds = Array.from(
    new Set(rows.map((r) => r.tii_product_id).filter((id): id is string => Boolean(id)))
  );

  const policyById = new Map<string, DbPolicyMetaRow>();
  const companyByCode = new Map<string, DbCompanyMetaRow>();

  if (productIds.length > 0) {
    const { data: policyData, error: policyError } = await supabase
      .from('current_policies')
      .select('tii_product_id, company_code, name_raw')
      .in('tii_product_id', productIds);

    if (policyError) {
      throw new Error(`讀取保單商品資訊失敗：${policyError.message}`);
    }

    const policies = (policyData ?? []) as DbPolicyMetaRow[];
    for (const p of policies) {
      policyById.set(p.tii_product_id, p);
    }

    const companyCodes = Array.from(new Set(policies.map((p) => p.company_code).filter(Boolean)));
    if (companyCodes.length > 0) {
      const { data: companyData, error: companyError } = await supabase
        .from('companies')
        .select('code, name, emergency_phone')
        .in('code', companyCodes);

      if (companyError) {
        throw new Error(`讀取保險公司資訊失敗：${companyError.message}`);
      }

      for (const c of (companyData ?? []) as DbCompanyMetaRow[]) {
        companyByCode.set(c.code, c);
      }
    }
  }

  return rows.map((row) => {
    const policy = row.tii_product_id ? policyById.get(row.tii_product_id) : undefined;
    const company = policy ? companyByCode.get(policy.company_code) : undefined;
    const insurerName = company?.name || '';
    const planName = policy?.name_raw || '';

    return {
      id: row.id,
      tripId: row.trip_id ?? '',
      tiiProductId: row.tii_product_id ?? undefined,
      planId: row.plan_id ?? row.tii_product_id ?? '',
      policyNumber: row.policy_no ?? '',
      insurerCode: policy?.company_code ?? '',
      insurerName,
      planName,
      insurerDisplay: [insurerName, planName].filter(Boolean).join(' ') || '已登錄保單',
      emergencyHotline: company?.emergency_phone ?? '',
      effectiveFrom: toDateOnly(row.start_at),
      effectiveTo: toDateOnly(row.end_at),
    };
  });
}

export async function fetchUserPolicies(tripId?: string | null): Promise<UserPolicy[]> {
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

  let query = supabase
    .from('user_policies')
    .select(USER_POLICY_COLUMNS)
    .eq('user_id', session.user.id)
    .order('start_at', { ascending: false });

  if (tripId) {
    query = query.eq('trip_id', tripId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`讀取個人保單失敗：${error.message}`);
  }

  return hydrateUserPolicies((data ?? []) as DbUserPolicyRow[]);
}

export async function createUserPolicy(input: CreateUserPolicyInput): Promise<UserPolicy> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再新增保單');
  }

  const { data, error } = await supabase
    .from('user_policies')
    .insert({
      user_id: session.user.id,
      trip_id: input.tripId,
      tii_product_id: input.tiiProductId,
      policy_no: input.policyNo?.trim() || null,
      start_at: input.startAt || null,
      end_at: input.endAt || null,
    })
    .select(USER_POLICY_COLUMNS)
    .single();

  if (error) {
    throw new Error(`新增保單失敗：${error.message}`);
  }

  const [hydrated] = await hydrateUserPolicies([data as DbUserPolicyRow]);
  return hydrated;
}

export async function updateUserPolicy(
  userPolicyId: string,
  input: CreateUserPolicyInput
): Promise<UserPolicy> {
  const { data, error } = await supabase
    .from('user_policies')
    .update({
      tii_product_id: input.tiiProductId,
      policy_no: input.policyNo?.trim() || null,
      start_at: input.startAt || null,
      end_at: input.endAt || null,
    })
    .eq('id', userPolicyId)
    .select(USER_POLICY_COLUMNS)
    .single();

  if (error) {
    throw new Error(`更新保單失敗：${error.message}`);
  }

  const [hydrated] = await hydrateUserPolicies([data as DbUserPolicyRow]);
  return hydrated;
}

export async function deleteUserPolicy(userPolicyId: string): Promise<void> {
  const { error } = await supabase
    .from('user_policies')
    .delete()
    .eq('id', userPolicyId);

  if (error) {
    throw new Error(`刪除保單失敗：${error.message}`);
  }
}
