import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  checkRateLimit,
  getClientIp,
  handleCoachChat,
  handleDietSuggestions,
  handleFoodAnalysis,
  handleFoodTextAnalysis,
} from "./server/aiHandlers";

const app = express();
const PORT = 3000;

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// API routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Coach Chat API
app.post("/api/coach", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limitCheck = checkRateLimit(ip, "coach", 12, 60);
    if (!limitCheck.allowed) {
      if (limitCheck.retryAfterSec) {
        res.setHeader("Retry-After", String(limitCheck.retryAfterSec));
      }
      return res.status(429).json({ error: limitCheck.message });
    }

    const { messages, metrics, goal, coachTone } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "未提供有效的對話內容" });
    }

    const text = await handleCoachChat(messages, metrics, goal, coachTone);
    return res.json({ text });
  } catch (error: any) {
    console.error("Coach API route error:", error?.message || error);
    const status =
      error?.message?.includes("未提供") || error?.message?.includes("不可為空")
        ? 400
        : 500;
    return res.status(status).json({
      error:
        status === 400
          ? error.message
          : "AI 教練目前連線繁忙，請確認網路連線並稍候再試。",
    });
  }
});

// Food Image Analysis API
app.post("/api/diet/analysis", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limitCheck = checkRateLimit(ip, "food_analysis", 8, 30);
    if (!limitCheck.allowed) {
      if (limitCheck.retryAfterSec) {
        res.setHeader("Retry-After", String(limitCheck.retryAfterSec));
      }
      return res.status(429).json({ error: limitCheck.message });
    }

    const { image, description } = req.body || {};
    if (!image && !description) {
      return res.status(400).json({ error: "未提供圖片或文字" });
    }

    const text = image ? await handleFoodAnalysis(image) : await handleFoodTextAnalysis(description);
    return res.json({ text });
  } catch (error: any) {
    console.error("Diet analysis API route error:", error?.message || error);
    const isClientError =
      error?.message?.includes("圖片") || error?.message?.includes("格式");
    return res.status(isClientError ? 400 : 500).json({
      error: isClientError
        ? error.message
        : "食物影像分析失敗，請確認網路連線或重新上傳照片。",
    });
  }
});

// Dietary Suggestions API
app.post("/api/diet/suggestions", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limitCheck = checkRateLimit(ip, "diet_suggestions", 6, 20);
    if (!limitCheck.allowed) {
      if (limitCheck.retryAfterSec) {
        res.setHeader("Retry-After", String(limitCheck.retryAfterSec));
      }
      return res.status(429).json({ error: limitCheck.message });
    }

    const { metrics, goal } = req.body || {};
    const text = await handleDietSuggestions(metrics, goal);
    return res.json({ text });
  } catch (error: any) {
    console.error("Diet suggestions API route error:", error?.message || error);
    return res.status(500).json({
      error: "AI 飲食建議暫時無法使用，請確認網路連線並稍後再試。",
    });
  }
});

async function startServer() {
  const publicPath = path.join(process.cwd(), "public");
  app.use(express.static(publicPath));

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
