import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface MatchedClause {
  tii_product_id: string;
  policy_name: string;
  clause_no: string;
  chapter: string | null;
  title: string | null;
  content: string;
  similarity: number;
}

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return null;
  }
  return createClient(url, key);
}

const rateLimitBuckets = new Map<string, number[]>();

function enforceRateLimit(
  res: express.Response,
  bucketKey: string,
  limit: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const prev = rateLimitBuckets.get(bucketKey) ?? [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= limit) {
    rateLimitBuckets.set(bucketKey, active);
    res.status(429).json({ error: '使用太頻繁，請稍後再試' });
    return false;
  }
  active.push(now);
  rateLimitBuckets.set(bucketKey, active);
  return true;
}

async function authenticateRequest(
  req: express.Request,
  res: express.Response
): Promise<{ userId: string; authHeader: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: '請先登入後再使用此功能。' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: '請先登入後再使用此功能。' });
    return null;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    res.status(503).json({
      error: '尚未設定 Supabase 環境變數，無法驗證登入狀態。',
    });
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) {
    res.status(401).json({ error: '登入狀態已失效，請重新登入。' });
    return null;
  }

  return { userId: user.id, authHeader };
}

function isDomesticDestination(destination: string): boolean {
  const d = destination.trim();
  if (!d) return false;
  const domesticKeywords = [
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
  const lower = d.toLowerCase();
  return domesticKeywords.some((kw) => lower.includes(kw));
}

async function embedQuestion(question: string, apiKey: string): Promise<number[]> {
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        content: { parts: [{ text: question }] },
        taskType: 'RETRIEVAL_QUERY',
        outputDimensionality: 768,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`向量轉換失敗（HTTP ${res.status}）：${errText}`);
  }

  const data = (await res.json()) as {
    embedding?: { values?: number[] };
  };
  const values = data.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('向量轉換失敗：未取得有效的 embedding 數值。');
  }
  return values;
}

let chatRequestSeq = 0;

app.post('/api/chat', async (req, res) => {
  const reqLabel = `#${++chatRequestSeq}`;
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;

    if (!enforceRateLimit(res, `chat_min:${auth.userId}`, 5, 60 * 1000)) return;
    if (!enforceRateLimit(res, `chat_day:${auth.userId}`, 50, 24 * 60 * 60 * 1000)) return;

    const { message, history = [], product_ids } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      product_ids?: unknown;
    };

    const question = message?.trim();
    if (!question) {
      res.status(400).json({ error: '請輸入您想詢問的保單問題。' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const ai = getGeminiClient();
    if (!ai || !apiKey) {
      res.status(503).json({
        error: '尚未設定 GEMINI_API_KEY，請於 .env 確認您的 API 金鑰設定。',
      });
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({
        error: '尚未設定 VITE_SUPABASE_URL 或 VITE_SUPABASE_PUBLISHABLE_KEY，無法查詢條款資料庫。',
      });
      return;
    }

    const sanitizedProductIds = Array.isArray(product_ids)
      ? product_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    // 1. 問題轉成 768 維向量（RETRIEVAL_QUERY）
    const embedTimer = `/api/chat ${reqLabel} 問題轉向量`;
    console.time(embedTimer);
    let queryEmbedding: number[];
    try {
      queryEmbedding = await embedQuestion(question, apiKey);
    } finally {
      console.timeEnd(embedTimer);
    }

    // 2. 用 Supabase match_clauses 找出最相關的 4 段條款
    const matchTimer = `/api/chat ${reqLabel} match_clauses`;
    console.time(matchTimer);
    let clausesData: unknown;
    let rpcError: { message: string } | null = null;
    try {
      const result = await supabase.rpc('match_clauses', {
        query_embedding: queryEmbedding,
        match_count: 4,
        product_ids: sanitizedProductIds.length > 0 ? sanitizedProductIds : null,
        min_similarity: 0.5,
      });
      clausesData = result.data;
      rpcError = result.error;
    } finally {
      console.timeEnd(matchTimer);
    }

    if (rpcError) {
      console.error('Supabase match_clauses error:', rpcError);
      res.status(502).json({ error: `查詢條款資料庫失敗：${rpcError.message}` });
      return;
    }

    const clauses = (clausesData ?? []) as MatchedClause[];

    // 找不到條款時直接回覆，不呼叫 Gemini
    if (clauses.length === 0) {
      res.json({
        summary: '找不到相關條款',
        points: [],
        disclaimer: '實際理賠以保險公司審核為準',
      });
      return;
    }

    // 3. 把查到的條款（每段最多前 800 字）放進提示詞
    const context = clauses
      .map(
        (c) =>
          `【${c.policy_name} 第${c.clause_no}條 ${c.title ?? ''}】\n${(c.content ?? '').slice(0, 800)}`
      )
      .join('\n\n');

    const historyText = history
      .slice(-6)
      .map((item) => `${item.role === 'user' ? '旅客' : '保單助理'}：${item.text}`)
      .join('\n');

    const prompt = [
      historyText ? `先前對話紀錄：\n${historyText}` : '',
      `條款：\n${context}`,
      `使用者問題：${question}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const geminiTimer = `/api/chat ${reqLabel} Gemini 生成`;
    console.time(geminiTimer);
    let rawText: string | undefined;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.6-flash',
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: 'minimal',
        },
        system_instruction: `你是旅遊保險理賠助手，使用繁體中文（台灣用語）回答。
只能根據提示詞提供的「條款」回答，先給一句結論（summary），再分點說明（points，總共不超過 5 點），每點（text）都要精簡清楚，並在該點的 citation 欄位附上實際用到的「保單名稱 第幾條」（不含「條款出處：」前綴）。
條款裡沒有寫到的，請直接說「條款沒有寫到，建議向保險公司確認」，不要猜測或自行補充金額、天數、條款內容。
在 disclaimer 欄位填寫「實際理賠以保險公司審核為準」。`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: '一句話的結論',
              },
              points: {
                type: 'array',
                description: '分點說明，總共不超過 5 點',
                items: {
                  type: 'object',
                  properties: {
                    text: {
                      type: 'string',
                      description: '該重點的說明文字',
                    },
                    citation: {
                      type: 'string',
                      description: '該重點對應的「保單名稱 第幾條」，不含「條款出處：」前綴',
                    },
                  },
                  required: ['text', 'citation'],
                },
              },
              disclaimer: {
                type: 'string',
                description: '簡短免責提醒，預設為 實際理賠以保險公司審核為準',
              },
            },
            required: ['summary', 'points', 'disclaimer'],
          },
        },
      });
      rawText = interaction.output_text?.trim();
    } finally {
      console.timeEnd(geminiTimer);
    }

    if (!rawText) {
      res.status(502).json({ error: 'AI 助理暫時無法產生回應，請稍後再試。' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      summary?: string;
      points?: Array<{ text?: string; citation?: string }>;
      disclaimer?: string;
    };

    const points = Array.isArray(parsed.points)
      ? parsed.points
          .slice(0, 5)
          .filter((p) => p && typeof p.text === 'string' && p.text.trim().length > 0)
          .map((p) => ({
            text: p.text!.trim(),
            citation: typeof p.citation === 'string' ? p.citation.trim() : '',
          }))
      : [];

    res.json({
      summary: parsed.summary?.trim() || '請參考以下條款重點：',
      points,
      disclaimer: parsed.disclaimer?.trim() || '實際理賠以保險公司審核為準',
    });
  } catch (err: unknown) {
    console.error('Gemini /api/chat error:', err);
    const errorMessage = err instanceof Error ? err.message : '無法連線至 AI 保單助理';
    if (errorMessage.includes('403') || errorMessage.includes('PERMISSION_DENIED') || errorMessage.includes('API_KEY_INVALID')) {
      res.status(403).json({ error: 'Gemini API 金鑰無效或權限不足，請檢查 Settings > Secrets 面板設定。' });
      return;
    }
    if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({ error: '目前 AI 查詢請求較多，請稍候片刻再試。' });
      return;
    }
    res.status(500).json({ error: `AI 保單助理發生錯誤：${errorMessage}` });
  }
});

app.post('/api/recommend', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;

    if (!enforceRateLimit(res, `recommend_min:${auth.userId}`, 3, 60 * 1000)) return;

    const {
      destination = '日本',
      days = 5,
      budget = 500,
      priority = '最在意班機延誤',
      hasCreditCardCoverage = true,
    } = req.body as {
      destination?: string;
      days?: number;
      budget?: number;
      priority?: string;
      hasCreditCardCoverage?: boolean;
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 面板確認您的 API 金鑰設定。',
      });
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      res.status(503).json({
        error: '尚未設定 Supabase 環境變數，無法讀取保單資料庫。',
      });
      return;
    }

    const { data: policyRows, error: policyErr } = await supabase
      .from('current_policies')
      .select('tii_product_id, company_name, name_raw, category')
      .limit(40);

    if (policyErr) {
      res.status(502).json({ error: `讀取保單資料庫失敗：${policyErr.message}` });
      return;
    }

    const domesticTrip = isDomesticDestination(destination);
    const eligiblePolicies = (policyRows ?? []).filter((p) => {
      if (!domesticTrip && String(p.name_raw || '').includes('國內')) {
        return false;
      }
      return true;
    });

    if (eligiblePolicies.length === 0) {
      res.status(404).json({ error: '目前找不到符合目的地條件的保單資料。' });
      return;
    }

    const candidatePolicies = eligiblePolicies.slice(0, 12);
    const candidateIds = candidatePolicies.map((p) => p.tii_product_id);

    const { data: coverageRows } = await supabase
      .from('coverages')
      .select('tii_product_id, item, threshold_hours, notice_days')
      .in('tii_product_id', candidateIds);

    const covMap = new Map<string, string[]>();
    for (const c of coverageRows ?? []) {
      const list = covMap.get(c.tii_product_id) ?? [];
      const thresholdText =
        c.threshold_hours !== null && c.threshold_hours !== undefined
          ? `(${c.threshold_hours}小時門檻)`
          : '';
      list.push(`${c.item}${thresholdText}`);
      covMap.set(c.tii_product_id, list);
    }

    const policyListText = candidatePolicies
      .map((p, idx) => {
        const items = (covMap.get(p.tii_product_id) ?? []).slice(0, 6).join('、') || '一般旅遊保障';
        return `${idx + 1}. id: "${p.tii_product_id}" — ${p.company_name} ${p.name_raw}（保障項目：${items}）`;
      })
      .join('\n');

    const prompt = `旅客條件：前往 ${destination} ${days} 天、預算 ${budget} 元、優先需求為「${priority}」、${
      hasCreditCardCoverage ? '信用卡已包含基礎不便險保障' : '無額外信用卡不便險保障'
    }。
請從以下台灣旅平險保單中挑選最適合的 3 張（只能從下列 id 中選擇，不能捏造 id）進行排序，並撰寫每張的簡短副標（subtitle，15字內）與推薦原因（insight，35~55字）：
${policyListText}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-3.6-flash',
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: 'minimal',
      },
      system_instruction:
        '你是「旅保通」的旅遊保險精選顧問，請根據旅客條件從提供的真實保單中挑選最適合的 3 張進行排序（最符合者排第一），並以繁體中文撰寫精準的個人化建議。不得捏造未列出的保單金額或條款。',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  subtitle: { type: 'string' },
                  insight: { type: 'string' },
                },
                required: ['id', 'subtitle', 'insight'],
              },
            },
          },
          required: ['recommendations'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: '無法取得 AI 推薦結果，請稍後再試。' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      recommendations: Array<{ id: string; subtitle: string; insight: string }>;
    };

    res.json(parsed);
  } catch (err: unknown) {
    console.error('Gemini /api/recommend error:', err);
    const errorMessage = err instanceof Error ? err.message : '推薦分析失敗';
    res.status(500).json({ error: `推薦分析發生錯誤：${errorMessage}` });
  }
});

function getUserSupabaseClient(authHeader: string | undefined): SupabaseClient | null {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !authHeader) {
    return null;
  }
  return createClient(url, key, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });
}

let tdxTokenCache: { token: string; expiresAtMs: number } | null = null;
let tdxTokenPromise: Promise<string> | null = null;

async function getTdxAccessToken(): Promise<string> {
  const clientId = process.env.TDX_CLIENT_ID?.trim();
  const clientSecret = process.env.TDX_CLIENT_SECRET?.trim();
  console.log(
    `[TDX Token] TDX_CLIENT_ID: ${clientId ? '有' : '沒有'}, TDX_CLIENT_SECRET: ${
      clientSecret ? '有' : '沒有'
    }`
  );
  if (!clientId || !clientSecret) {
    throw new Error('尚未設定 TDX_CLIENT_ID 或 TDX_CLIENT_SECRET，無法查詢即時航班。');
  }

  // Reuse cached token until 5 minutes before expiration
  if (tdxTokenCache && Date.now() < tdxTokenCache.expiresAtMs - 5 * 60 * 1000) {
    console.log('[TDX Token] 使用記憶體快取 token (HTTP 狀態碼: 200 cached)');
    return tdxTokenCache.token;
  }

  if (tdxTokenPromise) {
    return tdxTokenPromise;
  }

  tdxTokenPromise = (async () => {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    });

    const tokenRes = await fetch(
      'https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );

    console.log(`[TDX Token] 取得 token HTTP 狀態碼: ${tokenRes.status}`);

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`取得 TDX Token 失敗（HTTP ${tokenRes.status}）：${errText}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!tokenData.access_token) {
      throw new Error('TDX 回傳的 Token 格式無效。');
    }

    const expiresInSec = typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 86400;
    tdxTokenCache = {
      token: tokenData.access_token,
      expiresAtMs: Date.now() + expiresInSec * 1000,
    };
    return tdxTokenCache.token;
  })();

  try {
    return await tdxTokenPromise;
  } finally {
    tdxTokenPromise = null;
  }
}

interface TdxScheduleRaw {
  AirlineID?: string;
  AirlineName?: string | { Zh_tw?: string; En?: string };
  FlightNumber?: string;
  DepartureAirportID?: string;
  ArrivalAirportID?: string;
  DepartureTime?: string;
  ArrivalTime?: string;
  ScheduleStartDate?: string;
  ScheduleEndDate?: string;
  Monday?: boolean | number;
  Tuesday?: boolean | number;
  Wednesday?: boolean | number;
  Thursday?: boolean | number;
  Friday?: boolean | number;
  Saturday?: boolean | number;
  Sunday?: boolean | number;
}

const SCHEDULE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
let tdxScheduleCache: { data: TdxScheduleRaw[]; fetchedAtMs: number } | null = null;
let tdxSchedulePromise: Promise<TdxScheduleRaw[]> | null = null;

async function getTdxInternationalSchedules(): Promise<TdxScheduleRaw[]> {
  const now = Date.now();
  if (tdxScheduleCache && now - tdxScheduleCache.fetchedAtMs < SCHEDULE_CACHE_TTL_MS) {
    return tdxScheduleCache.data;
  }

  if (tdxSchedulePromise) {
    return tdxSchedulePromise;
  }

  tdxSchedulePromise = (async () => {
    const token = await getTdxAccessToken();
    const resp = await fetch(
      'https://tdx.transportdata.tw/api/basic/v2/Air/GeneralSchedule/International?$format=JSON',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      }
    );

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`查詢 TDX 國際定期班表失敗 (${resp.status})${errText ? `：${errText}` : ''}`);
    }

    const rows = (await resp.json()) as unknown;
    const list = Array.isArray(rows) ? (rows as TdxScheduleRaw[]) : [];
    tdxScheduleCache = {
      data: list,
      fetchedAtMs: Date.now(),
    };
    return list;
  })();

  try {
    return await tdxSchedulePromise;
  } finally {
    tdxSchedulePromise = null;
  }
}

const AIRPORT_TIMEZONES: Record<string, string> = {
  TPE: 'Asia/Taipei',
  TSA: 'Asia/Taipei',
  KHH: 'Asia/Taipei',
  RMQ: 'Asia/Taipei',
  NRT: 'Asia/Tokyo',
  HND: 'Asia/Tokyo',
  KIX: 'Asia/Tokyo',
  FUK: 'Asia/Tokyo',
  CTS: 'Asia/Tokyo',
  OKA: 'Asia/Tokyo',
  NGO: 'Asia/Tokyo',
  SDJ: 'Asia/Tokyo',
  ICN: 'Asia/Seoul',
  GMP: 'Asia/Seoul',
  PUS: 'Asia/Seoul',
  CJU: 'Asia/Seoul',
  HKG: 'Asia/Hong_Kong',
  MFM: 'Asia/Macau',
  BKK: 'Asia/Bangkok',
  DMK: 'Asia/Bangkok',
  CNX: 'Asia/Bangkok',
  HKT: 'Asia/Bangkok',
  SIN: 'Asia/Singapore',
  KUL: 'Asia/Kuala_Lumpur',
  PEN: 'Asia/Kuala_Lumpur',
  MNL: 'Asia/Manila',
  CEB: 'Asia/Manila',
  HAN: 'Asia/Ho_Chi_Minh',
  SGN: 'Asia/Ho_Chi_Minh',
  DAD: 'Asia/Ho_Chi_Minh',
  CGK: 'Asia/Jakarta',
  DPS: 'Asia/Makassar',
  PVG: 'Asia/Shanghai',
  SHA: 'Asia/Shanghai',
  PEK: 'Asia/Shanghai',
  PKX: 'Asia/Shanghai',
  CAN: 'Asia/Shanghai',
  SZX: 'Asia/Shanghai',
  LAX: 'America/Los_Angeles',
  SFO: 'America/Los_Angeles',
  SEA: 'America/Los_Angeles',
  YVR: 'America/Vancouver',
  JFK: 'America/New_York',
  EWR: 'America/New_York',
  YYZ: 'America/Toronto',
  LHR: 'Europe/London',
  CDG: 'Europe/Paris',
  FRA: 'Europe/Frankfurt',
  AMS: 'Europe/Amsterdam',
  VIE: 'Europe/Vienna',
  FCO: 'Europe/Rome',
  SYD: 'Australia/Sydney',
  MEL: 'Australia/Sydney',
  BNE: 'Australia/Brisbane',
  AKL: 'Pacific/Auckland',
};

function getAirportTimezone(iata: string): string {
  return AIRPORT_TIMEZONES[iata.toUpperCase()] || 'Asia/Taipei';
}

function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function getTimeZoneOffsetMinutes(utcDate: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(utcDate);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hour = get('hour') === 24 ? 0 : get('hour');
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return Math.round((asUtc - utcDate.getTime()) / 60000);
}

function localDateTimeToIso(dateStr: string, timeStr: string, timeZone: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0));
  const offsetMin = getTimeZoneOffsetMinutes(utcGuess, timeZone);
  return new Date(utcGuess.getTime() - offsetMin * 60000).toISOString();
}

function parseScheduleTime(raw: string | undefined): { time: string; dayOffset: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\+(\d+))?$/);
  if (!match) return null;
  const hh = match[1].padStart(2, '0');
  const mm = match[2];
  const dayOffset = match[3] ? Number(match[3]) : 0;
  return { time: `${hh}:${mm}`, dayOffset };
}

const WEEKDAY_FIELDS: Array<keyof TdxScheduleRaw> = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function extractAirlineName(raw: TdxScheduleRaw['AirlineName'], fallbackCode: string): string {
  if (!raw) return fallbackCode;
  if (typeof raw === 'string') return raw;
  return raw.Zh_tw || raw.En || fallbackCode;
}

app.get('/api/flights/search', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;

    if (!enforceRateLimit(res, `flights_search:${auth.userId}`, 10, 60 * 1000)) return;

    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const from = (typeof req.query.from === 'string' ? req.query.from.trim() : 'TPE').toUpperCase();
    const to = (typeof req.query.to === 'string' ? req.query.to.trim() : '').toUpperCase();
    const flightNoQuery = (
      typeof req.query.flightNo === 'string' ? req.query.flightNo.trim() : ''
    )
      .replace(/\s+/g, '')
      .toUpperCase();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: '請提供有效的出發日期（YYYY-MM-DD）。' });
      return;
    }

    if (!to && !flightNoQuery) {
      res.status(400).json({ error: '請至少輸入目的地機場代碼或航班號碼。' });
      return;
    }

    const schedules = await getTdxInternationalSchedules();
    const weekdayField = WEEKDAY_FIELDS[new Date(`${date}T00:00:00Z`).getUTCDay()];

    const results: Array<{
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
    }> = [];
    const seenKeys = new Set<string>();

    for (const row of schedules) {
      const depAirport = (row.DepartureAirportID || '').trim().toUpperCase();
      const arrAirport = (row.ArrivalAirportID || '').trim().toUpperCase();
      if (from && depAirport !== from) continue;
      if (to && arrAirport !== to) continue;

      const airlineCode = (row.AirlineID || '').trim().toUpperCase();
      const rawFlightNum = (row.FlightNumber || '').trim().toUpperCase();
      if (!airlineCode || !rawFlightNum) continue;
      const fullFlightNo = rawFlightNum.startsWith(airlineCode)
        ? rawFlightNum
        : `${airlineCode}${rawFlightNum}`;

      if (flightNoQuery && fullFlightNo !== flightNoQuery) continue;

      const runsOnDay = row[weekdayField];
      if (runsOnDay !== true && runsOnDay !== 1) continue;

      const startDate = row.ScheduleStartDate?.slice(0, 10);
      const endDate = row.ScheduleEndDate?.slice(0, 10);
      if (startDate && date < startDate) continue;
      if (endDate && date > endDate) continue;

      const depParsed = parseScheduleTime(row.DepartureTime);
      const arrParsed = parseScheduleTime(row.ArrivalTime);
      if (!depParsed || !arrParsed) continue;

      const dedupKey = `${fullFlightNo}-${depAirport}-${arrAirport}-${depParsed.time}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const isNextDay = arrParsed.dayOffset > 0;
      const arrivalDateStr =
        arrParsed.dayOffset > 0 ? addDaysToDateString(date, arrParsed.dayOffset) : date;

      results.push({
        airlineCode,
        airlineName: extractAirlineName(row.AirlineName, airlineCode),
        flightNo: fullFlightNo,
        departureAirport: depAirport,
        arrivalAirport: arrAirport,
        departureTime: depParsed.time,
        arrivalTime: arrParsed.time,
        isNextDay,
        scheduledDeparture: localDateTimeToIso(date, depParsed.time, getAirportTimezone(depAirport)),
        scheduledArrival: localDateTimeToIso(
          arrivalDateStr,
          arrParsed.time,
          getAirportTimezone(arrAirport)
        ),
      });
    }

    results.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
    res.json({ schedules: results.slice(0, 50) });
  } catch (err: unknown) {
    console.error('TDX /api/flights/search error:', err);
    const msg = err instanceof Error ? err.message : '無法搜尋定期航班班表';
    res.status(500).json({ error: msg });
  }
});

interface TdxFidsFlightRow {
  FlightDate?: string;
  FIDSDate?: string;
  AirlineID?: string;
  FlightNumber?: string;
  DepartureAirportID?: string;
  ArrivalAirportID?: string;
  ScheduleDepartureTime?: string;
  EstimatedDepartureTime?: string;
  ActualDepartureTime?: string;
  ScheduleArrivalTime?: string;
  EstimatedArrivalTime?: string;
  ActualArrivalTime?: string;
  DepartureRemark?: string;
  ArrivalRemark?: string;
}

const TAIWAN_AIRPORTS = new Set([
  'TPE',
  'TSA',
  'KHH',
  'RMQ',
  'CYI',
  'TNN',
  'TTT',
  'HUN',
  'MZG',
  'KNH',
  'LZN',
  'MFK',
  'GNI',
  'KYD',
  'CMJ',
  'WOT',
]);

function normalizeFlightNumPart(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (/^\d+$/.test(cleaned)) {
    return String(Number(cleaned));
  }
  return cleaned;
}

function ensureTaipeiOffset(ts: string): string {
  const trimmed = ts.trim();
  if (!trimmed) return trimmed;
  if (/[Zz]|[+-]\d{2}:?\d{2}$/.test(trimmed)) return trimmed;
  return `${trimmed}+08:00`;
}

const FIDS_CACHE_TTL_MS = 2 * 60 * 1000;
const fidsAirportCache = new Map<
  string,
  { data: TdxFidsFlightRow[]; fetchedAtMs: number }
>();
const fidsAirportInflight = new Map<string, Promise<TdxFidsFlightRow[]>>();

async function getTdxAirportFids(
  direction: 'Departure' | 'Arrival',
  airportCode: string,
  tdxToken: string
): Promise<TdxFidsFlightRow[]> {
  const cacheKey = `${direction}:${airportCode}`;
  const cached = fidsAirportCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAtMs < FIDS_CACHE_TTL_MS) {
    console.log(`[TDX Refresh] 使用 2 分鐘快取: ${cacheKey} (${cached.data.length} 筆)`);
    return cached.data;
  }

  const inflight = fidsAirportInflight.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const tdxUrl = `https://tdx.transportdata.tw/api/basic/v2/Air/FIDS/Airport/${direction}/${airportCode}?$format=JSON`;
  const promise = (async () => {
    console.log(`[TDX Refresh] 實際呼叫 TDX 網址: ${tdxUrl}`);
    const tdxRes = await fetch(tdxUrl, {
      headers: {
        Authorization: `Bearer ${tdxToken}`,
        Accept: 'application/json',
      },
    });
    console.log(`[TDX Refresh] TDX FIDS HTTP 狀態碼: ${tdxRes.status}`);

    if (!tdxRes.ok) {
      const errText = await tdxRes.text();
      console.log(`[TDX Refresh] TDX 錯誤內容: ${errText}`);
      throw new Error(`查詢 TDX 航班失敗（HTTP ${tdxRes.status}）：${errText || '請稍後再試'}`);
    }

    const rows = (await tdxRes.json()) as TdxFidsFlightRow[];
    const list = Array.isArray(rows) ? rows : [];
    const firstRowKeys =
      list.length > 0 && list[0] && typeof list[0] === 'object' ? Object.keys(list[0]) : [];
    console.log(`[TDX Refresh] TDX 回傳筆數: ${list.length}`);
    console.log(`[TDX Refresh] 第一筆資料所有欄位名稱: ${JSON.stringify(firstRowKeys)}`);

    fidsAirportCache.set(cacheKey, { data: list, fetchedAtMs: Date.now() });
    return list;
  })();

  fidsAirportInflight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    fidsAirportInflight.delete(cacheKey);
  }
}

function getTaipeiDateStr(offsetDays = 0): string {
  const now = new Date();
  const taipeiStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' }); // YYYY-MM-DD
  const [y, m, d] = taipeiStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

function splitFlightCode(flightNo: string): { airlineId: string; flightNumber: string } | null {
  const normalized = flightNo.trim().toUpperCase().replace(/\s+/g, '');
  const match = normalized.match(/^([A-Z0-9]{2})(\d+[A-Z]?)$/);
  if (!match) return null;
  return { airlineId: match[1], flightNumber: match[2] };
}

app.post('/api/flights/:flightId/refresh', async (req, res) => {
  try {
    const auth = await authenticateRequest(req, res);
    if (!auth) return;

    if (!enforceRateLimit(res, `flights_refresh:${auth.userId}`, 10, 60 * 1000)) return;

    const userSupabase = getUserSupabaseClient(auth.authHeader);
    if (!userSupabase) {
      res.status(503).json({
        error: '尚未設定 Supabase 環境變數，無法存取航班資料。',
      });
      return;
    }

    const { flightId } = req.params;
    const { data: flightRow, error: fetchError } = await userSupabase
      .from('trip_flights')
      .select(
        'id, trip_id, flight_no, flight_date, leg, departure_airport, arrival_airport, scheduled_departure, actual_departure, scheduled_arrival, landed_at, status, source, updated_at'
      )
      .eq('id', flightId)
      .maybeSingle();

    if (fetchError) {
      res.status(500).json({ error: `讀取航班資料失敗：${fetchError.message}` });
      return;
    }
    if (!flightRow) {
      res.status(404).json({ error: '找不到這筆航班資料。' });
      return;
    }

    const yesterday = getTaipeiDateStr(-1);
    const tomorrow = getTaipeiDateStr(1);
    const flightDate = String(flightRow.flight_date || '').slice(0, 10);

    if (!flightDate || flightDate < yesterday || flightDate > tomorrow) {
      res.status(400).json({
        error: '起飛前一天才查得到即時狀態，目前尚無即時資料。',
      });
      return;
    }

    const parts = splitFlightCode(String(flightRow.flight_no || ''));
    console.log(
      `[TDX Refresh] flightId=${flightId}, DB flight_no="${flightRow.flight_no}", flight_date="${flightDate}", 拆解結果=${
        parts ? `AirlineID="${parts.airlineId}", FlightNumber="${parts.flightNumber}"` : 'null'
      }`
    );
    if (!parts) {
      res.status(400).json({
        error: `無法解析航班編號「${flightRow.flight_no}」，請確認格式（例如 BR108、CI100）。`,
      });
      return;
    }

    let tdxToken: string;
    try {
      tdxToken = await getTdxAccessToken();
    } catch (tokenErr) {
      const msg = tokenErr instanceof Error ? tokenErr.message : 'TDX 驗證失敗';
      res.status(503).json({ error: msg });
      return;
    }

    const depAirport = String(flightRow.departure_airport || '')
      .trim()
      .toUpperCase();
    const arrAirport = String(flightRow.arrival_airport || '')
      .trim()
      .toUpperCase();

    const endpointSpecs: Array<{ direction: 'Departure' | 'Arrival'; airport: string }> = [];
    if (depAirport && TAIWAN_AIRPORTS.has(depAirport)) {
      endpointSpecs.push({ direction: 'Departure', airport: depAirport });
    } else if (arrAirport && TAIWAN_AIRPORTS.has(arrAirport)) {
      endpointSpecs.push({ direction: 'Arrival', airport: arrAirport });
    } else {
      endpointSpecs.push(
        { direction: 'Departure', airport: 'TPE' },
        { direction: 'Arrival', airport: 'TPE' }
      );
    }

    const targetNum = normalizeFlightNumPart(parts.flightNumber);
    console.log(
      `[TDX Refresh] 比對條件: AirlineID="${parts.airlineId}", FlightNumber="${targetNum}", FlightDate="${flightDate}", dep="${depAirport}", arr="${arrAirport}"`
    );

    const allRows: TdxFidsFlightRow[] = [];
    for (const spec of endpointSpecs) {
      try {
        const rows = await getTdxAirportFids(spec.direction, spec.airport, tdxToken);
        allRows.push(...rows);
      } catch (fetchErr) {
        const msg = fetchErr instanceof Error ? fetchErr.message : '查詢 TDX 航班失敗';
        res.status(502).json({ error: msg });
        return;
      }
    }

    const flightCodeMatches = allRows.filter((r) => {
      const rAirline = (r.AirlineID || '').trim().toUpperCase();
      const rNum = normalizeFlightNumPart(r.FlightNumber || '');
      const fullCombined = `${rAirline}${rNum}`;
      return (
        (rAirline === parts.airlineId && rNum === targetNum) ||
        fullCombined === `${parts.airlineId}${targetNum}`
      );
    });

    const sameDateMatches = flightCodeMatches.filter((r) => {
      const fidsDate = (
        r.FlightDate ||
        r.FIDSDate ||
        r.ScheduleDepartureTime ||
        r.ScheduleArrivalTime ||
        ''
      ).slice(0, 10);
      return fidsDate === flightDate;
    });

    if (sameDateMatches.length === 0) {
      res.status(404).json({
        error: 'TDX 尚未提供這天的即時資料',
      });
      return;
    }

    const matched =
      sameDateMatches.find((r) => {
        const depOk =
          !depAirport || (r.DepartureAirportID || '').trim().toUpperCase() === depAirport;
        const arrOk =
          !arrAirport || (r.ArrivalAirportID || '').trim().toUpperCase() === arrAirport;
        return depOk && arrOk;
      }) ?? sameDateMatches[0];

    console.log(`[TDX Refresh] 找到相符航班:`, JSON.stringify(matched));

    const schedDep = matched.ScheduleDepartureTime || '';
    const estDep = matched.EstimatedDepartureTime || '';
    const actDep = matched.ActualDepartureTime || '';
    const schedArr = matched.ScheduleArrivalTime || '';
    const estArr = matched.EstimatedArrivalTime || '';
    const actArr = matched.ActualArrivalTime || '';
    const depRemark = (matched.DepartureRemark || '').trim();
    const arrRemark = (matched.ArrivalRemark || '').trim();
    const combinedRemark = `${depRemark} ${arrRemark}`;
    const upperRemark = combinedRemark.toUpperCase();

    const matchedDepAirport = (matched.DepartureAirportID || depAirport).trim().toUpperCase();
    const isOutboundFromTaiwan = Boolean(
      matchedDepAirport && TAIWAN_AIRPORTS.has(matchedDepAirport)
    );

    let delayMinutes = 0;
    let isEstimatedDelay = false;
    if (isOutboundFromTaiwan) {
      const effectiveDep = actDep || estDep;
      isEstimatedDelay = !actDep && Boolean(estDep);
      if (effectiveDep && schedDep) {
        const diffMs = new Date(effectiveDep).getTime() - new Date(schedDep).getTime();
        if (!Number.isNaN(diffMs) && diffMs > 0) {
          delayMinutes = diffMs / 60000;
        }
      }
    } else {
      const effectiveArr = actArr || estArr;
      isEstimatedDelay = !actArr && Boolean(estArr);
      if (effectiveArr && schedArr) {
        const diffMs = new Date(effectiveArr).getTime() - new Date(schedArr).getTime();
        if (!Number.isNaN(diffMs) && diffMs > 0) {
          delayMinutes = diffMs / 60000;
        }
      }
    }

    const roundedDelayMinutes = delayMinutes > 0 ? Math.round(delayMinutes) : 0;
    const delayHours =
      roundedDelayMinutes > 0 ? Math.round((roundedDelayMinutes / 60) * 10) / 10 : 0;

    let nextStatus: '正常' | '延誤' | '取消' | '已落地' = '正常';
    if (combinedRemark.includes('取消') || upperRemark.includes('CANCEL')) {
      nextStatus = '取消';
    } else if (combinedRemark.includes('已到') || upperRemark.includes('ARRIVED')) {
      nextStatus = '已落地';
    } else if (
      delayMinutes > 15 ||
      combinedRemark.includes('延誤') ||
      combinedRemark.includes('延遲') ||
      upperRemark.includes('DELAY')
    ) {
      nextStatus = '延誤';
    }

    const updates: Record<string, unknown> = {
      status: nextStatus,
      source: 'TDX',
      updated_at: new Date().toISOString(),
    };
    if (actDep) {
      updates.actual_departure = ensureTaipeiOffset(actDep);
    }
    if (actArr) {
      updates.landed_at = ensureTaipeiOffset(actArr);
    }

    const { data: updatedRow, error: updateError } = await userSupabase
      .from('trip_flights')
      .update(updates)
      .eq('id', flightId)
      .select(
        'id, trip_id, flight_no, flight_date, leg, departure_airport, arrival_airport, scheduled_departure, actual_departure, scheduled_arrival, landed_at, status, source, updated_at'
      )
      .single();

    if (updateError) {
      res.status(500).json({ error: `更新航班狀態失敗：${updateError.message}` });
      return;
    }

    res.json({
      flight: updatedRow,
      delayHours,
      delayMinutes: roundedDelayMinutes,
      isEstimatedDelay,
    });
  } catch (err: unknown) {
    console.error('TDX /api/flights/:flightId/refresh error:', err);
    const msg = err instanceof Error ? err.message : '無法查詢航班狀態';
    res.status(500).json({ error: msg });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'sw.js'));
    });
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TravelCare server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
