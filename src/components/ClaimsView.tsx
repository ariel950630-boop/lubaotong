import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatEvidenceTimestamp,
  formatTripDatesRange,
} from '../data/travelData';
import {
  getFallbackRequiredDocs,
  getNoticeDeadlineInfo,
} from '../services/incidentService';
import type {
  AppScreen,
  ClaimStatus,
  CreateIncidentInput,
  CreateIncidentPreset,
  DbEvidenceRow,
  DbIncident,
  DbIncidentChecklistItem,
  Flight,
  PolicyCatalogData,
  Trip,
  UserPolicy,
} from '../types';
import { Icon } from './Icon';

const CLAIMS_TAB_STORAGE_KEY = 'tc_claims_tab_v1';
type ClaimsFilterTab = 'in_progress' | 'closed' | 'all';

function loadSavedClaimsTab(): ClaimsFilterTab {
  try {
    const raw = localStorage.getItem(CLAIMS_TAB_STORAGE_KEY);
    if (raw === 'in_progress' || raw === 'closed' || raw === 'all') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'in_progress';
}

function saveClaimsTab(tab: ClaimsFilterTab): void {
  try {
    localStorage.setItem(CLAIMS_TAB_STORAGE_KEY, tab);
  } catch {
    // Ignore storage errors
  }
}

function isIncidentInProgress(status: ClaimStatus): boolean {
  return status === '準備中' || status === '已送件' || status === '審核中';
}

function isIncidentClosed(status: ClaimStatus): boolean {
  return status === '已核付' || status === '拒賠';
}

function compareInProgressIncidents(a: DbIncident, b: DbIncident): number {
  const aIsPrep = a.status === '準備中';
  const bIsPrep = b.status === '準備中';
  if (aIsPrep !== bIsPrep) {
    return aIsPrep ? -1 : 1;
  }
  if (aIsPrep && bIsPrep) {
    // Sort by notice_deadline ascending (earliest / expired first; null last)
    const aDeadline = a.notice_deadline ? new Date(a.notice_deadline).getTime() : Number.MAX_SAFE_INTEGER;
    const bDeadline = b.notice_deadline ? new Date(b.notice_deadline).getTime() : Number.MAX_SAFE_INTEGER;
    return aDeadline - bDeadline;
  }
  // Both are 已送件 (or legacy 審核中): sort by reported_at ascending (oldest first)
  const aRep = a.reported_at ? new Date(a.reported_at).getTime() : Number.MAX_SAFE_INTEGER;
  const bRep = b.reported_at ? new Date(b.reported_at).getTime() : Number.MAX_SAFE_INTEGER;
  return aRep - bRep;
}

function compareClosedIncidents(a: DbIncident, b: DbIncident): number {
  const aTime = new Date(
    (a.status === '已核付' ? a.paid_at : null) || a.reported_at || a.occurred_at || 0
  ).getTime();
  const bTime = new Date(
    (b.status === '已核付' ? b.paid_at : null) || b.reported_at || b.occurred_at || 0
  ).getTime();
  return bTime - aTime;
}

const CLAIM_PROGRESS_STEPS = ['準備中', '已送件', '已核付'] as const;

function getDaysSinceDate(isoOrDate: string | null | undefined): number | null {
  if (!isoOrDate) return null;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetLocal = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return Math.max(0, Math.round((todayLocal.getTime() - targetLocal.getTime()) / 86400000));
}

function ClaimProgressBar({ status }: { status: ClaimStatus }) {
  const isRejected = status === '拒賠';
  const normalizedStatus = status === '審核中' ? '已送件' : status;
  const activeIdx = isRejected
    ? 2
    : Math.max(0, CLAIM_PROGRESS_STEPS.indexOf(normalizedStatus as (typeof CLAIM_PROGRESS_STEPS)[number]));

  const steps = isRejected
    ? (['準備中', '已送件', '拒賠'] as const)
    : CLAIM_PROGRESS_STEPS;

  return (
    <div className="flex items-center gap-1.5" aria-label={`理賠進度：${status}`}>
      {steps.map((step, idx) => {
        const reached = idx <= activeIdx;
        const isRedStep = isRejected && idx === 2;
        return (
          <div key={step} className="flex-1 flex flex-col gap-1">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                isRedStep
                  ? 'bg-emergency'
                  : reached
                  ? 'bg-primary'
                  : 'bg-surface-container-high'
              }`}
            />
            <span
              className={`text-[11px] text-center font-medium ${
                isRedStep
                  ? 'text-emergency font-semibold'
                  : reached
                  ? 'text-primary'
                  : 'text-on-surface-variant'
              }`}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function getIncidentBadge(status: ClaimStatus): { label: string; className: string } {
  switch (status) {
    case '已核付':
      return { label: '已核付', className: 'bg-secondary-container text-on-secondary-container' };
    case '拒賠':
      return { label: '拒賠', className: 'bg-emergency-container text-on-emergency-container' };
    case '已送件':
    case '審核中':
      return { label: status, className: 'bg-warning-container text-on-warning-container' };
    case '準備中':
    default:
      return { label: '準備中', className: 'bg-surface-container text-on-surface-variant' };
  }
}

interface ClaimsViewProps {
  trip: Trip | null;
  userTrips: Trip[];
  flights: Flight[];
  primaryFlight: Flight | null;
  userPolicy: UserPolicy | null;
  userPolicies: UserPolicy[];
  policyCatalog: PolicyCatalogData | null;
  incidents: DbIncident[];
  focusIncidentId?: string | null;
  onClearFocusIncident?: () => void;
  createIncidentPreset?: CreateIncidentPreset | null;
  onClearCreateIncidentPreset?: () => void;
  checklistItems: DbIncidentChecklistItem[];
  evidenceFiles: DbEvidenceRow[];
  isAuthenticated: boolean;
  onRequestLogin: (reason?: string) => void;
  onCreateIncident: (input: CreateIncidentInput) => Promise<DbIncident>;
  onUpdateIncidentStatus: (
    incidentId: string,
    status: ClaimStatus,
    extra?: { paidAt?: string | null; paidAmount?: number | null }
  ) => Promise<void>;
  onUploadEvidence: (params: {
    file: File;
    incidentId: string;
    docType: string;
    checklistId?: string;
  }) => Promise<void>;
  onDeleteEvidence: (evidenceId: string) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onShowToast: (msg: string) => void;
}

export const ClaimsView: React.FC<ClaimsViewProps> = ({
  trip,
  userTrips,
  flights,
  primaryFlight,
  userPolicy,
  userPolicies,
  policyCatalog,
  incidents,
  focusIncidentId,
  onClearFocusIncident,
  createIncidentPreset,
  onClearCreateIncidentPreset,
  checklistItems,
  evidenceFiles,
  isAuthenticated,
  onRequestLogin,
  onCreateIncident,
  onUpdateIncidentStatus,
  onUploadEvidence,
  onDeleteEvidence,
  onNavigate,
  onShowToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [previewEvidence, setPreviewEvidence] = useState<DbEvidenceRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingEvidenceId, setDeletingEvidenceId] = useState<string | null>(null);

  useEffect(() => {
    if (focusIncidentId && incidents.some((i) => i.id === focusIncidentId)) {
      setSelectedIncidentId(focusIncidentId);
      onClearFocusIncident?.();
    }
  }, [focusIncidentId, incidents, onClearFocusIncident]);

  useEffect(() => {
    if (!createIncidentPreset) return;
    setIncidentFormError(null);
    setFormPolicyId(createIncidentPreset.userPolicyId);
    setFormItem(createIncidentPreset.item);
    setFormFlightId(createIncidentPreset.flightId);
    setFormOccurredAt(createIncidentPreset.occurredAt);
    setFormDelayHours(
      createIncidentPreset.delayHours !== null ? String(createIncidentPreset.delayHours) : ''
    );
    setShowAddIncident(true);
    onClearCreateIncidentPreset?.();
  }, [createIncidentPreset, onClearCreateIncidentPreset]);

  const [showAddIncident, setShowAddIncident] = useState(false);
  const [formPolicyId, setFormPolicyId] = useState('');
  const [formFlightId, setFormFlightId] = useState('');
  const [formItem, setFormItem] = useState('');
  const [formOccurredAt, setFormOccurredAt] = useState('');
  const [formDelayHours, setFormDelayHours] = useState('');
  const [savingIncident, setSavingIncident] = useState(false);
  const [incidentFormError, setIncidentFormError] = useState<string | null>(null);

  const [generatedSummary, setGeneratedSummary] = useState<string | null>(null);
  const [activeFilterTab, setActiveFilterTab] = useState<ClaimsFilterTab>(() =>
    loadSavedClaimsTab()
  );
  const [selectedTripFilter, setSelectedTripFilter] = useState<string>('all');
  const [paidModalIncidentId, setPaidModalIncidentId] = useState<string | null>(null);
  const [paidAtInput, setPaidAtInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [savingPaid, setSavingPaid] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    incidentId: string;
    targetStatus: ClaimStatus;
    title: string;
    message: string;
    confirmLabel: string;
    isDanger?: boolean;
  } | null>(null);
  const [savingAction, setSavingAction] = useState(false);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? null,
    [incidents, selectedIncidentId]
  );

  const distinctIncidentTrips = useMemo(() => {
    const tripIds = Array.from(
      new Set(incidents.map((i) => i.trip_id).filter((id): id is string => Boolean(id)))
    );
    return tripIds.map((id) => {
      const matched = userTrips.find((t) => t.id === id) ?? (trip?.id === id ? trip : null);
      return {
        id,
        label: matched ? `${matched.destination}（${matched.startDate}）` : id.slice(0, 8),
      };
    });
  }, [incidents, trip, userTrips]);

  const tripFilteredIncidents = useMemo(() => {
    if (distinctIncidentTrips.length <= 1 || selectedTripFilter === 'all') {
      return incidents;
    }
    return incidents.filter((inc) => inc.trip_id === selectedTripFilter);
  }, [distinctIncidentTrips.length, incidents, selectedTripFilter]);

  const inProgressCount = useMemo(
    () => tripFilteredIncidents.filter((inc) => isIncidentInProgress(inc.status)).length,
    [tripFilteredIncidents]
  );

  const closedCount = useMemo(
    () => tripFilteredIncidents.filter((inc) => isIncidentClosed(inc.status)).length,
    [tripFilteredIncidents]
  );

  const displayedIncidents = useMemo(() => {
    if (activeFilterTab === 'in_progress') {
      return tripFilteredIncidents
        .filter((inc) => isIncidentInProgress(inc.status))
        .sort(compareInProgressIncidents);
    }
    if (activeFilterTab === 'closed') {
      return tripFilteredIncidents
        .filter((inc) => isIncidentClosed(inc.status))
        .sort(compareClosedIncidents);
    }
    const inProg = tripFilteredIncidents
      .filter((inc) => isIncidentInProgress(inc.status))
      .sort(compareInProgressIncidents);
    const closed = tripFilteredIncidents
      .filter((inc) => isIncidentClosed(inc.status))
      .sort(compareClosedIncidents);
    return [...inProg, ...closed];
  }, [activeFilterTab, tripFilteredIncidents]);

  const handleTabChange = (nextTab: ClaimsFilterTab) => {
    setActiveFilterTab(nextTab);
    saveClaimsTab(nextTab);
  };

  const getIncidentPolicyHotline = (inc: DbIncident): string => {
    const up = userPolicies.find((p) => p.id === inc.user_policy_id) ?? userPolicy;
    if (up?.emergencyHotline) return up.emergencyHotline;
    const productId = up?.tiiProductId || up?.planId;
    const catalogPolicy = productId
      ? policyCatalog?.policies.find((p) => p.tii_product_id === productId)
      : undefined;
    return catalogPolicy?.company?.emergency_phone || '';
  };

  const handleMarkSubmittedClick = (inc: DbIncident, missingDocsCount: number) => {
    if (missingDocsCount > 0) {
      setConfirmAction({
        incidentId: inc.id,
        targetStatus: '已送件',
        title: '確認送出申請',
        message: `還有 ${missingDocsCount} 項文件沒備齊，確定已經送出了嗎？`,
        confirmLabel: '確定已送出',
      });
      return;
    }
    void onUpdateIncidentStatus(inc.id, '已送件');
  };

  const handleOpenPaidModal = (incidentId: string) => {
    setPaidModalIncidentId(incidentId);
    setPaidAtInput(new Date().toISOString().slice(0, 10));
    setPaidAmountInput('');
  };

  const handleMarkRejectedClick = (incidentId: string) => {
    setConfirmAction({
      incidentId,
      targetStatus: '拒賠',
      title: '確認標記為拒賠',
      message: '確定要將這筆理賠案件標記為「拒賠」嗎？',
      confirmLabel: '確定拒賠',
      isDanger: true,
    });
  };

  const handleRevertStatusClick = (inc: DbIncident) => {
    const previousStatus: ClaimStatus =
      inc.status === '已送件' || inc.status === '審核中' ? '準備中' : '已送件';
    setConfirmAction({
      incidentId: inc.id,
      targetStatus: previousStatus,
      title: '確認撤回狀態',
      message: `確定要撤回並回到「${previousStatus}」狀態嗎？`,
      confirmLabel: `撤回至${previousStatus}`,
    });
  };

  const handleExecuteConfirmAction = async () => {
    if (!confirmAction) return;
    setSavingAction(true);
    try {
      await onUpdateIncidentStatus(confirmAction.incidentId, confirmAction.targetStatus);
      setConfirmAction(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '更新理賠狀態失敗');
    } finally {
      setSavingAction(false);
    }
  };

  const handleConfirmPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paidModalIncidentId) return;
    setSavingPaid(true);
    try {
      const parsedAmount =
        paidAmountInput.trim() !== '' && !Number.isNaN(Number(paidAmountInput))
          ? Number(paidAmountInput)
          : null;
      await onUpdateIncidentStatus(paidModalIncidentId, '已核付', {
        paidAt: paidAtInput || null,
        paidAmount: parsedAmount,
      });
      setPaidModalIncidentId(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '更新核付狀態失敗');
    } finally {
      setSavingPaid(false);
    }
  };

  const buildSubmissionSummary = (inc: DbIncident): string => {
    const up = userPolicies.find((p) => p.id === inc.user_policy_id) ?? userPolicy;
    const productId = up?.tiiProductId || up?.planId;
    const catalogPolicy = productId
      ? policyCatalog?.policies.find((p) => p.tii_product_id === productId)
      : undefined;
    const cov = catalogPolicy?.coverages.find((c) => c.item === inc.item);

    const incChecklist = checklistItems.filter((c) => c.incident_id === inc.id);
    const checklistLines =
      incChecklist.length > 0
        ? incChecklist.map((c) => `  - ${c.doc_type}：${c.done ? '已備齊' : '未備齊'}`)
        : ['  （尚無文件清單）'];

    const clauseLine = cov?.clause_no ? `條款編號：${cov.clause_no}` : '條款編號：依保單條款';
    const evidenceSnippet = cov?.evidence
      ? `條款原文節錄：${cov.evidence.slice(0, 140)}${cov.evidence.length > 140 ? '…' : ''}`
      : '';

    return [
      '【旅保通 TravelCare 理賠送件摘要】',
      `保險公司：${up?.insurerName || catalogPolicy?.company_name || '未填寫'}`,
      `保單名稱：${up?.planName || catalogPolicy?.name_raw || '未填寫'}`,
      `保單號碼：${up?.policyNumber || '未填寫'}`,
      `保障項目：${inc.item}`,
      `事故發生時間：${inc.occurred_at ? inc.occurred_at.slice(0, 10) : '未填寫'}`,
      ...(inc.delay_hours !== null && inc.delay_hours !== undefined
        ? [`延誤時數：${inc.delay_hours} 小時`]
        : []),
      `通知期限：${inc.notice_deadline || '依保單條款'}`,
      `理賠申請期限：${inc.claim_deadline || '依保單條款'}`,
      '應備文件清單：',
      ...checklistLines,
      clauseLine,
      ...(evidenceSnippet ? [evidenceSnippet] : []),
      '本摘要由旅保通整理，實際理賠以保險公司審核為準',
    ].join('\n');
  };

  const selectedFormUserPolicy = useMemo(
    () => userPolicies.find((up) => up.id === formPolicyId) ?? null,
    [formPolicyId, userPolicies]
  );

  const selectedPolicyCoverages = useMemo(() => {
    if (!selectedFormUserPolicy || !policyCatalog) return [];
    const productId = selectedFormUserPolicy.tiiProductId || selectedFormUserPolicy.planId;
    const matched = policyCatalog.policies.find((p) => p.tii_product_id === productId);
    return matched?.coverages ?? [];
  }, [policyCatalog, selectedFormUserPolicy]);

  const selectedCoverageMeta = useMemo(
    () => selectedPolicyCoverages.find((c) => c.item === formItem) ?? null,
    [formItem, selectedPolicyCoverages]
  );

  const isDelayItem = formItem.includes('班機延誤') || formItem.includes('行李延誤');

  const computeFlightDelayHours = (flight: Flight | undefined): string => {
    if (!flight) return '';
    const startRaw = flight.actualDeparture && flight.scheduledDeparture
      ? [flight.scheduledDeparture, flight.actualDeparture]
      : flight.actualArrival && flight.scheduledArrival
      ? [flight.scheduledArrival, flight.actualArrival]
      : null;
    if (!startRaw) return '';
    const s = new Date(startRaw[0]).getTime();
    const a = new Date(startRaw[1]).getTime();
    if (Number.isNaN(s) || Number.isNaN(a) || a <= s) return '';
    return String(Math.round(((a - s) / 3600000) * 10) / 10);
  };

  const openAddIncidentModal = () => {
    setIncidentFormError(null);
    const defaultPolicy = userPolicy ?? userPolicies[0] ?? null;
    setFormPolicyId(defaultPolicy?.id ?? '');
    const productId = defaultPolicy?.tiiProductId || defaultPolicy?.planId;
    const firstItem =
      policyCatalog?.policies.find((p) => p.tii_product_id === productId)?.coverages[0]?.item ?? '';
    setFormItem(firstItem);
    const defaultFlight = primaryFlight ?? null;
    setFormFlightId(defaultFlight?.id ?? '');
    setFormOccurredAt(new Date().toISOString().slice(0, 10));
    setFormDelayHours(computeFlightDelayHours(defaultFlight ?? undefined));
    setShowAddIncident(true);
  };

  const handleSaveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFormUserPolicy) {
      setIncidentFormError('請先選擇要申請的保單');
      return;
    }
    if (!formItem.trim() || !formOccurredAt) {
      setIncidentFormError('請選擇保障項目與發生日期');
      return;
    }
    if (isDelayItem && (!formDelayHours.trim() || Number.isNaN(Number(formDelayHours)) || Number(formDelayHours) < 0)) {
      setIncidentFormError('延誤類項目請填寫有效的延誤時數');
      return;
    }
    const productId = selectedFormUserPolicy.tiiProductId || selectedFormUserPolicy.planId || null;

    setSavingIncident(true);
    setIncidentFormError(null);
    try {
      await onCreateIncident({
        userPolicyId: selectedFormUserPolicy.id,
        tiiProductId: productId,
        tripId: trip?.id ?? null,
        flightId: formFlightId || null,
        item: formItem.trim(),
        occurredAt: formOccurredAt,
        delayHours: isDelayItem && formDelayHours ? Number(formDelayHours) : null,
      });
      setShowAddIncident(false);
    } catch (err) {
      setIncidentFormError(err instanceof Error ? err.message : '新增事故失敗，請稍後再試');
    } finally {
      setSavingIncident(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetIncidentId = selectedIncident?.id ?? incidents[0]?.id;
    if (!targetIncidentId) {
      onShowToast('請先新增一筆理賠事故再上傳照片');
      return;
    }
    setUploading(true);
    try {
      await onUploadEvidence({
        file,
        incidentId: targetIncidentId,
        docType: '其他證明',
      });
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '上傳照片失敗');
    } finally {
      setUploading(false);
    }
  };

  const handleExportPackage = () => {
    const summaryText = [
      '=== 旅保通 TravelCare 理賠申請包摘要 ===',
      `保單號碼：${userPolicy?.policyNumber || '尚未新增'}`,
      `承保公司：${userPolicy?.insurerDisplay || '尚未新增'}`,
      `旅遊期間：${
        trip ? `${formatTripDatesRange(trip)} (${trip.destination}` : '尚未設定旅程 ('
      }${primaryFlight ? ` · ${primaryFlight.flightCode}` : ''})`,
      '',
      '【理賠案件狀態】',
      ...incidents.map(
        (ev, idx) =>
          `${idx + 1}. ${ev.item} — ${ev.status} · 通知截止：${ev.notice_deadline || '依條款'} · 理賠期限：${ev.claim_deadline || '依條款'}`
      ),
      '',
      `【已彙整證據檔案（共 ${evidenceFiles.length} 份）】`,
      ...evidenceFiles.map(
        (f, idx) =>
          `${idx + 1}. [${f.doc_type}] ${f.file_path} (${f.taken_at ? formatEvidenceTimestamp(f.taken_at) : '—'})`
      ),
      '',
      '※ 請連同正本收據與登機證提交至保險公司線上理賠平台。',
    ].join('\n');

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `旅保通理賠申請包_${userPolicy?.policyNumber || '未登錄保單'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(`已匯出理賠申請包（含 ${evidenceFiles.length} 份證據清單）`);
  };

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary">理賠進度與證據</span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px]">
            理賠管理
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sos')}
          aria-label="SOS 緊急救援"
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-emergency text-on-emergency font-label text-[12px] font-semibold shadow-sm hover:opacity-95 shrink-0"
        >
          <span>SOS</span>
        </button>
      </header>

      <main className="px-4 lg:px-8 flex flex-col gap-6">
        {!isAuthenticated ? (
          <section
            aria-label="登入以管理理賠與證據"
            className="bg-surface rounded-lg p-6 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] max-w-lg flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Icon name="receipt_long" className="text-[24px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-[17px] font-semibold text-on-surface">
                  追蹤理賠進度與管理證據收納夾
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
                  登入後即可建立事故紀錄、依保單自動計算通知與理賠期限，並上傳照片至私人證據收納夾。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRequestLogin('登入後即可查看你的理賠案件進度與上傳證據照片。')}
              className="w-full py-3 px-4 min-h-[46px] rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
            >
              登入以管理理賠
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Incidents List */}
            <section aria-label="理賠案件列表" className="lg:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  理賠事故
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('claim-prep')}
                    className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant font-label text-[12px] font-medium text-on-surface hover:bg-surface-container"
                  >
                    應備文件清單
                  </button>
                  <button
                    type="button"
                    onClick={openAddIncidentModal}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95"
                  >
                    <Icon name="add" className="text-[16px]" aria-hidden="true" />
                    <span>新增事故</span>
                  </button>
                </div>
              </div>

              {/* Tabs & Optional Trip Filter */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div role="tablist" aria-label="理賠案件狀態篩選" className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'in_progress', label: '進行中', count: inProgressCount },
                      { id: 'closed', label: '已結案', count: closedCount },
                      { id: 'all', label: '全部', count: tripFilteredIncidents.length },
                    ] as const
                  ).map((tab) => {
                    const active = activeFilterTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => handleTabChange(tab.id)}
                        className={`px-3 py-1.5 rounded-full font-label text-[12px] font-medium transition-colors tabular-nums ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                        }`}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    );
                  })}
                </div>

                {distinctIncidentTrips.length > 1 && (
                  <select
                    aria-label="篩選行程"
                    value={selectedTripFilter}
                    onChange={(e) => setSelectedTripFilter(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-[12px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="all">全部行程</option>
                    {distinctIncidentTrips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {displayedIncidents.length === 0 ? (
                <div className="bg-surface rounded-lg p-6 border border-outline-variant flex flex-col gap-3 text-[13px] text-on-surface-variant">
                  <p>
                    {activeFilterTab === 'in_progress'
                      ? '目前沒有進行中的理賠'
                      : activeFilterTab === 'closed'
                      ? '目前沒有已結案的理賠'
                      : '目前尚無理賠事故紀錄。點擊右上角「新增事故」即可建立案件並自動帶出應備文件與截止期限。'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {displayedIncidents.map((inc) => {
                    const badge = getIncidentBadge(inc.status);
                    const incChecklist = checklistItems.filter((c) => c.incident_id === inc.id);
                    const doneCount = incChecklist.filter((c) => c.done).length;
                    const missingCount = Math.max(0, incChecklist.length - doneCount);
                    const allDocsReady = incChecklist.length > 0 && missingCount === 0;
                    const deadlineInfo = getNoticeDeadlineInfo(inc.notice_deadline);
                    const daysSinceReported =
                      inc.status === '已送件' || inc.status === '審核中'
                        ? getDaysSinceDate(inc.reported_at)
                        : null;
                    const hotline = getIncidentPolicyHotline(inc);
                    const isClosed = isIncidentClosed(inc.status);

                    return (
                      <article
                        key={inc.id}
                        className={`rounded-lg p-4 border shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-3 ${
                          isClosed
                            ? 'bg-surface-container-low border-outline-variant/70 opacity-85'
                            : 'bg-surface border-outline-variant'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-col gap-0.5">
                            <h3 className="font-title text-[16px] font-semibold text-on-surface">
                              {inc.item}
                            </h3>
                            <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                              發生日期：{inc.occurred_at ? inc.occurred_at.slice(0, 10) : '—'}
                              {inc.delay_hours ? ` · 延誤 ${inc.delay_hours} 小時` : ''}
                            </span>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold shrink-0 ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>

                        {deadlineInfo && (
                          <div
                            className={`rounded-md px-3 py-1.5 text-[12px] font-medium flex items-center gap-1.5 ${
                              deadlineInfo.isUrgent
                                ? 'bg-emergency-container/60 text-emergency'
                                : 'bg-surface-container-low text-on-surface-variant'
                            }`}
                          >
                            <Icon name="schedule" className="text-[16px] shrink-0" aria-hidden="true" />
                            <span>{deadlineInfo.label}</span>
                          </div>
                        )}

                        <ClaimProgressBar status={inc.status} />

                        {inc.status === '已核付' &&
                          (inc.paid_at || inc.paid_amount !== null) && (
                            <div className="rounded-md bg-secondary-container/40 px-3 py-1.5 text-[12px] text-on-surface flex items-center justify-between gap-2">
                              <span>
                                核付日期：{inc.paid_at ? inc.paid_at.slice(0, 10) : '—'}
                              </span>
                              {inc.paid_amount !== null && inc.paid_amount !== undefined && (
                                <span className="font-mono font-semibold text-primary tabular-nums">
                                  核付金額：${inc.paid_amount.toLocaleString()}
                                </span>
                              )}
                            </div>
                          )}

                        <div className="grid grid-cols-2 gap-2 text-[12px] bg-surface-container-low rounded-md p-2.5">
                          <div>
                            <div className="text-on-surface-variant">通知期限</div>
                            <div className="font-mono font-medium text-on-surface tabular-nums">
                              {inc.notice_deadline || '依條款'}
                            </div>
                          </div>
                          <div>
                            <div className="text-on-surface-variant">理賠申請截止</div>
                            <div className="font-mono font-medium text-on-surface tabular-nums">
                              {inc.claim_deadline || '依條款'}
                            </div>
                          </div>
                        </div>

                        {inc.status === '準備中' && allDocsReady && (
                          <div className="rounded-md bg-secondary-container/50 border border-primary/25 px-3 py-2 text-[12px] font-medium text-on-surface">
                            文件都備齊了，送出申請後記得回來按「我已經送出申請」
                          </div>
                        )}

                        {(inc.status === '已送件' || inc.status === '審核中') &&
                          daysSinceReported !== null && (
                            <div className="flex flex-col gap-1.5">
                              <div className="rounded-md bg-primary-container/50 px-3 py-1.5 text-[12px] font-medium text-primary">
                                已送件 {daysSinceReported} 天
                              </div>
                              {daysSinceReported > 15 && (
                                <div className="rounded-md bg-warning-container/70 border border-warning/40 px-3 py-2 text-[12px] text-on-warning-container flex flex-col gap-1">
                                  <span>
                                    已經超過 15 天，可以打電話向保險公司詢問進度
                                  </span>
                                  {hotline && (
                                    <a
                                      href={`tel:${hotline.replace(/\s+/g, '')}`}
                                      className="font-mono font-semibold text-primary underline w-fit"
                                    >
                                      撥打保險公司：{hotline}
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                        <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] text-on-surface-variant tabular-nums">
                              文件進度：{doneCount}/{incChecklist.length} 項
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setGeneratedSummary(null);
                                setSelectedIncidentId(inc.id);
                              }}
                              className="px-2.5 py-1 rounded-md bg-surface-container text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container-high"
                            >
                              詳情與摘要
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {inc.status === '準備中' && (
                              <button
                                type="button"
                                onClick={() => handleMarkSubmittedClick(inc, missingCount)}
                                className={`flex-1 py-2 px-3 rounded-md font-label text-[12px] font-semibold transition-colors ${
                                  allDocsReady
                                    ? 'bg-primary text-on-primary hover:opacity-95'
                                    : 'bg-primary-container text-on-primary-container hover:bg-secondary-container'
                                }`}
                              >
                                我已經送出申請
                              </button>
                            )}

                            {(inc.status === '已送件' || inc.status === '審核中') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenPaidModal(inc.id)}
                                  className="flex-1 py-2 px-3 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95"
                                >
                                  已收到理賠金
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMarkRejectedClick(inc.id)}
                                  className="py-2 px-3 rounded-md border border-emergency/40 bg-emergency-container/40 text-emergency font-label text-[12px] font-semibold hover:bg-emergency-container"
                                >
                                  被拒賠
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRevertStatusClick(inc)}
                                  className="py-2 px-2.5 rounded-md bg-surface-container text-on-surface-variant font-label text-[12px] font-medium hover:bg-surface-container-high"
                                >
                                  撤回
                                </button>
                              </>
                            )}

                            {(inc.status === '已核付' || inc.status === '拒賠') && (
                              <button
                                type="button"
                                onClick={() => handleRevertStatusClick(inc)}
                                className="py-1.5 px-3 rounded-md bg-surface-container text-on-surface-variant font-label text-[12px] font-medium hover:bg-surface-container-high"
                              >
                                撤回至上一步
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={handleExportPackage}
                className="w-full py-3 px-4 rounded-lg bg-surface border border-outline-variant font-label text-[13px] font-semibold text-on-surface hover:bg-surface-container flex items-center justify-center gap-2"
              >
                <Icon name="download" className="text-[18px] text-primary" aria-hidden="true" />
                <span>匯出理賠申請包摘要</span>
              </button>
            </section>

            {/* Evidence Folder */}
            <section aria-label="證據收納夾" className="lg:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  證據收納夾（{evidenceFiles.length} 份）
                </h2>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e)}
                  />
                  <button
                    type="button"
                    disabled={uploading || incidents.length === 0}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container disabled:opacity-50"
                  >
                    <Icon name="photo_camera" className="text-[16px]" aria-hidden="true" />
                    <span>{uploading ? '上傳中…' : '上傳照片'}</span>
                  </button>
                </div>
              </div>

              {evidenceFiles.length === 0 ? (
                <div className="bg-surface rounded-lg p-6 border border-outline-variant text-[13px] text-on-surface-variant">
                  {incidents.length === 0
                    ? '先新增一筆理賠事故後，即可上傳相關照片至證據收納夾。'
                    : '目前尚無證據照片，點擊右上角「上傳照片」或至應備文件清單拍照上傳。'}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {evidenceFiles.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setPreviewEvidence(ev)}
                      className="text-left bg-surface rounded-lg border border-outline-variant overflow-hidden hover:border-secondary transition-colors flex flex-col"
                    >
                      <div className="h-28 bg-surface-container flex items-center justify-center overflow-hidden">
                        {ev.signedUrl ? (
                          <img
                            src={ev.signedUrl}
                            alt={ev.doc_type}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Icon name="photo_camera" className="text-[28px] text-on-surface-variant" />
                        )}
                      </div>
                      <div className="p-2.5 flex flex-col gap-0.5">
                        <span className="font-title text-[13px] font-semibold text-on-surface truncate">
                          {ev.doc_type}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums truncate">
                          {ev.taken_at ? formatEvidenceTimestamp(ev.taken_at) : '—'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add Incident Modal */}
      {showAddIncident && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增理賠事故"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSaveIncident(e)}
            className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增理賠事故</h2>
              <button
                type="button"
                onClick={() => setShowAddIncident(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {userPolicies.length === 0 ? (
              <div className="flex flex-col gap-4 py-2">
                <p className="text-[14px] text-on-surface-variant leading-relaxed">
                  先加入保單，才能建立理賠案件
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddIncident(false);
                    onNavigate('coverage');
                  }}
                  className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95"
                >
                  前往加入保單
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">
                    用哪張保單申請
                  </label>
                  <select
                    required
                    value={formPolicyId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setFormPolicyId(nextId);
                      const nextUp = userPolicies.find((up) => up.id === nextId);
                      const nextProductId = nextUp?.tiiProductId || nextUp?.planId;
                      const nextCoverages =
                        policyCatalog?.policies.find((p) => p.tii_product_id === nextProductId)
                          ?.coverages ?? [];
                      setFormItem(nextCoverages[0]?.item ?? '');
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    {userPolicies.map((up) => (
                      <option key={up.id} value={up.id}>
                        {up.insurerDisplay}
                        {up.policyNumber ? `（${up.policyNumber}）` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">
                    保障項目
                  </label>
                  <select
                    required
                    value={formItem}
                    onChange={(e) => setFormItem(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    {selectedPolicyCoverages.length === 0 ? (
                      <option value="">此保單尚無可選保障項目</option>
                    ) : (
                      selectedPolicyCoverages.map((cov) => (
                        <option key={cov.item_code || cov.item} value={cov.item}>
                          {cov.item}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {selectedCoverageMeta && (
                  <div className="rounded-md bg-primary-container/50 border border-primary/20 p-3 flex flex-col gap-1 text-[12px]">
                    <div className="font-semibold text-primary">項目條件重點</div>
                    <div className="text-on-surface">
                      延誤門檻：
                      {selectedCoverageMeta.threshold_hours !== null &&
                      selectedCoverageMeta.threshold_hours !== undefined
                        ? `需延誤 ${selectedCoverageMeta.threshold_hours} 小時以上`
                        : '無延誤時數門檻'}
                    </div>
                    <div className="text-on-surface">
                      通知期限：
                      {selectedCoverageMeta.notice_days !== null &&
                      selectedCoverageMeta.notice_days !== undefined
                        ? `事故發生後 ${selectedCoverageMeta.notice_days} 日內`
                        : '依保單條款'}
                    </div>
                    <div className="text-on-surface">
                      應備文件：
                      {selectedCoverageMeta.required_docs &&
                      selectedCoverageMeta.required_docs.length > 0
                        ? `${selectedCoverageMeta.required_docs.length} 項`
                        : `使用常見文件（${getFallbackRequiredDocs(selectedCoverageMeta.item).length} 項）`}
                    </div>
                  </div>
                )}

                {flights.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">
                      關聯航班（選填）
                    </label>
                    <select
                      value={formFlightId}
                      onChange={(e) => {
                        const nextFlightId = e.target.value;
                        setFormFlightId(nextFlightId);
                        const chosenFlight = flights.find((f) => f.id === nextFlightId);
                        const autoDelay = computeFlightDelayHours(chosenFlight);
                        if (autoDelay) {
                          setFormDelayHours(autoDelay);
                        }
                      }}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    >
                      <option value="">不指定航班</option>
                      {flights.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.flightCode} · {f.flightDate}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">
                    發生日期
                  </label>
                  <input
                    type="date"
                    required
                    value={formOccurredAt}
                    onChange={(e) => setFormOccurredAt(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                {isDelayItem && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12px] font-medium text-on-surface-variant">
                      延誤時數（小時）
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={0.5}
                      value={formDelayHours}
                      onChange={(e) => setFormDelayHours(e.target.value)}
                      placeholder="例如：4.5"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    />
                    {selectedCoverageMeta?.threshold_hours !== null &&
                      selectedCoverageMeta?.threshold_hours !== undefined &&
                      formDelayHours.trim() !== '' &&
                      !Number.isNaN(Number(formDelayHours)) &&
                      Number(formDelayHours) < selectedCoverageMeta.threshold_hours && (
                        <div
                          role="alert"
                          className="rounded-md bg-warning-container border border-warning/40 px-3 py-2 text-[12px] text-on-warning-container font-medium"
                        >
                          這張保單要延誤 {selectedCoverageMeta.threshold_hours} 小時以上才理賠，目前未達門檻
                        </div>
                      )}
                  </div>
                )}

                {incidentFormError && (
                  <p className="text-[12px] text-emergency">{incidentFormError}</p>
                )}

                <button
                  type="submit"
                  disabled={savingIncident || !formItem}
                  className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60"
                >
                  {savingIncident ? '建立中…' : '建立事故紀錄'}
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedIncident.item}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                {selectedIncident.item}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setGeneratedSummary(null);
                  setSelectedIncidentId(null);
                }}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <ClaimProgressBar status={selectedIncident.status} />
            <div className="grid grid-cols-2 gap-2.5 text-[12px] bg-surface-container-low rounded-md p-3">
              <div>
                <div className="text-on-surface-variant">狀態</div>
                <div className="font-semibold text-on-surface">{selectedIncident.status}</div>
              </div>
              <div>
                <div className="text-on-surface-variant">發生日期</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.occurred_at ? selectedIncident.occurred_at.slice(0, 10) : '—'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">通知期限</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.notice_deadline || '依條款'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">申請截止日</div>
                <div className="font-mono text-on-surface">
                  {selectedIncident.claim_deadline || '依條款'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentId(null);
                  onNavigate('claim-prep');
                }}
                className="py-2.5 px-3 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold"
              >
                準備應備文件
              </button>
              <button
                type="button"
                onClick={() => setGeneratedSummary(buildSubmissionSummary(selectedIncident))}
                className="py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold"
              >
                產生送件摘要
              </button>
            </div>

            {generatedSummary && (
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-3">
                <pre className="whitespace-pre-wrap font-body text-[12px] text-on-surface leading-relaxed">
                  {generatedSummary}
                </pre>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedSummary);
                      onShowToast('已複製送件摘要');
                    }}
                    className="flex-1 py-2 px-3 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Icon name="content_copy" className="text-[16px]" aria-hidden="true" />
                    <span>複製</span>
                  </button>
                  {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator
                          .share({
                            title: `理賠送件摘要：${selectedIncident.item}`,
                            text: generatedSummary,
                          })
                          .catch(() => {});
                      }}
                      className="flex-1 py-2 px-3 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <Icon name="share" className="text-[16px]" aria-hidden="true" />
                      <span>分享</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Paid Info Modal */}
      {paidModalIncidentId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="填寫核付資訊"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleConfirmPaid(e)}
            className="w-full max-w-sm bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                核付資訊（選填）
              </h2>
              <button
                type="button"
                onClick={() => setPaidModalIncidentId(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                核付日期（選填）
              </label>
              <input
                type="date"
                value={paidAtInput}
                onChange={(e) => setPaidAtInput(e.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[12px] font-medium text-on-surface-variant">
                核付金額（元，選填）
              </label>
              <input
                type="number"
                min={0}
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value)}
                placeholder="例如：2000"
                className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaidModalIncidentId(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={savingPaid}
                className="flex-1 py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold disabled:opacity-50"
              >
                {savingPaid ? '儲存中…' : '確認已核付'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Action Confirmation Modal */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={confirmAction.title}
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-sm bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2
                className={`font-headline text-[18px] font-bold ${
                  confirmAction.isDanger ? 'text-emergency' : 'text-on-surface'
                }`}
              >
                {confirmAction.title}
              </h2>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              {confirmAction.message}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingAction}
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 px-3 rounded-md bg-surface-container text-on-surface font-label text-[13px] font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={() => void handleExecuteConfirmAction()}
                className={`flex-1 py-2.5 px-3 rounded-md font-label text-[13px] font-semibold disabled:opacity-50 ${
                  confirmAction.isDanger
                    ? 'bg-emergency text-on-emergency hover:opacity-95'
                    : 'bg-primary text-on-primary hover:opacity-95'
                }`}
              >
                {savingAction ? '處理中…' : confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Preview Modal */}
      {previewEvidence && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewEvidence.doc_type}
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-[10px] border border-outline-variant p-4 flex flex-col gap-3 shadow-[0_6px_20px_rgba(31,45,34,0.12)]">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                {previewEvidence.doc_type}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewEvidence(null)}
                aria-label="關閉預覽"
                className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            {previewEvidence.signedUrl ? (
              <img
                src={previewEvidence.signedUrl}
                alt={previewEvidence.doc_type}
                className="w-full max-h-[60vh] object-contain rounded-md bg-surface-container"
              />
            ) : (
              <div className="py-10 text-center text-[13px] text-on-surface-variant bg-surface-container rounded-md">
                暫無法產生預覽網址
              </div>
            )}
            <p className="font-mono text-[11px] text-on-surface-variant break-all">
              {previewEvidence.file_path}
            </p>
            <button
              type="button"
              disabled={deletingEvidenceId === previewEvidence.id}
              onClick={() => {
                const targetId = previewEvidence.id;
                setDeletingEvidenceId(targetId);
                void onDeleteEvidence(targetId)
                  .then(() => {
                    setPreviewEvidence(null);
                  })
                  .catch((err) => {
                    onShowToast(err instanceof Error ? err.message : '刪除照片失敗');
                  })
                  .finally(() => {
                    setDeletingEvidenceId(null);
                  });
              }}
              className="w-full py-2 px-3 rounded-md border border-emergency/40 bg-emergency-container/40 text-emergency font-label text-[13px] font-semibold hover:bg-emergency-container disabled:opacity-50"
            >
              {deletingEvidenceId === previewEvidence.id ? '刪除中…' : '刪除這張照片'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
