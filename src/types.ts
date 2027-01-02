export type AppScreen =
  | 'home'
  | 'compare'
  | 'coverage'
  | 'ai-chat'
  | 'claims'
  | 'recommendations'
  | 'luggage-check'
  | 'claim-prep'
  | 'sos'
  | 'daily-checkin'
  | 'credit-cards'
  | 'settings';

export type CoverageCategory =
  | 'travel_accident'
  | 'medical'
  | 'inconvenience'
  | 'liability';

export const COVERAGE_CATEGORIES: CoverageCategory[] = [
  'travel_accident',
  'medical',
  'inconvenience',
  'liability',
];

export const COVERAGE_CATEGORY_LABELS: Record<CoverageCategory, string> = {
  travel_accident: '旅平險',
  medical: '海外醫療',
  inconvenience: '不便險',
  liability: '個人責任',
};

export type FlightStatus = '正常' | '延誤' | '取消' | '已落地';

export interface Trip {
  id: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  timezone: string; // IANA timezone, e.g. Asia/Tokyo
  inviteCode: string;
  currentAddress: string;
  coordinates: string;
}

export interface Flight {
  id: string;
  tripId: string;
  flightCode: string;
  flightDate: string; // YYYY-MM-DD
  leg?: string; // 去程 / 回程 / 轉機
  departureAirport: string;
  arrivalAirport: string;
  scheduledDeparture: string; // ISO or HH:mm with date
  actualDeparture?: string;
  scheduledArrival: string;
  actualArrival?: string;
  status: FlightStatus | null;
  source?: string;
  updatedAt?: string;
}

export interface CreateIncidentPreset {
  userPolicyId: string;
  item: string;
  flightId: string;
  delayHours: number | null;
  occurredAt: string;
}

export interface CreateTripInput {
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  timezone: string;
}

export interface CreateFlightInput {
  tripId: string;
  flightCode: string;
  flightDate: string; // YYYY-MM-DD
  leg: string;
  departureAirport: string;
  arrivalAirport: string;
  scheduledDeparture: string;
  scheduledArrival: string;
}

export interface UserPolicy {
  id: string;
  tripId: string;
  tiiProductId?: string;
  planId: string;
  policyNumber: string;
  insurerCode: string;
  insurerName: string;
  planName: string;
  insurerDisplay: string;
  emergencyHotline: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string; // YYYY-MM-DD
}

export interface CreditCard {
  id: string;
  bankCode: string;
  bankName: string;
  cardName: string;
  lastFour: string;
  coveredCategories: CoverageCategory[];
  flightDelayRule: string;
  baggageDelayRule: string;
  activeForTrip: boolean;
}

export type CheckinStatus = 'safe' | 'unwell' | 'need_help';

export interface DailyCheckin {
  id: string;
  tripId: string;
  date: string; // YYYY-MM-DD
  checkedAt: string; // ISO timestamp
  status: CheckinStatus;
  note: string;
  location: string;
}

export type ReminderFrequency = 'off' | 'daily' | 'twice_daily' | 'every_6h';

export interface UserSettings {
  reminderFrequency: ReminderFrequency;
  reminderTime: string; // HH:mm
  medicalRecordConsent: boolean;
  consentUpdatedAt?: string; // ISO timestamp
}

export interface ClaimReview {
  id: string;
  policyPlanId: string;
  category: CoverageCategory;
  claimDays: number;
  approved: boolean;
  comment: string;
  submittedAt: string; // YYYY-MM-DD
}

export interface Companion {
  id: string;
  name: string;
  role: string;
  phone: string;
  avatarUrl: string;
  avatarId?: string;
  initials: string;
}

export type EvidenceDocType =
  | 'damage_photo'
  | 'pir_report'
  | 'boarding_pass'
  | 'baggage_tag'
  | 'medical_receipt'
  | 'diagnosis'
  | 'delay_cert'
  | 'police_report'
  | 'other';

export const EVIDENCE_DOC_TYPE_LABELS: Record<EvidenceDocType, string> = {
  damage_photo: '損壞照片',
  pir_report: 'PIR 事故報告',
  boarding_pass: '登機證',
  baggage_tag: '行李條',
  medical_receipt: '醫療收據',
  diagnosis: '診斷證明書',
  delay_cert: '班機延誤證明',
  police_report: '報案證明',
  other: '其他證明',
};

export interface RequiredDoc {
  id: string;
  docType: EvidenceDocType;
  title: string;
  description: string;
  required: boolean;
  hasCameraAction?: boolean;
}

export interface CoverageItem {
  id: string;
  category: CoverageCategory;
  icon: string;
  covered: boolean;
  limitLabel: string;
  detail: string;
  policySource: string;
  estimatedPayoutText: string;
  requiredDocs: RequiredDoc[];
}

export interface PolicyPlan {
  id: string;
  insurerCode: string;
  insurer: string;
  planName: string;
  shortTitle: string;
  price5Days: number;
  bullets: string[];
  categoryBullets: Record<CoverageCategory, string>;
  avgClaimDays: number;
  claimCount: number;
  categories: CoverageCategory[];
  flightDelayAmount: number;
  medicalAmount: string;
  baggageAmount: string;
  liabilityAmount: string;
  officialUrl: string;
}

export interface Recommendation {
  planId: string;
  rank: number;
  subtitle: string;
  highlights: Array<{ icon: string; text: string }>;
  insight: string;
  isTopPick?: boolean;
}

export interface RecommendationCriteria {
  destination: string;
  days: number;
  budget: number;
  priority: string;
  hasCreditCardCoverage: boolean;
}

export interface ChatMessagePoint {
  text: string;
  citation: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  summary?: string;
  points?: ChatMessagePoint[];
  citation?: string;
  disclaimer?: string;
  isError?: boolean;
}

export type ClaimStatus = '準備中' | '已送件' | '審核中' | '已核付' | '拒賠';

export interface ClaimEvent {
  id: string;
  incidentId: string;
  tripId: string;
  policyId: string;
  category: CoverageCategory;
  title: string;
  subtitle: string;
  icon: string;
  status: ClaimStatus;
  claimDeadline: string; // YYYY-MM-DD
  estimatedAmount: string;
  submittedAt?: string;
  reviewNote?: string;
}

export interface EvidenceFile {
  id: string;
  title: string;
  takenAt: string; // ISO timestamp
  locationName: string;
  lat: number | null;
  lng: number | null;
  uploadedBy: string;
  incidentId: string;
  docType: EvidenceDocType;
  imageUrl: string;
  alt: string;
  fallbackIcon: string;
}

export interface PrepChecklistItem {
  id: string;
  docType: EvidenceDocType;
  title: string;
  description: string;
  required: boolean;
  checked: boolean;
  hasCameraAction?: boolean;
}

export interface PhraseCard {
  id: string;
  category: '就醫溝通' | '機場與報案';
  zh: string;
  ja: string;
  en: string;
  romaji: string;
}

export type AuthProvider = 'google' | 'email';

export interface AuthUser {
  id: string;
  email: string;
  provider: AuthProvider;
  nickname: string;
  avatarId: string;
  phone?: string;
  privacyConsentAccepted: boolean;
  privacyConsentAt?: string; // ISO timestamp
  profileCompleted: boolean;
  createdAt: string; // ISO timestamp
}

export interface CreateUserPolicyInput {
  tripId: string | null;
  tiiProductId: string;
  policyNo?: string;
  startAt: string; // YYYY-MM-DD
  endAt: string; // YYYY-MM-DD
}

export interface DbIncident {
  id: string;
  user_policy_id: string | null;
  trip_id: string | null;
  flight_id: string | null;
  item: string;
  occurred_at: string | null;
  delay_hours: number | null;
  notice_deadline: string | null;
  claim_deadline: string | null;
  reported_at: string | null;
  status: ClaimStatus;
  paid_at: string | null;
  paid_amount: number | null;
}

export interface DbIncidentChecklistItem {
  id: string;
  incident_id: string;
  doc_type: string;
  done: boolean;
  evidence_id: string | null;
}

export interface DbEvidenceRow {
  id: string;
  incident_id: string;
  doc_type: string;
  kind: string | null;
  file_path: string;
  taken_at: string | null;
  lat: number | null;
  lng: number | null;
  signedUrl?: string;
}

export interface CreateIncidentInput {
  userPolicyId: string | null;
  tiiProductId: string | null;
  tripId: string | null;
  flightId: string | null;
  item: string;
  occurredAt: string; // YYYY-MM-DD or ISO
  delayHours?: number | null;
}

export interface DbCreditCardOption {
  id: string;
  bankName: string;
  cardName: string;
}

export interface DbCardCoverage {
  id: string;
  cardId: string;
  title: string;
  summary: string;
}

export interface UserCardItem {
  id: string;
  cardId: string;
  bankName: string;
  cardName: string;
  activeForTrip: boolean;
  coverages: DbCardCoverage[];
}

export interface DbEmergencyContact {
  id: string;
  trip_id: string;
  name: string;
  phone: string;
  relation: string | null;
}

export interface AvatarOption {
  id: string;
  label: string;
  icon: string;
  bgClass: string;
  textClass: string;
}

export interface DbCompany {
  code: string;
  name: string;
  kind: string | null;
  emergency_phone: string | null;
}

export interface DbCurrentPolicy {
  tii_product_id: string;
  company_code: string;
  company_name: string;
  name_raw: string;
  product_type: string | null;
  category: string | null;
  category_codes: string[] | null;
}

export interface DbCoverage {
  tii_product_id: string;
  item: string;
  item_code: string | null;
  category_code: string | null;
  clause_no: string | null;
  benefit_type: string | null;
  threshold_hours: number | null;
  step_hours: number | null;
  max_times: number | null;
  notice_days: number | null;
  claim_limit_years: number | null;
  required_docs: string[] | null;
  exclusions_highlight: string[] | null;
  evidence: string | null;
}

export interface DbCoverageItemRef {
  item: string;
  item_code: string;
  category_code: string | null;
  sort_order: number | null;
}

export interface PolicyWithCoverages extends DbCurrentPolicy {
  company: DbCompany | null;
  coverages: DbCoverage[];
}

export interface PolicyCatalogData {
  policies: PolicyWithCoverages[];
  coverageItemRefs: DbCoverageItemRef[];
  companies: DbCompany[];
}

export interface FlightScheduleOption {
  airlineCode: string;
  airlineName: string;
  flightNo: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string;
  arrivalTime: string;
  isNextDay: boolean;
  scheduledDeparture: string;
  scheduledArrival: string;
}


