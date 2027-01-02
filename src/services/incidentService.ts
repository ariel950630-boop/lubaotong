import { supabase } from '../lib/supabase';
import type {
  ClaimStatus,
  CreateIncidentInput,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
} from '../types';

const INCIDENT_COLUMNS =
  'id, user_policy_id, trip_id, flight_id, item, occurred_at, delay_hours, notice_deadline, claim_deadline, reported_at, status, paid_at, paid_amount';

const CHECKLIST_COLUMNS = 'id, incident_id, doc_type, done, evidence_id';

const EVIDENCE_COLUMNS =
  'id, incident_id, doc_type, kind, file_path, taken_at, lat, lng';

const EVIDENCE_BUCKET = 'evidence';

export interface NoticeDeadlineInfo {
  daysLeft: number;
  expired: boolean;
  isUrgent: boolean;
  isWithin7Days: boolean;
  label: string;
}

export function getNoticeDeadlineInfo(noticeDeadline: string | null | undefined): NoticeDeadlineInfo | null {
  if (!noticeDeadline) return null;
  const parts = noticeDeadline.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetLocal = new Date(parts[0], parts[1] - 1, parts[2]);
  const daysLeft = Math.round((targetLocal.getTime() - todayLocal.getTime()) / 86400000);

  if (daysLeft < 0) {
    return {
      daysLeft,
      expired: true,
      isUrgent: true,
      isWithin7Days: true,
      label: '已超過通知期限，請盡快聯絡保險公司',
    };
  }
  return {
    daysLeft,
    expired: false,
    isUrgent: daysLeft <= 3,
    isWithin7Days: daysLeft <= 7,
    label: `通知期限剩 ${daysLeft} 天`,
  };
}

export function getFallbackRequiredDocs(item: string): string[] {
  const normalized = item.trim();
  if (normalized.includes('班機延誤')) {
    return ['理賠申請書', '航空公司出具的延誤證明', '機票或電子機票', '登機證', '護照影本'];
  }
  if (normalized.includes('行李延誤')) {
    return ['理賠申請書', '航空公司出具的行李延誤證明（PIR）', '登機證', '行李託運單', '購買必需品的收據'];
  }
  if (normalized.includes('行李損失')) {
    return ['理賠申請書', '行李事故報告（PIR）或警方報案證明', '登機證', '行李託運單', '損失物品的購買證明或估價單'];
  }
  if (normalized.includes('傷害醫療') || normalized.includes('海外突發疾病')) {
    return ['理賠申請書', '診斷證明書', '醫療費用收據正本', '護照出入境紀錄'];
  }
  return ['理賠申請書', '事故證明', '相關收據'];
}

function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysToDate(dateStr: string, days: number): string {
  const base = new Date(dateStr);
  if (Number.isNaN(base.getTime())) return dateStr.slice(0, 10);
  base.setDate(base.getDate() + days);
  return formatDateOnly(base);
}

function addYearsToDate(dateStr: string, years: number): string {
  const base = new Date(dateStr);
  if (Number.isNaN(base.getTime())) return dateStr.slice(0, 10);
  base.setFullYear(base.getFullYear() + years);
  return formatDateOnly(base);
}

function sanitizeFileName(name: string): string {
  const dotIdx = name.lastIndexOf('.');
  const rawExt = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase().replace(/[^a-z0-9.]/g, '') : '';
  const ext = rawExt.length > 1 ? rawExt : '.jpg';
  const rawBase = dotIdx >= 0 ? name.slice(0, dotIdx) : name;
  const asciiBase = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  return `${asciiBase || 'photo'}${ext}`;
}

export async function fetchIncidents(tripId?: string | null): Promise<DbIncident[]> {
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
    .from('incidents')
    .select(INCIDENT_COLUMNS)
    .order('occurred_at', { ascending: false });

  if (tripId) {
    query = query.eq('trip_id', tripId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`讀取理賠事故失敗：${error.message}`);
  }

  return (data ?? []) as DbIncident[];
}

export async function createIncident(input: CreateIncidentInput): Promise<{
  incident: DbIncident;
  checklist: DbIncidentChecklistItem[];
}> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再新增事故');
  }

  let tiiProductId = input.tiiProductId;
  if (!tiiProductId && input.userPolicyId) {
    const { data: upData } = await supabase
      .from('user_policies')
      .select('tii_product_id')
      .eq('id', input.userPolicyId)
      .maybeSingle();
    tiiProductId = (upData as { tii_product_id?: string | null } | null)?.tii_product_id ?? null;
  }

  let noticeDays: number | null = null;
  let claimLimitYears: number | null = null;
  let requiredDocs: string[] = [];

  if (tiiProductId && input.item.trim()) {
    const { data: covData, error: covError } = await supabase
      .from('coverages')
      .select('notice_days, claim_limit_years, required_docs')
      .eq('tii_product_id', tiiProductId)
      .eq('item', input.item.trim())
      .maybeSingle();

    if (covError) {
      console.warn('查詢 coverages 期限失敗：', covError.message);
    } else if (covData) {
      const cov = covData as {
        notice_days: number | null;
        claim_limit_years: number | null;
        required_docs: string[] | null;
      };
      noticeDays = cov.notice_days;
      claimLimitYears = cov.claim_limit_years;
      requiredDocs = Array.isArray(cov.required_docs)
        ? cov.required_docs.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : [];
    }
  }

  const occurredDate = input.occurredAt.slice(0, 10);
  const noticeDeadline =
    noticeDays !== null && noticeDays !== undefined
      ? addDaysToDate(occurredDate, noticeDays)
      : null;
  const claimDeadline =
    claimLimitYears !== null && claimLimitYears !== undefined
      ? addYearsToDate(occurredDate, claimLimitYears)
      : null;

  const { data: incidentData, error: incidentError } = await supabase
    .from('incidents')
    .insert({
      user_policy_id: input.userPolicyId,
      trip_id: input.tripId,
      flight_id: input.flightId,
      item: input.item.trim(),
      occurred_at: input.occurredAt,
      delay_hours: input.delayHours ?? null,
      notice_deadline: noticeDeadline,
      claim_deadline: claimDeadline,
      status: '準備中' satisfies ClaimStatus,
    })
    .select(INCIDENT_COLUMNS)
    .single();

  if (incidentError) {
    throw new Error(`新增理賠事故失敗：${incidentError.message}`);
  }

  const incident = incidentData as DbIncident;
  let checklist: DbIncidentChecklistItem[] = [];

  const checklistDocs =
    requiredDocs.length > 0 ? requiredDocs : getFallbackRequiredDocs(input.item);

  if (checklistDocs.length > 0) {
    const checklistPayload = checklistDocs.map((docType) => ({
      incident_id: incident.id,
      doc_type: docType,
      done: false,
    }));

    const { data: clData, error: clError } = await supabase
      .from('incident_checklist')
      .insert(checklistPayload)
      .select(CHECKLIST_COLUMNS);

    if (clError) {
      console.warn('建立 incident_checklist 失敗：', clError.message);
    } else {
      checklist = (clData ?? []) as DbIncidentChecklistItem[];
    }
  }

  return { incident, checklist };
}

export async function updateIncidentStatus(
  incidentId: string,
  status: ClaimStatus,
  extra?: { paidAt?: string | null; paidAmount?: number | null }
): Promise<DbIncident> {
  const updates: {
    status: ClaimStatus;
    reported_at?: string | null;
    paid_at?: string | null;
    paid_amount?: number | null;
  } = { status };
  const nowIso = new Date().toISOString();
  if (status === '準備中') {
    updates.reported_at = null;
    updates.paid_at = null;
    updates.paid_amount = null;
  } else if (status === '已送件') {
    updates.reported_at = nowIso;
    updates.paid_at = null;
    updates.paid_amount = null;
  } else if (status === '已核付') {
    updates.paid_at = extra?.paidAt !== undefined ? extra.paidAt : nowIso;
    updates.paid_amount = extra?.paidAmount !== undefined ? extra.paidAmount : null;
  }

  const { data, error } = await supabase
    .from('incidents')
    .update(updates)
    .eq('id', incidentId)
    .select(INCIDENT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`更新理賠狀態失敗：${error.message}`);
  }

  return data as DbIncident;
}

export async function fetchChecklistsByIncidents(
  incidentIds: string[]
): Promise<DbIncidentChecklistItem[]> {
  if (incidentIds.length === 0) return [];

  const { data, error } = await supabase
    .from('incident_checklist')
    .select(CHECKLIST_COLUMNS)
    .in('incident_id', incidentIds);

  if (error) {
    throw new Error(`讀取應備文件清單失敗：${error.message}`);
  }

  return (data ?? []) as DbIncidentChecklistItem[];
}

export async function toggleChecklistItem(
  checklistId: string,
  done: boolean
): Promise<DbIncidentChecklistItem> {
  const { data, error } = await supabase
    .from('incident_checklist')
    .update({ done })
    .eq('id', checklistId)
    .select(CHECKLIST_COLUMNS)
    .single();

  if (error) {
    throw new Error(`更新文件勾選狀態失敗：${error.message}`);
  }

  return data as DbIncidentChecklistItem;
}

export async function fetchEvidenceByIncidents(
  incidentIds: string[]
): Promise<DbEvidenceRow[]> {
  if (incidentIds.length === 0) return [];

  const { data, error } = await supabase
    .from('evidence')
    .select(EVIDENCE_COLUMNS)
    .in('incident_id', incidentIds)
    .order('taken_at', { ascending: false });

  if (error) {
    throw new Error(`讀取證據資料失敗：${error.message}`);
  }

  const rows = (data ?? []) as DbEvidenceRow[];
  const hydrated = await Promise.all(
    rows.map(async (row) => {
      const { data: signedData } = await supabase.storage
        .from(EVIDENCE_BUCKET)
        .createSignedUrl(row.file_path, 3600);
      return {
        ...row,
        signedUrl: signedData?.signedUrl,
      };
    })
  );

  return hydrated;
}

export async function uploadEvidenceFile(params: {
  file: File;
  incidentId: string;
  docType: string;
  kind?: string;
  checklistId?: string;
  takenAt?: string;
  lat?: number | null;
  lng?: number | null;
}): Promise<{
  evidence: DbEvidenceRow;
  updatedChecklist: DbIncidentChecklistItem | null;
}> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再上傳照片');
  }

  // Storage RLS requires path strictly `<user_id>/filename`.
  const safeName = `${Date.now()}_${sanitizeFileName(params.file.name)}`;
  const filePath = `${session.user.id}/${params.incidentId}_${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .upload(filePath, params.file, {
      contentType: params.file.type || 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    console.error('Supabase storage upload error:', uploadError);
    throw new Error(`上傳照片至 Storage 失敗：${uploadError.message}`);
  }

  const kind = params.kind || '照片';
  const takenAt =
    params.takenAt ||
    (params.file.lastModified
      ? new Date(params.file.lastModified).toISOString()
      : new Date().toISOString());

  const { data: evData, error: evError } = await supabase
    .from('evidence')
    .insert({
      incident_id: params.incidentId,
      doc_type: params.docType,
      kind,
      file_path: filePath,
      taken_at: takenAt,
      lat: params.lat ?? null,
      lng: params.lng ?? null,
    })
    .select(EVIDENCE_COLUMNS)
    .single();

  if (evError) {
    console.error('Supabase evidence insert error:', evError);
    throw new Error(`儲存證據紀錄失敗：${evError.message}`);
  }

  const evidenceRow = evData as DbEvidenceRow;

  // Link matching incident_checklist item to this evidence and mark done = true.
  let updatedChecklist: DbIncidentChecklistItem | null = null;
  if (params.checklistId) {
    const { data: clData, error: clError } = await supabase
      .from('incident_checklist')
      .update({
        evidence_id: evidenceRow.id,
        done: true,
      })
      .eq('id', params.checklistId)
      .select(CHECKLIST_COLUMNS)
      .single();
    if (!clError && clData) {
      updatedChecklist = clData as DbIncidentChecklistItem;
    }
  } else {
    const { data: clData, error: clError } = await supabase
      .from('incident_checklist')
      .update({
        evidence_id: evidenceRow.id,
        done: true,
      })
      .eq('incident_id', params.incidentId)
      .eq('doc_type', params.docType)
      .select(CHECKLIST_COLUMNS)
      .maybeSingle();
    if (!clError && clData) {
      updatedChecklist = clData as DbIncidentChecklistItem;
    }
  }

  const { data: signedData } = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .createSignedUrl(filePath, 3600);

  return {
    evidence: {
      ...evidenceRow,
      signedUrl: signedData?.signedUrl,
    },
    updatedChecklist,
  };
}

export async function deleteEvidenceFile(evidenceId: string): Promise<{
  deletedEvidenceId: string;
  updatedChecklists: DbIncidentChecklistItem[];
}> {
  const { data: evRow, error: fetchError } = await supabase
    .from('evidence')
    .select('id, file_path')
    .eq('id', evidenceId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`讀取證據資料失敗：${fetchError.message}`);
  }

  const { data: resetRows, error: resetError } = await supabase
    .from('incident_checklist')
    .update({
      evidence_id: null,
      done: false,
    })
    .eq('evidence_id', evidenceId)
    .select(CHECKLIST_COLUMNS);

  if (resetError) {
    throw new Error(`重置文件清單狀態失敗：${resetError.message}`);
  }

  const filePath = (evRow as { file_path?: string } | null)?.file_path;
  if (filePath) {
    const { error: storageError } = await supabase.storage
      .from(EVIDENCE_BUCKET)
      .remove([filePath]);
    if (storageError) {
      console.warn('刪除 Storage 檔案失敗：', storageError.message);
    }
  }

  const { error: deleteError } = await supabase
    .from('evidence')
    .delete()
    .eq('id', evidenceId);

  if (deleteError) {
    throw new Error(`刪除證據紀錄失敗：${deleteError.message}`);
  }

  return {
    deletedEvidenceId: evidenceId,
    updatedChecklists: (resetRows ?? []) as DbIncidentChecklistItem[],
  };
}
