import {
  checkRateLimit,
  getClientIp,
  handleDietSuggestions,
} from "../../server/aiHandlers";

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
  const limitCheck = checkRateLimit(ip, 'diet_suggestions', 6, 20);
  if (!limitCheck.allowed) {
    if (limitCheck.retryAfterSec) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
    }
    return res.status(429).json({ error: limitCheck.message });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    console.error("[Vercel /api/diet/suggestions] Missing GEMINI_API_KEY environment variable");
    return res.status(503).json({
      error: "AI 飲食建議服務暫時無法使用，請稍後再試。",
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

    const { metrics, goal } = body || {};
    const text = await handleDietSuggestions(metrics, goal);
    return res.status(200).json({ text });
  } catch (error: any) {
    console.error("[Vercel /api/diet/suggestions] Error:", error?.message || error);
    return res.status(500).json({
      error: "AI 飲食建議暫時無法使用，請確認網路連線並稍後再試。",
    });
  }
}
