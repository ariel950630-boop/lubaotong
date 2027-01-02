import { supabase } from '../lib/supabase';
import {
  COVERAGE_CATEGORIES,
  type CoverageCategory,
  type DbCompany,
  type DbCoverage,
  type DbCoverageItemRef,
  type DbCurrentPolicy,
  type PolicyCatalogData,
  type PolicyWithCoverages,
} from '../types';

const CURRENT_POLICY_COLUMNS =
  'tii_product_id, company_code, company_name, name_raw, product_type, category, category_codes';

const COVERAGE_COLUMNS =
  'tii_product_id, item, item_code, category_code, clause_no, benefit_type, threshold_hours, step_hours, max_times, notice_days, claim_limit_years, required_docs, exclusions_highlight, evidence';

const COVERAGE_ITEM_REF_COLUMNS = 'item, item_code, category_code, sort_order';

const COMPANY_COLUMNS = 'code, name, kind, emergency_phone';

export function isCoverageCategory(value: string | null | undefined): value is CoverageCategory {
  return Boolean(value && (COVERAGE_CATEGORIES as string[]).includes(value));
}

const DOMESTIC_DESTINATION_KEYWORDS = [
  '台灣',
  '臺灣',
  '台北',
  '臺北',
  '新北',
  '桃園',
  '台中',
  '臺中',
  '台南',
  '臺南',
  '高雄',
  '花蓮',
  '台東',
  '臺東',
  '宜蘭',
  '澎湖',
  '金門',
  '馬祖',
  '綠島',
  '蘭嶼',
  '小琉球',
  '墾丁',
  '國內',
  'taiwan',
];

export function isDomesticDestination(destination: string | undefined | null): boolean {
  const lower = (destination || '').trim().toLowerCase();
  if (!lower) return false;
  return DOMESTIC_DESTINATION_KEYWORDS.some((kw) => lower.includes(kw));
}

export function isDomesticPolicy(nameRaw: string | undefined | null): boolean {
  return String(nameRaw || '').includes('國內');
}

export function getCategoryIcon(category: CoverageCategory | string | null | undefined): string {
  switch (category) {
    case 'travel_accident':
      return 'shield';
    case 'medical':
      return 'local_hospital';
    case 'inconvenience':
      return 'flight_takeoff';
    case 'liability':
      return 'gavel';
    default:
      return 'verified_user';
  }
}

export function formatThresholdText(coverage: DbCoverage): string | null {
  const parts: string[] = [];
  if (coverage.threshold_hours !== null && coverage.threshold_hours !== undefined) {
    parts.push(`門檻 ${coverage.threshold_hours} 小時`);
  }
  if (coverage.step_hours !== null && coverage.step_hours !== undefined) {
    parts.push(`每滿 ${coverage.step_hours} 小時`);
  }
  if (coverage.max_times !== null && coverage.max_times !== undefined) {
    parts.push(`最多 ${coverage.max_times} 次`);
  }
  return parts.length > 0 ? parts.join('・') : null;
}

export function formatNoticeText(coverage: DbCoverage): string | null {
  const parts: string[] = [];
  if (coverage.notice_days !== null && coverage.notice_days !== undefined) {
    parts.push(`${coverage.notice_days} 日內通知`);
  }
  if (coverage.claim_limit_years !== null && coverage.claim_limit_years !== undefined) {
    parts.push(`${coverage.claim_limit_years} 年申請時效`);
  }
  return parts.length > 0 ? parts.join('・') : null;
}

export async function fetchCurrentPolicies(): Promise<DbCurrentPolicy[]> {
  const { data, error } = await supabase
    .from('current_policies')
    .select(CURRENT_POLICY_COLUMNS)
    .order('company_name', { ascending: true })
    .order('name_raw', { ascending: true });

  if (error) {
    throw new Error(`無法讀取保單清單（current_policies）：${error.message}`);
  }

  return (data ?? []) as DbCurrentPolicy[];
}

export async function fetchCoveragesByPolicy(tiiProductId: string): Promise<DbCoverage[]> {
  const { data, error } = await supabase
    .from('coverages')
    .select(COVERAGE_COLUMNS)
    .eq('tii_product_id', tiiProductId);

  if (error) {
    throw new Error(`無法讀取保障項目（coverages）：${error.message}`);
  }

  return (data ?? []) as DbCoverage[];
}

export async function fetchCoveragesByPolicies(tiiProductIds: string[]): Promise<DbCoverage[]> {
  if (tiiProductIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from('coverages')
    .select(COVERAGE_COLUMNS)
    .in('tii_product_id', tiiProductIds);

  if (error) {
    throw new Error(`無法讀取保障項目（coverages）：${error.message}`);
  }

  return (data ?? []) as DbCoverage[];
}

export async function fetchCoverageItemRefs(): Promise<DbCoverageItemRef[]> {
  const { data, error } = await supabase
    .from('coverage_items')
    .select(COVERAGE_ITEM_REF_COLUMNS)
    .order('sort_order', { ascending: true });

  if (error) {
    throw new Error(`無法讀取保障項目對照表（coverage_items）：${error.message}`);
  }

  return (data ?? []) as DbCoverageItemRef[];
}

export async function fetchCompanies(): Promise<DbCompany[]> {
  const { data, error } = await supabase
    .from('companies')
    .select(COMPANY_COLUMNS)
    .order('name', { ascending: true });

  if (error) {
    throw new Error(`無法讀取保險公司資料（companies）：${error.message}`);
  }

  return (data ?? []) as DbCompany[];
}

export async function fetchPolicyCatalog(): Promise<PolicyCatalogData> {
  const [policies, coverageItemRefs, companies] = await Promise.all([
    fetchCurrentPolicies(),
    fetchCoverageItemRefs(),
    fetchCompanies(),
  ]);

  const productIds = policies.map((p) => p.tii_product_id);
  const allCoverages = await fetchCoveragesByPolicies(productIds);

  const companyByCode = new Map<string, DbCompany>();
  for (const company of companies) {
    companyByCode.set(company.code, company);
  }

  const sortOrderByCode = new Map<string, number>();
  for (const ref of coverageItemRefs) {
    if (ref.sort_order !== null && ref.sort_order !== undefined) {
      sortOrderByCode.set(ref.item_code, ref.sort_order);
    }
  }

  const coveragesByProduct = new Map<string, DbCoverage[]>();
  for (const coverage of allCoverages) {
    const list = coveragesByProduct.get(coverage.tii_product_id) ?? [];
    list.push(coverage);
    coveragesByProduct.set(coverage.tii_product_id, list);
  }

  const combinedPolicies: PolicyWithCoverages[] = policies.map((policy) => {
    const coverages = [...(coveragesByProduct.get(policy.tii_product_id) ?? [])].sort((a, b) => {
      const orderA = a.item_code ? (sortOrderByCode.get(a.item_code) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
      const orderB = b.item_code ? (sortOrderByCode.get(b.item_code) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.item.localeCompare(b.item, 'zh-Hant');
    });

    return {
      ...policy,
      company: companyByCode.get(policy.company_code) ?? null,
      coverages,
    };
  });

  return {
    policies: combinedPolicies,
    coverageItemRefs,
    companies,
  };
}
