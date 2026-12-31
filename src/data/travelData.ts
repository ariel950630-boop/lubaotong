import type {
  ChatMessage,
  ClaimEvent,
  ClaimReview,
  ClaimStatus,
  Companion,
  CoverageItem,
  CreditCard,
  DailyCheckin,
  EvidenceFile,
  Flight,
  PhraseCard,
  PolicyPlan,
  Recommendation,
  RecommendationCriteria,
  Trip,
  UserPolicy,
  UserSettings,
} from '../types';

export const INITIAL_TRIP: Trip = {
  id: 'trip-tokyo-2026',
  destination: '東京',
  startDate: '2026-01-10',
  endDate: '2026-01-14',
  timezone: 'Asia/Tokyo',
  inviteCode: 'TYO-2601-AK',
  currentAddress: '東京都渋谷区道玄坂 2-24-1',
  coordinates: '35.6595° N, 139.6983° E',
};

export const INITIAL_FLIGHTS: Flight[] = [
  {
    id: 'fl-ci100',
    tripId: 'trip-tokyo-2026',
    flightCode: 'CI100',
    flightDate: '2026-01-10',
    departureAirport: 'TPE 桃園 T2',
    arrivalAirport: 'NRT 成田 T2',
    scheduledDeparture: '2026-01-10T08:55:00+08:00',
    actualDeparture: '2026-01-10T08:58:00+08:00',
    scheduledArrival: '2026-01-10T13:15:00+09:00',
    actualArrival: '2026-01-10T13:18:00+09:00',
    status: '正常',
  },
  {
    id: 'fl-ci101',
    tripId: 'trip-tokyo-2026',
    flightCode: 'CI101',
    flightDate: '2026-01-14',
    departureAirport: 'NRT 成田 T2',
    arrivalAirport: 'TPE 桃園 T2',
    scheduledDeparture: '2026-01-14T14:35:00+09:00',
    scheduledArrival: '2026-01-14T17:45:00+08:00',
    status: '正常',
  },
];

export const INITIAL_USER_POLICIES: UserPolicy[] = [
  {
    id: 'up-cathay-2026',
    tripId: 'trip-tokyo-2026',
    planId: 'cathay-a',
    policyNumber: 'CT-2026-JP-884920',
    insurerCode: 'CATHAY',
    insurerName: '國泰產險',
    planName: '享樂遊甲方案',
    insurerDisplay: '國泰產險（享樂遊甲方案）',
    emergencyHotline: '+886-2-2162-6200',
    effectiveFrom: '2026-01-10',
    effectiveTo: '2026-01-14',
  },
];

export const INITIAL_CREDIT_CARDS: CreditCard[] = [
  {
    id: 'cc-cathay-cube',
    bankCode: 'CUB',
    bankName: '國泰世華',
    cardName: 'CUBE 御璽卡',
    lastFour: '4821',
    coveredCategories: ['travel_accident', 'inconvenience'],
    flightDelayRule: '班機延誤 4 小時以上實支實付最高 7,000 元',
    baggageDelayRule: '行李延誤 6 小時以上實支實付最高 7,000 元',
    activeForTrip: true,
  },
  {
    id: 'cc-fubon-j',
    bankCode: 'FUBON',
    bankName: '台北富邦',
    cardName: 'J 卡（日韓回饋）',
    lastFour: '9034',
    coveredCategories: ['travel_accident', 'inconvenience'],
    flightDelayRule: '班機延誤 4 小時以上實支實付最高 10,000 元（需全額刷團費/機票）',
    baggageDelayRule: '行李延誤 6 小時以上最高 10,000 元',
    activeForTrip: false,
  },
];

export const INITIAL_DAILY_CHECKINS: DailyCheckin[] = [
  {
    id: 'dc-2026-01-10',
    tripId: 'trip-tokyo-2026',
    date: '2026-01-10',
    checkedAt: '2026-01-10T20:12:00+09:00',
    status: 'safe',
    note: '已順利抵達澀谷飯店，行程一切平安。',
    location: '東京都渋谷区道玄坂 2-24-1',
  },
  {
    id: 'dc-2026-01-11',
    tripId: 'trip-tokyo-2026',
    date: '2026-01-11',
    checkedAt: '2026-01-11T19:45:00+09:00',
    status: 'safe',
    note: '淺草與晴空塔行程結束，晚間與旅伴會合。',
    location: '東京都台東区浅草',
  },
];

export const INITIAL_USER_SETTINGS: UserSettings = {
  reminderFrequency: 'daily',
  reminderTime: '20:00',
  medicalRecordConsent: true,
  consentUpdatedAt: '2026-01-09T21:30:00+08:00',
};

export const INITIAL_CLAIM_REVIEWS: ClaimReview[] = [
  {
    id: 'cr-1',
    policyPlanId: 'cathay-a',
    category: 'inconvenience',
    claimDays: 11,
    approved: true,
    comment: '線上補件 PIR 與登機證很流暢，約兩週內入帳。',
    submittedAt: '2025-12-08',
  },
  {
    id: 'cr-2',
    policyPlanId: 'cathay-a',
    category: 'inconvenience',
    claimDays: 13,
    approved: true,
    comment: '行李輪破損實支實付核退快速。',
    submittedAt: '2025-11-22',
  },
  {
    id: 'cr-3',
    policyPlanId: 'fubon-b',
    category: 'inconvenience',
    claimDays: 9,
    approved: true,
    comment: '班機延誤定額給付審核速度非常快。',
    submittedAt: '2025-12-15',
  },
  {
    id: 'cr-4',
    policyPlanId: 'tokio-a',
    category: 'liability',
    claimDays: 14,
    approved: true,
    comment: '個人責任險專員協助溝通清楚。',
    submittedAt: '2025-11-30',
  },
];

export const INITIAL_COMPANIONS: Companion[] = [
  {
    id: 'c1',
    name: '小安',
    role: '同行旅伴',
    phone: '+886 933-112-890',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCOgEg31OihBBLXyyhvgY5r2RAt_1GPTUin_a4Rr9eZp05CtKyl4uMoPhdfDa0Msyb1WlKc6qNNteOT6nB-K5ZwXPNYZf97IXHjdTBWCGDxaJ8-ZhAw3AijxzMzBJtYTtqw5VauBTsG4ud_Bfdm5RztF6bRjbJ-lTAO6WSBO5SgCSfTJjQFzRs27itjQz62jlz5MjO-dHbP-q98tzGh58P9IwwQgDgUAxi7pEBaKNuNm6VamVUkInVQKMkr4g',
    initials: '安',
  },
  {
    id: 'c2',
    name: '阿哲',
    role: '同行旅伴',
    phone: '+886 928-765-432',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCF5ID8eZyRsXu-UCgmw7X8FaaaSylvxJpvGB9NER9RPsYmVB3io8rs7tEU5qOqnWjMDgnPNAvb79raNeluAPIdHpAIpZ-dQRRQB4iedtt8HWxFMp2pWUaaoKfY7ZgCQ6Hv0csIus3pKoTjs4af92WXJymN392XVh3EYFnRlez4AWAh__N-0DNSbERXOTztWg5QtzorHQXDZntubpQVHNUhl8TNO2vdiqxvLmMLstdwdgEf5x1ZawiuZSWhxw',
    initials: '哲',
  },
  {
    id: 'c3',
    name: '琪琪',
    role: '同行旅伴',
    phone: '+886 955-808-321',
    avatarUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrA51Mtb8Zn565pH11VCiYUDr5SRQs_Gz9X7ndzKjIU0OWjt07djPZQ0A1cl3v2U443SoiYUr_c8m9V_I75KE1JXb18XyXkIylPzOO2TFa1Qb-GTdSSFHteuCzPYCRQ2D33gV2MM_-nn0HrnR0Rdzc8bqhKwpdAXxaqTJkd8AzZTQFPLhqC1KA3yphVCLgXMc7zHocS4Y47Xy6-gZt-Ba1rLmIb2R_uY4DwjXQ33wewmXl-Ly5edqMcoYpeHkFg',
    initials: '琪',
  },
];

export const EMERGENCY_CONTACTS = [
  {
    id: 'ec-mom',
    title: '林媽媽（台灣緊急聯絡人）',
    phone: '+886 912-345-678',
  },
  {
    id: 'ec-zhe',
    title: '阿哲（同行旅伴）',
    phone: '+886 928-765-432',
  },
];

export const COVERAGE_ITEMS: CoverageItem[] = [
  {
    id: 'cov-life',
    category: 'travel_accident',
    icon: 'shield',
    covered: true,
    limitLabel: '身故失能 500 萬',
    detail: '涵蓋海外旅遊期間意外身故與失能保障，24 小時全球有效。',
    policySource: '國泰產險 享樂遊 甲方案 · 主約',
    estimatedPayoutText: '適用：國泰產險 旅平險 甲方案，意外身故失能最高 500 萬元',
    requiredDocs: [
      {
        id: 'doc-ta-1',
        docType: 'diagnosis',
        title: '醫院診斷證明書或事故證明',
        description: '載明意外發生原因、時間與診療經過',
        required: true,
      },
      {
        id: 'doc-ta-2',
        docType: 'police_report',
        title: '當地警察局備案證明',
        description: '如屬交通事故或公共意外建議同時保留',
        required: false,
      },
      {
        id: 'doc-ta-3',
        docType: 'boarding_pass',
        title: '護照出入境章與登機證',
        description: '證明事故發生於保險有效期間內',
        required: true,
        hasCameraAction: true,
      },
    ],
  },
  {
    id: 'cov-med',
    category: 'medical',
    icon: 'medical_services',
    covered: true,
    limitLabel: '突發疾病 / 傷害 50 萬',
    detail: '包含日本門診、急診與住院醫療費用實支實付，含 24 小時海外急難救助。',
    policySource: '國泰產險 享樂遊 甲方案 · 海外突發疾病醫療',
    estimatedPayoutText: '適用：國泰產險 海外醫療 甲方案，實支實付最高 50 萬元',
    requiredDocs: [
      {
        id: 'doc-med-1',
        docType: 'diagnosis',
        title: '英文或日文診斷證明書（診断書）',
        description: '需載明病名、就診日期與醫師簽章',
        required: true,
        hasCameraAction: true,
      },
      {
        id: 'doc-med-2',
        docType: 'medical_receipt',
        title: '醫療費用收據正本與明細表',
        description: '保留診所／醫院領收書與診療報酬明細書',
        required: true,
        hasCameraAction: true,
      },
      {
        id: 'doc-med-3',
        docType: 'boarding_pass',
        title: '出入境證明與登機證',
        description: '供保險公司與健保核退雙重對照',
        required: true,
      },
    ],
  },
  {
    id: 'cov-inc',
    category: 'inconvenience',
    icon: 'flight_class',
    covered: true,
    limitLabel: '班機延誤 1,000 / 行李 6,000',
    detail: '班機延誤達 4 小時定額給付 1,000 元；行李損失實支實付最高 6,000 元。',
    policySource: '國泰產險 旅行不便保險 第 12 / 18 條',
    estimatedPayoutText: '適用：國泰產險 不便險 甲方案，可能理賠最高 6,000 元',
    requiredDocs: [
      {
        id: 'doc-inc-1',
        docType: 'damage_photo',
        title: '拍攝損壞處照片',
        description: '建議拍下近照與行李箱整體外觀',
        required: true,
        hasCameraAction: true,
      },
      {
        id: 'doc-inc-2',
        docType: 'pir_report',
        title: '到航空公司櫃台開立行李事故報告（PIR）',
        description: '未在機場開立 PIR 將影響後續理賠審核',
        required: true,
      },
      {
        id: 'doc-inc-3',
        docType: 'boarding_pass',
        title: '保留登機證與行李條',
        description: '可先拍照存進證據收納夾避免遺失',
        required: true,
      },
    ],
  },
  {
    id: 'cov-lia',
    category: 'liability',
    icon: 'person_check',
    covered: false,
    limitLabel: '目前未涵蓋',
    detail: '尚未加保第三人身體傷亡或財物損壞責任險（例如租借單車擦撞、商店誤損商品）。',
    policySource: '可至比價頁加購含個人責任險之方案補足缺口',
    estimatedPayoutText: '目前保單尚未包含個人責任險，建議於比價頁參考新安東京海上方案',
    requiredDocs: [
      {
        id: 'doc-lia-1',
        docType: 'police_report',
        title: '警方事故報案單',
        description: '記錄第三人傷亡或財物損害經過',
        required: true,
      },
      {
        id: 'doc-lia-2',
        docType: 'damage_photo',
        title: '現場損害照片與聯絡資訊',
        description: '請先拍照記錄現場，勿未經保險公司同意私下和解',
        required: true,
        hasCameraAction: true,
      },
    ],
  },
];

export const POLICY_PLANS: PolicyPlan[] = [
  {
    id: 'cathay-a',
    insurerCode: 'CATHAY',
    insurer: '國泰產險',
    planName: '享樂遊海外旅遊險 · 甲方案',
    shortTitle: '國泰產險 享樂遊 甲方案',
    price5Days: 420,
    bullets: [
      '班機延誤 4 小時 賠 1,000',
      '海外突發疾病醫療 50 萬',
      '行李損失實支實付最高 6,000',
    ],
    categoryBullets: {
      travel_accident: '意外身故失能 500 萬 + 意外傷害醫療 50 萬',
      medical: '海外突發疾病醫療 50 萬（含門診與急診）',
      inconvenience: '班機延誤 4 小時賠 1,000 · 行李損失最高 6,000',
      liability: '此方案未含個人責任險',
    },
    avgClaimDays: 12,
    claimCount: 23,
    categories: ['travel_accident', 'medical', 'inconvenience'],
    flightDelayAmount: 1000,
    medicalAmount: '50 萬',
    baggageAmount: '最高 6,000 元',
    liabilityAmount: '未包含',
    officialUrl: 'https://www.cathay-ins.com.tw/',
  },
  {
    id: 'fubon-b',
    insurerCode: 'FUBON',
    insurer: '富邦產險',
    planName: '快樂旅平險 · 乙方案',
    shortTitle: '富邦產險 快樂旅平險 乙方案',
    price5Days: 485,
    bullets: [
      '班機延誤 4 小時 賠 2,000',
      '海外突發疾病醫療 100 萬',
      '行程更改實支實付最高 8,000',
    ],
    categoryBullets: {
      travel_accident: '意外身故失能 500 萬 + 緊急救援費用 100 萬',
      medical: '海外突發疾病醫療 100 萬（日本住院/門診適用）',
      inconvenience: '班機延誤 4 小時定額賠 2,000 · 行程更改最高 8,000',
      liability: '此方案未含個人責任險',
    },
    avgClaimDays: 9,
    claimCount: 41,
    categories: ['travel_accident', 'medical', 'inconvenience'],
    flightDelayAmount: 2000,
    medicalAmount: '100 萬',
    baggageAmount: '行程更改 8,000 元',
    liabilityAmount: '未包含',
    officialUrl: 'https://www.fubon.com/insurance/',
  },
  {
    id: 'tokio-a',
    insurerCode: 'TOKIO',
    insurer: '新安東京海上',
    planName: '安心出國趣 · 甲方案',
    shortTitle: '新安東京海上 安心出國趣 甲方案',
    price5Days: 360,
    bullets: [
      '班機延誤 4 小時 賠 1,000',
      '海外急難救助含醫療專機',
      '個人責任險 100 萬',
    ],
    categoryBullets: {
      travel_accident: '意外身故失能 300 萬 + 海外急難救助含醫療專機',
      medical: '海外突發疾病醫療 30 萬 + 急難救助醫療轉送',
      inconvenience: '班機延誤 4 小時定額賠 1,000',
      liability: '第三人傷害及財損個人責任險 100 萬',
    },
    avgClaimDays: 14,
    claimCount: 18,
    categories: ['travel_accident', 'medical', 'inconvenience', 'liability'],
    flightDelayAmount: 1000,
    medicalAmount: '30 萬（含急難專機）',
    baggageAmount: '行李延誤 2,000 元',
    liabilityAmount: '100 萬',
    officialUrl: 'https://www.tmnewa.com.tw/',
  },
];

export const INITIAL_RECOMMENDATIONS: Recommendation[] = [
  {
    planId: 'fubon-b',
    rank: 1,
    subtitle: '班機延誤高保障首選',
    highlights: [
      { icon: 'schedule', text: '班機延誤 4 小時定額賠 2,000 元' },
      { icon: 'local_hospital', text: '海外突發疾病醫療 100 萬元' },
    ],
    insight:
      '你的信用卡已有行李延誤保障，這張不重複買，把預算集中拉高班機延誤理賠額度。',
    isTopPick: true,
  },
  {
    planId: 'cathay-a',
    rank: 2,
    subtitle: '高性價比基本款',
    highlights: [
      { icon: 'schedule', text: '班機延誤 4 小時定額賠 1,000 元' },
      { icon: 'luggage', text: '行李損失最高賠 6,000 元' },
    ],
    insight: '保費低於預算 80 元，且支援線上上傳 PIR 事故報告，理賠速度較穩定。',
  },
  {
    planId: 'tokio-a',
    rank: 3,
    subtitle: '輕量省錢首選',
    highlights: [
      { icon: 'schedule', text: '班機延誤 4 小時定額賠 1,000 元' },
      { icon: 'person_check', text: '含 100 萬個人責任險保障' },
    ],
    insight:
      '補足你目前缺少的個人責任險，適合在日本租借單車或逛街購物時防範意外賠償。',
  },
];

export const DEFAULT_RECOMMENDATION_CRITERIA: RecommendationCriteria = {
  destination: '日本',
  days: 5,
  budget: 500,
  priority: '最在意班機延誤',
  hasCreditCardCoverage: true,
};

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    role: 'user',
    text: '我的班機延誤了 4.5 小時，現在在機場買晚餐和咖啡可以理賠嗎？',
  },
  {
    id: 'm2',
    role: 'assistant',
    text: '可以！你的「國泰產險 享樂遊 甲方案」班機延誤採<strong>定額給付</strong>，只要延誤達 4 小時以上，憑登機證與延誤證明即可申請 1,000 元理賠，不限餐飲收據金額。',
    citation: '國泰產險 旅行不便保險 第 12 條',
    disclaimer: '實際理賠以保險公司審核為準',
  },
  {
    id: 'm3',
    role: 'user',
    text: '那如果行李輪子被摔壞了呢？',
  },
  {
    id: 'm4',
    role: 'assistant',
    text: '請務必在離開機場前先到航空公司櫃台開立<strong>行李事故報告（PIR）</strong>並拍照存證，這張保單行李損失實支實付最高可賠 6,000 元。',
    citation: '國泰產險 旅行不便保險 第 18 條',
    disclaimer: '實際理賠以保險公司審核為準',
  },
];

export const CHAT_SUGGESTIONS = [
  '日本看診要留哪些收據？',
  '信用卡延誤險可以重複賠嗎？',
  '回國後幾天內要申請理賠？',
];

export const INITIAL_CLAIM_EVENTS: ClaimEvent[] = [
  {
    id: 'ce-luggage',
    incidentId: 'inc-luggage-damage',
    tripId: 'trip-tokyo-2026',
    policyId: 'up-cathay-2026',
    category: 'inconvenience',
    title: '行李損壞理賠',
    subtitle: '國泰產險 享樂遊 甲方案',
    icon: 'luggage',
    status: '審核中',
    claimDeadline: '2026-02-02',
    estimatedAmount: '最高 6,000 元（實支實付）',
    submittedAt: '2026-01-10',
  },
  {
    id: 'ce-flight',
    incidentId: 'inc-flight-delay',
    tripId: 'trip-tokyo-2026',
    policyId: 'up-cathay-2026',
    category: 'inconvenience',
    title: '班機延誤定額補償',
    subtitle: 'CI100 延誤 4.5 小時',
    icon: 'schedule',
    status: '已核付',
    claimDeadline: '2028-01-10',
    estimatedAmount: '1,000 元定額給付',
    submittedAt: '2026-01-10',
  },
];

export const CLAIM_STATUS_STEPS: ClaimStatus[] = ['準備中', '已送件', '審核中', '已核付', '拒賠'];

export function getClaimStatusBadge(event: ClaimEvent): {
  label: string;
  variant: 'warning' | 'secondary' | 'neutral' | 'emergency';
} {
  if (event.status === '已核付') {
    return { label: '已完成核付', variant: 'secondary' };
  }
  if (event.status === '拒賠') {
    return { label: '拒賠', variant: 'emergency' };
  }
  if (event.status === '準備中') {
    return { label: `準備中 · 截止 ${formatShortDate(event.claimDeadline)}`, variant: 'neutral' };
  }
  if (event.status === '審核中' && event.claimDeadline === '2026-02-02') {
    return { label: '距離申請截止還有 23 天', variant: 'warning' };
  }
  return { label: `${event.status} · 截止 ${formatShortDate(event.claimDeadline)}`, variant: 'warning' };
}

export function getClaimProgressStep(status: ClaimStatus): 0 | 1 | 2 | 3 {
  switch (status) {
    case '準備中':
      return 0;
    case '已送件':
      return 1;
    case '審核中':
      return 2;
    case '已核付':
      return 3;
    case '拒賠':
      return 2;
  }
}

export const INITIAL_EVIDENCE_FILES: EvidenceFile[] = [
  {
    id: 'ev-1',
    title: '行李輪破損',
    takenAt: '2026-01-10T14:22:00+09:00',
    locationName: '成田機場 T2',
    lat: 35.7719,
    lng: 140.3881,
    uploadedBy: '小安',
    incidentId: 'inc-luggage-damage',
    docType: 'damage_photo',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCo3yiwINKKeL2YDggwycd_WjippQ_b9mX-fCfINIp89sc5whjvprXf31UTZQtkGnDoqHoFWq9ErQp_6Ryw219y_-JiyI9XvfUQCstxb_QoWA7HVvZHzH8ISeGb31j4p88-q3yAGLfNR2c1wBILbYxPiS87akSqnkciGXJ4MzEWz51H-xxjH_gpLD0qi9pG5dCCLOxBKl2qvqaz8ord4Q4iUeqTZ_Yh_CuDNjuqpzuwju4Ty0rsOdzJGVi_dYj4WPVa33g',
    alt: '行李箱輪子損壞照片',
    fallbackIcon: 'luggage',
  },
  {
    id: 'ev-2',
    title: 'PIR 事故報告',
    takenAt: '2026-01-10T14:48:00+09:00',
    locationName: '華航櫃台',
    lat: 35.7721,
    lng: 140.3884,
    uploadedBy: '小安',
    incidentId: 'inc-luggage-damage',
    docType: 'pir_report',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAb9LfBAWfNFqlxWS2pMyd_FX1-35oo8y9x1ZifiAan_TCoiPajWZUm4VJ4eNdr2bWFchomW-i43EwOqyWlOxHmSQhKxMqm67rswE3ZoPMAJMaBiJwG5rnwjHstsZnzSfusYuYjEFQK_D9jrqKiKM6uSULOwKTgNvekYj1IiydKiVyLhOz5VMnx2tPvb45VH9LryKZGGm2mI_yfexFSxjl15IQPU1oev5ZNS2ompxXCl8uCrtOkF6nqHvL_SQ',
    alt: '航空公司行李事故報告 PIR',
    fallbackIcon: 'description',
  },
  {
    id: 'ev-3',
    title: '登機證與行李條',
    takenAt: '2026-01-10T08:30:00+08:00',
    locationName: '桃園機場 T2',
    lat: 25.0777,
    lng: 121.2328,
    uploadedBy: '阿哲',
    incidentId: 'inc-flight-delay',
    docType: 'boarding_pass',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrDEUUqowh_7VagDIUvDapT7Q-3iosxKCj2WUFY9AbFNBBXmebvIAl-WqGb92M9dJkeF_QBaG2vaRg7ZkI3tNmWCG2Rm6_IKIn7sNIlB0rkZhTjvg-JRZCcxgbFgEUjkdkK9L0Ksj9VXYn1x9Vj9WK_LSqCcflL0-90WrTxhJft191drrDn_VXxBN_qkD543vsjxLDURDECh7V4eubXjV1FXH9LPqLr8mNvGf6vxUWhUMx9qEhyxLtJR9u2ABLWUdvC6',
    alt: '登機證與行李條',
    fallbackIcon: 'confirmation_number',
  },
];

export const INITIAL_CHECKED_DOC_IDS: Record<string, boolean> = {
  'doc-inc-1': true,
};

export const OFFLINE_HOSPITALS = [
  {
    name: '日本赤十字社醫療中心',
    area: '澀谷區廣尾 4-1-22（距目前位置約 2.1 km）',
    support: '支援英文 / 預約中文醫療翻譯',
    phone: '+81 3-3400-1311',
    hours: '24 小時急診開放',
  },
  {
    name: '聖路加國際醫院',
    area: '中央區明石町 9-1',
    support: '設有國際醫療門診 · 英文/中文對應櫃台',
    phone: '+81 3-3541-5151',
    hours: '週一至週五 08:30–17:00（急診 24H）',
  },
  {
    name: '東京醫科大學醫院',
    area: '新宿區西新宿 6-7-1',
    support: '可開立英文診斷證明書及明細收據',
    phone: '+81 3-3342-6111',
    hours: '24 小時急診開放',
  },
];

export const EMBASSY_INFO = {
  officeName: '台北駐日經濟文化代表處',
  address: '東京都港區白金台 5-20-2',
  phone: '+81 3-3280-7811',
  emergencyHotline: '+81 80-1009-7179',
  emergencyDesc: '旅外國人急難救助專線（24 小時專人接聽，僅限緊急情況使用）',
  hours: '領務受理：週一至週五 09:00–11:30、13:00–17:00',
};

export const PHRASE_CARDS: PhraseCard[] = [
  {
    id: 'p1',
    category: '就醫溝通',
    zh: '我有投保海外旅遊醫療保險，請幫我開立英文或日文「診斷證明書」與「費用明細收據」。',
    ja: '海外旅行保険に加入しています。診断書と領収書（明細付き）を発行していただけますか。',
    romaji: 'Kaigai ryokō hoken ni kanyū shite imasu. Shindansho to ryōshūsho o hakkō shite itadakemasu ka.',
    en: 'I have overseas travel medical insurance. Could you please issue a medical certificate and an itemized receipt?',
  },
  {
    id: 'p2',
    category: '就醫溝通',
    zh: '我現在發燒且胃痛，請問有會說中文或英文的醫師嗎？',
    ja: '今、熱と腹痛があります。中国語または英語が話せる先生はいらっしゃいますか。',
    romaji: 'Ima, netsu to fukutsū ga arimasu. Chūgokugo matawa eigo ga hanaseru sensei wa irasshaimasu ka.',
    en: 'I currently have a fever and stomach pain. Is there a doctor who speaks Mandarin or English?',
  },
  {
    id: 'p3',
    category: '機場與報案',
    zh: '我的托運行李箱損壞（遺失）了，請幫我開立行李事故報告（PIR）。',
    ja: '預けたスーツケースが破損（紛失）しました。手荷物事故報告書（PIR）を発行してください。',
    romaji: 'Azuketa sūtsukēsu ga hason (funshitsu) shimashita. Tenimotsu jiko hōkokusho o hakkō shite kudasai.',
    en: 'My checked luggage was damaged (lost). Please issue a Property Irregularity Report (PIR) for my insurance claim.',
  },
  {
    id: 'p4',
    category: '機場與報案',
    zh: '我的護照或隨身物品遺失了，需要向警察局申請「遺失證明書」供保險與補發使用。',
    ja: 'パスポート（所持品）を紛失しました。保険と再発行のために遺失届出証明書が必要です。',
    romaji: 'Pasupōto o funshitsu shimashita. Hoken to saihakkō no tame ni ishitsu todokede shōmeisho ga hitsuyō desu.',
    en: 'I lost my passport/belongings and need a police loss report certificate for insurance and replacement.',
  },
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'n1',
    title: 'CI100 航班動態更新',
    body: '桃園飛往東京成田準時起飛，抵達後別忘了至「行李檢查」確認行李狀況。',
    time: '10 分鐘前',
    unread: true,
  },
  {
    id: 'n2',
    title: '行李損壞理賠進度更新',
    body: '「行李損壞理賠」已進入國泰產險審核中階段，距離申請截止還有 23 天。',
    time: '2 小時前',
    unread: true,
  },
  {
    id: 'n3',
    title: '離線救援資料已同步',
    body: '東京澀谷區中文門診醫院與台北駐日代表處電話已可離線查閱。',
    time: '昨天',
    unread: false,
  },
];

// Display formatting helpers
export function formatTripDatesRange(trip: Trip): string {
  return `${formatShortDate(trip.startDate)}–${formatShortDate(trip.endDate)}`;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export function formatEvidenceTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatEvidenceMeta(file: EvidenceFile): string {
  return `${formatEvidenceTimestamp(file.takenAt)} · ${file.locationName}`;
}

export function formatPolicyClaimReport(plan: PolicyPlan, reviews: ClaimReview[]): string {
  const planReviews = reviews.filter((r) => r.policyPlanId === plan.id);
  if (planReviews.length === 0) {
    return `使用者回報：平均 ${plan.avgClaimDays} 天理賠完成（${plan.claimCount} 筆）`;
  }
  const totalDays = planReviews.reduce((sum, r) => sum + r.claimDays, 0);
  const avg = Math.round(totalDays / planReviews.length);
  return `使用者回報：平均 ${avg} 天理賠完成（${plan.claimCount} 筆）`;
}
