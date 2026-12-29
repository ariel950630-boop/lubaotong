import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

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

app.post('/api/chat', async (req, res) => {
  try {
    const { message, history = [], policyContext } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      policyContext?: string;
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: '請輸入您想詢問的保單問題。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 面板確認您的 API 金鑰設定。',
      });
      return;
    }

    const historyText = history
      .slice(-6)
      .map((item) => `${item.role === 'user' ? '旅客' : '保單助理'}：${item.text}`)
      .join('\n');

    const prompt = [
      historyText ? `先前對話紀錄：\n${historyText}\n` : '',
      `目前查詢保單：${policyContext || '國泰產險 享樂遊海外旅遊險 甲方案（東京 5 天，保單號 CT-2026-JP-884920）'}`,
      `旅客提問：${message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      store: false,
      system_instruction: `你是「旅保通 TravelCare」的專業旅遊保險 AI 保單助理，使用繁體中文（台灣用語）回答。
旅客目前的保單為「國泰產險 享樂遊海外旅遊險 甲方案」，主要保障包含：
1. 班機延誤：達 4 小時以上採定額給付 1,000 元，需檢附登機證與航空公司延誤證明，不限餐飲收據金額。
2. 行李損失：實支實付最高 6,000 元，離開機場前須先至航空公司櫃台開立行李事故報告（PIR）並拍照存證。
3. 海外突發疾病醫療：實支實付最高 50 萬元，日本就醫需保留診斷證明書、醫療收據正本、明細表，回國後可向健保署申請核退及保險理賠。
4. 申請理賠期限：一般保險事故發生後應於 5 日內通知，理賠申請權利自得為請求之日起 2 年內有效，建議回國後 30 天內備齊正本文件提出申請。
5. 信用卡附贈旅平險：定額給付之不便險通常依各家條款可各自申請（需視保單是否為實支實付或定額），實支實付醫療與行李損失則須留意正本收據與損害填補原則（可用副本或差額理賠視條款而定）。

請給予簡潔、直接、實用的繁體中文解答（約 60～130 字），並在 citation 欄位提供明確的條款出處（例如「國泰產險 旅行不便保險 第 12 條」或「國泰產險 海外突發疾病醫療健康保險 第 8 條」），在 disclaimer 欄位填寫「實際理賠以保險公司審核為準」。`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: {
              type: 'string',
              description: '清晰實用的繁體中文保單條款回答',
            },
            citation: {
              type: 'string',
              description: '對應條款出處名稱，不含「條款出處：」前綴',
            },
            disclaimer: {
              type: 'string',
              description: '簡短免責提醒，預設為 實際理賠以保險公司審核為準',
            },
          },
          required: ['answer', 'citation', 'disclaimer'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'AI 助理暫時無法產生回應，請稍後再試。' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      answer: string;
      citation: string;
      disclaimer: string;
    };

    res.json({
      answer: parsed.answer,
      citation: parsed.citation || '國泰產險 享樂遊海外旅遊險條款',
      disclaimer: parsed.disclaimer || '實際理賠以保險公司審核為準',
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
