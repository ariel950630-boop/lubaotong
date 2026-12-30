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

    const prompt = `旅客條件：前往 ${destination} ${days} 天、預算 ${budget} 元、優先需求為「${priority}」、${
      hasCreditCardCoverage ? '信用卡已包含基礎行李延誤保障' : '無額外信用卡不便險保障'
    }。
請針對以下 3 張台灣旅平險方案排序並撰寫每張的「推薦原因（insight，35~55字）」：
1. id: "fubon-b" — 富邦產險 快樂旅平險 乙方案（5天保費 $485、班機延誤4小時定額賠2,000元、海外突發疾病醫療100萬元、行程更改實支實付8,000元）
2. id: "cathay-a" — 國泰產險 享樂遊 甲方案（5天保費 $420、班機延誤4小時定額賠1,000元、海外突發疾病醫療50萬元、行李損失最高賠6,000元）
3. id: "tokio-a" — 新安東京海上 安心出國趣 甲方案（5天保費 $360、班機延誤4小時定額賠1,000元、海外急難救助含醫療專機、含100萬個人責任險）`;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      store: false,
      system_instruction:
        '你是「旅保通」的旅遊保險精選顧問，請根據旅客條件對 3 張保單進行最適合的排序（最符合者排第一）並以繁體中文撰寫精準的個人化建議。',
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
