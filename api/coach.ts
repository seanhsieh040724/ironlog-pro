import {
  checkRateLimit,
  getClientIp,
  handleCoachChat,
} from "../server/aiHandlers";

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Please use POST.' });
  }

  const ip = getClientIp(req);
  const limitCheck = checkRateLimit(ip, 'coach', 12, 60);
  if (!limitCheck.allowed) {
    if (limitCheck.retryAfterSec) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
    }
    return res.status(429).json({ error: limitCheck.message });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    console.error("[Vercel /api/coach] Missing GEMINI_API_KEY environment variable");
    return res.status(503).json({
      error: "AI 教練服務暫時無法使用，請稍後再試。",
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }

    const { messages, metrics, goal, coachTone } = body || {};
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "未提供有效的對話內容" });
    }

    const text = await handleCoachChat(messages, metrics, goal, coachTone);
    return res.status(200).json({ text });
  } catch (error: any) {
    console.error("[Vercel /api/coach] Error:", error?.message || error);
    const isClientError =
      error?.message?.includes("未提供") || error?.message?.includes("不可為空");
    const isQuotaDepleted =
      error?.status === 429 ||
      error?.code === 'RESOURCE_EXHAUSTED' ||
      String(error?.message || '').includes('RESOURCE_EXHAUSTED');

    if (isClientError) {
      return res.status(400).json({ error: error.message });
    }
    if (isQuotaDepleted) {
      return res.status(429).json({
        error: "目前 AI 服務請求量較高，請稍候片刻再試。",
      });
    }
    return res.status(500).json({
      error: "IronLog 教練目前連線繁忙，請確認網路連線並稍候再試。",
    });
  }
}
