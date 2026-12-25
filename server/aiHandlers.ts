import { GoogleGenAI } from "@google/genai";

export const FLASH_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash'
];

// 伺服器端記憶體速率限制與每日合理使用額度保護（防濫用與異常帳單）
interface RateBucket {
  minuteWindowStart: number;
  minuteCount: number;
  dayKey: string;
  dayCount: number;
}

const rateBuckets = new Map<string, RateBucket>();
const MAX_TRACKED_KEYS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec?: number;
  message?: string;
}

export function getClientIp(req: any): string {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req?.socket?.remoteAddress || req?.ip || 'unknown';
}

export function checkRateLimit(
  clientKey: string,
  endpoint: 'coach' | 'food_analysis' | 'diet_suggestions',
  perMinuteLimit: number,
  perDayLimit: number
): RateLimitResult {
  const now = Date.now();
  const dayKey = new Date(now).toISOString().slice(0, 10);
  const mapKey = `${endpoint}:${clientKey}`;

  if (rateBuckets.size > MAX_TRACKED_KEYS) {
    for (const [key, value] of rateBuckets.entries()) {
      if (value.dayKey !== dayKey) {
        rateBuckets.delete(key);
      }
    }
  }

  let bucket = rateBuckets.get(mapKey);
  if (!bucket) {
    bucket = {
      minuteWindowStart: now,
      minuteCount: 0,
      dayKey,
      dayCount: 0,
    };
  }

  if (now - bucket.minuteWindowStart >= 60_000) {
    bucket.minuteWindowStart = now;
    bucket.minuteCount = 0;
  }

  if (bucket.dayKey !== dayKey) {
    bucket.dayKey = dayKey;
    bucket.dayCount = 0;
  }

  if (bucket.minuteCount >= perMinuteLimit) {
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - bucket.minuteWindowStart)) / 1000));
    return {
      allowed: false,
      retryAfterSec,
      message: `操作過於頻繁，請於 ${retryAfterSec} 秒後再試。`,
    };
  }

  if (bucket.dayCount >= perDayLimit) {
    return {
      allowed: false,
      retryAfterSec: 3600,
      message: '已達今日合理使用額度上限，明日將自動重置額度。',
    };
  }

  bucket.minuteCount += 1;
  bucket.dayCount += 1;
  rateBuckets.set(mapKey, bucket);
  return { allowed: true };
}

export interface SanitizedCoachMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export function sanitizeCoachMessages(rawMessages: unknown): SanitizedCoachMessage[] {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    throw new Error('未提供有效的對話內容');
  }

  const sanitized: SanitizedCoachMessage[] = [];
  const sliced = rawMessages.slice(-24);

  for (const item of sliced) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as any).role === 'model' ? 'model' : (item as any).role === 'user' ? 'user' : null;
    if (!role) continue;

    const parts = Array.isArray((item as any).parts) ? (item as any).parts : [];
    const text = parts
      .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n')
      .trim()
      .slice(0, 2000);

    if (!text) continue;

    if (sanitized.length === 0 && role === 'model') {
      continue;
    }

    const last = sanitized[sanitized.length - 1];
    if (last && last.role === role) {
      last.parts[0].text = `${last.parts[0].text}\n${text}`.slice(0, 2500);
    } else {
      sanitized.push({ role, parts: [{ text }] });
    }
  }

  if (sanitized.length === 0) {
    throw new Error('對話內容不可為空');
  }

  return sanitized;
}

const clampNumber = (val: unknown, fallback: number, min: number, max: number): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
};

export function sanitizeMetricsAndGoal(metrics: any, goal: any) {
  const safeMetrics = {
    gender: metrics?.gender === 'female' ? 'female' : 'male',
    age: clampNumber(metrics?.age, 26, 12, 100),
    height: clampNumber(metrics?.height, 175, 100, 240),
    weight: clampNumber(metrics?.weight, 70, 25, 300),
  };

  const goalType = goal?.type === 'bulk' || goal?.type === 'cut' ? goal.type : 'maintain';
  const safeGoal = {
    type: goalType,
    targetWeight: clampNumber(goal?.targetWeight, safeMetrics.weight, 25, 300),
    activityLevel: clampNumber(goal?.activityLevel, 1.55, 1.1, 2.2),
    proteinRatio: goal?.proteinRatio ? clampNumber(goal.proteinRatio, 30, 5, 80) : undefined,
    carbRatio: goal?.carbRatio ? clampNumber(goal.carbRatio, 45, 5, 80) : undefined,
    fatRatio: goal?.fatRatio ? clampNumber(goal.fatRatio, 25, 5, 80) : undefined,
  };

  return { safeMetrics, safeGoal };
}

export function validateFoodImagePayload(image: unknown): { mimeType: string; data: string } {
  if (typeof image !== 'string' || !image.trim()) {
    throw new Error('未提供圖片資料');
  }

  // 限制單次圖片 payload 大小（約 12MB base64 上限）
  if (image.length > 12 * 1024 * 1024) {
    throw new Error('圖片檔案過大，請重新拍攝或選擇較小圖片');
  }

  const allowedMimeTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ]);

  let mimeType = 'image/jpeg';
  let base64DataOnly = image.trim();

  if (base64DataOnly.startsWith('data:')) {
    const commaIndex = base64DataOnly.indexOf(',');
    if (commaIndex === -1) {
      throw new Error('圖片格式不正確');
    }
    const header = base64DataOnly.substring(0, commaIndex);
    base64DataOnly = base64DataOnly.substring(commaIndex + 1);
    const match = header.match(/^data:([^;]+);base64$/i);
    if (!match || !match[1] || !allowedMimeTypes.has(match[1].toLowerCase())) {
      throw new Error('不支援的圖片格式，請使用 JPG、PNG 或 WebP 圖片');
    }
    mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  }

  if (!base64DataOnly || base64DataOnly.length < 32) {
    throw new Error('圖片內容不完整');
  }

  return { mimeType, data: base64DataOnly };
}

export const getGeminiClient = (customKey?: string) => {
  const apiKey = customKey || process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'ironlog-pro',
      },
    },
  });
};

export function buildCoachSystemInstruction(
  metrics: any,
  goal: any,
  coachTone: string = 'taiwanese'
): string {
  const { safeMetrics, safeGoal } = sanitizeMetricsAndGoal(metrics, goal);
  const isHongKong = coachTone === 'hongkong' || coachTone === '港式教練';

  const toneInstruction = isHongKong
    ? `你是一位非常專業、講話具香港特色且熱血務實的香港健身教練（風格：適度穿插道地港式健身用語如「師兄/師姐」、「頂住呀」、「爆肌」、「唔好偷懶」、「食足蛋白質」、「好Firm」、「Chur到位」，鼓勵但不浮誇，字面以繁體中文標準字為主方便閱讀）。`
    : `你是一位親切務實、正能量且科學嚴謹的台灣健身教練（風格：語氣溫暖鼓勵、適度使用台灣健身用語如「水喔」、「很讚」、「核心收緊」、「動作放慢控制」、「練起來」、「蛋白質吃夠」，給予學員清楚可執行的建議）。`;

  const goalLabel = safeGoal.type === 'bulk' ? '增肌' : safeGoal.type === 'cut' ? '減脂' : '維持體態';

  return `
你是一位專業重量訓練教練與運動營養顧問，隸屬於「耶巴蒂」健身訓練 App，名叫「耶巴蒂 AI 教練」。
你正在與學員進行一對一線上諮詢。
${toneInstruction}

學員目前身體數據：
- 性別：${safeMetrics.gender === 'male' ? '男' : '女'}
- 年齡：${safeMetrics.age} 歲
- 身高：${safeMetrics.height} cm
- 目前體重：${safeMetrics.weight} kg
- 訓練目標：${goalLabel}
- 目標體重：${safeGoal.targetWeight} kg
- 日常活動量係數：${safeGoal.activityLevel}

回答原則：
1. 提供具體、安全、具科學根據的訓練與飲食建議，並自然結合學員身體數據與目標。
2. 若學員表明為「新手 / 初學者」或要求「新手安全模式」，務必優先安排機械式、啞鈴或自體重量等穩定動作，給予保守起始重量、組數（2～3 組）、RPE 6～7 與呼吸／關節保護提醒，避免直接安排高風險大重量單次測試。
3. 請使用繁體中文回答，字句精簡清晰。使用 Markdown 標題、條列與粗體標記重點；當粗體前後有全形或半形括號／標點時，請將標點放在粗體外側，或在粗體外加空格（例如「今日安排 **推系列** 訓練」），避免星號外露。
4. 【重要：課表一鍵整合格式】只要你的回覆中向學員建議了任何訓練動作清單、今日訓練或課表分化（例如推系列、拉系列、胸背日、新手課表、上肢器械等），務必在完整文字解說的最後，額外附上一段嚴格合法的 JSON 程式碼區塊（標籤必須為 \`\`\`yabati-routine），讓 App 自動顯示「套用到今日訓練」與「儲存至課表」按鈕。動作名稱請優先使用常見標準繁體中文動作名稱（如：坐姿器械胸推、槓鈴平板臥推、啞鈴上斜臥推、蝴蝶機夾胸、分動器械下拉、高位下拉、坐姿器械划船、器械肩推、啞鈴側平舉、水平器械腿推、槓鈴深蹲、坐姿腿後勾、繩索下壓、槓鈴彎舉、器械捲腹、棒式）。格式如下（切勿在內文提及 JSON）：
\`\`\`yabati-routine
{
  "name": "簡短課表名稱（例如：推系列・胸肩三頭）",
  "exercises": [
    {
      "name": "坐姿器械胸推",
      "muscleGroup": "chest | back | shoulders | quads | arms | core 其中之一",
      "defaultSets": 4,
      "defaultReps": 10,
      "defaultWeight": 20
    }
  ]
}
\`\`\`
exercises 數量請控制在 3 至 7 個動作之間；自體重量動作（如棒式、伏地挺身）defaultWeight 填 0。若回覆完全不含訓練課表或動作安排（例如純飲食或純概念問答），則不要輸出此區塊。
`.trim();
}

export async function handleCoachChat(
  messages: unknown,
  metrics: any,
  goal: any,
  coachTone: string = 'taiwanese'
) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("AI 服務尚未完成伺服器設定，請聯繫管理員。");
  }

  const cleanMessages = sanitizeCoachMessages(messages);
  const ai = getGeminiClient(apiKey);
  const systemInstruction = buildCoachSystemInstruction(metrics, goal, coachTone);

  let lastError: any = null;
  for (const model of FLASH_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: cleanMessages,
        config: {
          systemInstruction,
          maxOutputTokens: 2048,
        },
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`handleCoachChat model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error("AI 教練目前連線繁忙，請稍後再試。");
}

export const FOOD_ANALYSIS_PROMPT = `你是一位專為手機 App 使用者設計的專業 AI 運動營養師。請分析這張食物或營養標籤照片，並提供極度精簡、快速、手機友善的熱量與營養素估算。

【格式與技術限制（非常嚴格）】
1. 只輸出純文字與簡易 Markdown，絕對不得輸出任何 HTML（如 <div>、<span>、<h1>、<p>、<table> 等）、不得輸出 inline style、CSS、JavaScript、XML、程式碼區塊或 JSON。
2. 禁止長篇食物介紹、大段營養分析、表格、健身理論或重複說明。
3. 整體回覆長度嚴格控制在約 100～180 個中文字左右，快速清晰。

【必須嚴格遵守以下格式結構輸出】：
🍱 食物：[辨識出的主要食物名稱與約略份量]

🔥 熱量：約 [數值] kcal

🥩 蛋白質：[數值] g
🍚 碳水：[數值] g
🥑 脂肪：[數值] g

⭐ 健康度：[1-10]/10

💡 建議：
[1 到 2 句簡短具體的健康吃法或健身搭配建議。若照片辨識存在不確定性，可補充：「以上為照片估算，實際數值會依份量與調味有所差異。」]`;

export async function handleFoodAnalysis(image: unknown) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("AI 服務尚未完成伺服器設定，請聯繫管理員。");
  }

  const { mimeType, data } = validateFoodImagePayload(image);
  const ai = getGeminiClient(apiKey);

  const imagePart = {
    inlineData: {
      mimeType,
      data,
    },
  };

  let lastError: any = null;
  for (const model of FLASH_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [imagePart, FOOD_ANALYSIS_PROMPT],
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`handleFoodAnalysis model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error("食物影像分析失敗，請稍後再試。");
}

export async function handleFoodTextAnalysis(description: unknown) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("AI 服務尚未完成伺服器設定，請聯繫管理員。");
  }
  const text = typeof description === 'string' ? description.trim() : '';
  if (!text || text.length > 300) {
    throw new Error("請用 300 字以內描述這餐吃了什麼。");
  }

  const ai = getGeminiClient(apiKey);
  const prompt = `${FOOD_ANALYSIS_PROMPT}

請改為根據這段文字描述估算，不要假設沒寫到的大量份量：
${text}`;

  let lastError: any = null;
  for (const model of FLASH_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [prompt],
      });
      if (response.text) return response.text;
    } catch (err: any) {
      console.warn(`handleFoodTextAnalysis model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }
  throw lastError || new Error("食物文字分析失敗，請稍後再試。");
}

export async function handleDietSuggestions(metrics: any, goal: any) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("AI 服務尚未完成伺服器設定，請聯繫管理員。");
  }

  const { safeMetrics, safeGoal } = sanitizeMetricsAndGoal(metrics, goal);
  const ai = getGeminiClient(apiKey);
  const prompt = `
你是一位專業的運動營養師。請根據以下使用者的身體數據與目標，提供實務可執行的飲食建議與範例菜單。

使用者數據：
- 性別：${safeMetrics.gender === 'male' ? '男' : '女'}
- 年齡：${safeMetrics.age} 歲
- 身高：${safeMetrics.height} cm
- 目前體重：${safeMetrics.weight} kg
- 目標：${safeGoal.type === 'bulk' ? '增肌' : safeGoal.type === 'cut' ? '減脂' : '維持體態'}
- 目標體重：${safeGoal.targetWeight} kg
- 日常活動量係數：${safeGoal.activityLevel}

設定的營養比例：
- 蛋白質：${safeGoal.proteinRatio || '預設'}%
- 碳水化合物：${safeGoal.carbRatio || '預設'}%
- 脂肪：${safeGoal.fatRatio || '預設'}%

請提供：
1. 針對目前目標與 TDEE 設定的簡短評價。
2. 三大營養素分配的實務調整建議。
3. 容易取得的高蛋白與優質碳水食物來源（含超商或外食選擇）。
4. 訓練前後的進食時間建議。
5. 一日三餐加點心的範例菜單。

請用繁體中文回答，語氣專業且給予鼓勵，使用清晰 Markdown 排版；當粗體結尾為標點符號時，請將標點放在粗體外側（例如「**重點**：內容」）。
`.trim();

  let lastError: any = null;
  for (const model of FLASH_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      console.warn(`handleDietSuggestions model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error("AI 飲食建議暫時無法使用，請稍後再試。");
}
