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
  const cleaned = name.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
  return cleaned || `photo_${Date.now()}.jpg`;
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

  if (requiredDocs.length > 0) {
    const checklistPayload = requiredDocs.map((docType) => ({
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
  status: ClaimStatus
): Promise<DbIncident> {
  const updates: { status: ClaimStatus; reported_at?: string; paid_at?: string } = { status };
  const nowIso = new Date().toISOString();
  if (status === '已送件') updates.reported_at = nowIso;
  if (status === '已核付') updates.paid_at = nowIso;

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

  // Storage RLS requires path strictly inside `${user.id}/${incidentId}/filename`.
  const safeName = `${Date.now()}_${sanitizeFileName(params.file.name)}`;
  const filePath = `${session.user.id}/${params.incidentId}/${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .upload(filePath, params.file, {
      contentType: params.file.type || 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`上傳照片至 Storage 失敗：${uploadError.message}`);
  }

  const kind = params.kind || (params.file.type.startsWith('image/') ? 'photo' : 'file');
  const takenAt = params.takenAt || new Date().toISOString();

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
