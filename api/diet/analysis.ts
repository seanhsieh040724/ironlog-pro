import {
  checkRateLimit,
  getClientIp,
  handleFoodAnalysis,
  handleFoodTextAnalysis,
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
  const limitCheck = checkRateLimit(ip, 'food_analysis', 8, 30);
  if (!limitCheck.allowed) {
    if (limitCheck.retryAfterSec) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
    }
    return res.status(429).json({ error: limitCheck.message });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    console.error("[Vercel /api/diet/analysis] Missing GEMINI_API_KEY environment variable");
    return res.status(503).json({
      error: "AI 食物辨識服務暫時無法使用，請稍後再試。",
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

    const { image, description } = body || {};
    if (!image && !description) {
      return res.status(400).json({ error: "未提供圖片或文字" });
    }

    const text = image ? await handleFoodAnalysis(image) : await handleFoodTextAnalysis(description);
    return res.status(200).json({ text });
  } catch (error: any) {
    console.error("[Vercel /api/diet/analysis] Error:", error?.message || error);
    const isClientError =
      error?.message?.includes("圖片") || error?.message?.includes("格式");
    return res.status(isClientError ? 400 : 500).json({
      error: isClientError
        ? error.message
        : "食物影像分析失敗，請確認網路連線或重新上傳照片。",
    });
  }
}
