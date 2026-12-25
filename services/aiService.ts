import { BodyMetric, RoutineTemplate, UserGoal } from "../types";
import { normalizeMuscleGroupToCore } from "../utils/fitnessMath";

async function fetchJsonWithRetry(
  url: string,
  payload: unknown,
  retries: number = 1
): Promise<{ ok: boolean; status: number; data: any }> {
  let lastError: any = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      // 針對 502/503/504 暫時性錯誤進行一次重試；4xx（含 429 額度限制）不重試
      if (!res.ok && (res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
    }
  }
  throw lastError || new Error('網路連線異常');
}

export const generateDietarySuggestions = async (metrics: BodyMetric, goal: UserGoal): Promise<string> => {
  try {
    const { ok, data } = await fetchJsonWithRetry('/api/diet/suggestions', { metrics, goal });
    if (!ok) {
      return data?.error || "AI 飲食建議暫時無法使用，請確認網路連線並稍後再試。";
    }
    return data?.text || "AI 飲食建議暫時無法使用，請確認網路連線並稍後再試。";
  } catch (error) {
    console.warn("generateDietarySuggestions fetch error:", error);
    return "AI 飲食建議暫時無法使用，請確認網路連線並稍後再試。";
  }
};

/**
 * 修正 CommonMark 處理中文標點緊鄰 **粗體** 時失效導致星號外露的問題
 * 依 CommonMark flanking delimiter 規則：
 * - 若開啟 ** 前方為中文字/英數，且內部以標點開頭（如「建議**（新手）**」），於前側補空格
 * - 若結尾 ** 內部以標點結尾，且後方為中文字/英數（如「**重點：**內容」），於後側補空格
 * - 同時去除 ** 內部多餘首尾空白（如「** 蛋白質 **」→「**蛋白質**」）
 */
export const normalizeMarkdownBold = (rawText: string): string => {
  if (!rawText) return '';

  const UNICODE_PUNCT_OR_SYM = /[\p{P}\p{S}]/u;
  const NON_SPACE_NON_PUNCT = /[^\s\p{P}\p{S}]/u;

  // 跳過 fenced code blocks，避免改動程式碼區塊
  const segments = rawText.split(/(```[\s\S]*?```)/g);
  return segments
    .map((segment) => {
      if (segment.startsWith('```')) return segment;
      return segment
        .split('\n')
        .map((line) => {
          if (!line.includes('**')) return line;
          // 支援粗體內容包含單一星號（如 4組 * 10次）與各種中英文全形/半形標點
          return line.replace(
            /\*\*((?:\*(?!\*)|[^*\n])+?)\*\*/g,
            (match, inner: string, offset: number, fullLine: string) => {
              const trimmed = inner.trim();
              if (!trimmed) return '';

              const prevChar = offset > 0 ? fullLine[offset - 1] : '';
              const nextChar =
                offset + match.length < fullLine.length
                  ? fullLine[offset + match.length]
                  : '';
              const firstInner = Array.from(trimmed)[0] || '';
              const lastInner = Array.from(trimmed)[Array.from(trimmed).length - 1] || '';

              const needsLeadingSpace =
                Boolean(prevChar) &&
                NON_SPACE_NON_PUNCT.test(prevChar) &&
                UNICODE_PUNCT_OR_SYM.test(firstInner);

              const needsTrailingSpace =
                Boolean(nextChar) &&
                UNICODE_PUNCT_OR_SYM.test(lastInner) &&
                NON_SPACE_NON_PUNCT.test(nextChar);

              return `${needsLeadingSpace ? ' ' : ''}**${trimmed}**${needsTrailingSpace ? ' ' : ''}`;
            }
          );
        })
        .join('\n');
    })
    .join('');
};

/**
 * 解析 AI 教練回覆中的課表：
 * 1. 優先解析結構化區塊 (```yabati-routine 或相容舊版 ```ironlog-routine)
 * 2. 若 AI 回覆未附結構化區塊但包含明確訓練動作與組數（例如「推系列（Push Day）」文字清單），
 *    自動解析成可一鍵「套用到今日訓練」或「儲存至課表」的 RoutineTemplate 結構
 */
export interface ExtractedCoachRoutine {
  cleanText: string;
  routine: Omit<RoutineTemplate, 'id'> | null;
}

const EXERCISE_KEYWORD_HINT =
  /臥推|胸推|夾胸|飛鳥|撐體|伏地挺身|俯地挺身|下拉|划船|引體|硬舉|肩推|推舉|側平舉|前平舉|面拉|聳肩|深蹲|腿推|腿伸展|腿後勾|分腿蹲|弓箭步|臀推|提踵|腿外展|腿內收|彎舉|下壓|臂屈伸|捲腹|棒式|抬腿|健腹輪|俄式轉體|登山者|bench|press|squat|deadlift|row|pulldown|curl|plank|fly|raise|dip|pull/i;

const fallbackExtractRoutineFromPlainText = (
  text: string
): Omit<RoutineTemplate, 'id'> | null => {
  if (!text) return null;

  const lines = text.split('\n');
  let detectedTitle = '';
  const extractedExercises: RoutineTemplate['exercises'] = [];
  const seenNames = new Set<string>();

  for (const rawLine of lines) {
    const cleanLine = rawLine
      .replace(/\*\*/g, '')
      .replace(/^[\s#>*\-•·\d.、)）]+/, '')
      .trim();
    if (!cleanLine) continue;

    // 偵測課表標題（如「推系列（Push Day）」、「今日上肢訓練課表」）
    if (
      !detectedTitle &&
      cleanLine.length <= 36 &&
      /推系列|拉系列|腿日|上肢|下肢|全身|課表|訓練日|分化|Push|Pull|Legs|Upper|Lower/i.test(
        cleanLine
      ) &&
      !/\d+\s*組/.test(cleanLine)
    ) {
      detectedTitle = cleanLine.replace(/[：:。！!]+$/, '').trim();
    }

    // 偵測「動作名稱 + 組數 × 次數」行
    const setsRepsMatch =
      cleanLine.match(
        /(\d{1,2})\s*組\s*(?:[×xX*]|每組|各)?\s*(\d{1,2})(?:\s*[-~～至]\s*\d{1,2})?\s*(?:次|下|reps?)/i
      ) ||
      cleanLine.match(/(\d{1,2})\s*[×xX]\s*(\d{1,2})(?:\s*[-~～至]\s*\d{1,2})?\s*(?:次|下|reps?)?/i);

    if (!setsRepsMatch) continue;

    const sets = Math.min(10, Math.max(1, Number(setsRepsMatch[1]) || 3));
    const reps = Math.min(60, Math.max(1, Number(setsRepsMatch[2]) || 10));

    // 取組數描述之前作為動作名稱候選
    const beforeSpec = cleanLine.slice(0, setsRepsMatch.index || 0);
    const candidateName = beforeSpec
      .replace(/[（(][^）)]*[）)]/g, '')
      .replace(/[：:｜|—–\-•·]+$/g, '')
      .replace(/^(?:主項|輔助|熱身|動作\s*\d*|第\s*\d+\s*項)\s*[：:.\-–—]?\s*/i, '')
      .trim();

    if (
      !candidateName ||
      candidateName.length < 2 ||
      candidateName.length > 32 ||
      /熱身|暖身|伸展|收操|拉筋|組間休息|總計/.test(candidateName) ||
      !EXERCISE_KEYWORD_HINT.test(candidateName)
    ) {
      continue;
    }

    if (seenNames.has(candidateName)) continue;
    seenNames.add(candidateName);

    const weightMatch = cleanLine.match(/(\d+(?:\.\d+)?)\s*(?:kg|公斤)/i);
    const weight = weightMatch
      ? Math.min(400, Math.max(0, Math.round(Number(weightMatch[1]) * 2) / 2))
      : 0;

    extractedExercises.push({
      id: `coach-text-ex-${extractedExercises.length}-${candidateName}`,
      name: candidateName,
      muscleGroup: normalizeMuscleGroupToCore(undefined, candidateName),
      defaultSets: sets,
      defaultReps: reps,
      defaultWeight: weight,
    });

    if (extractedExercises.length >= 8) break;
  }

  if (extractedExercises.length < 2) {
    return null;
  }

  return {
    name: detectedTitle || 'AI 教練建議課表',
    exercises: extractedExercises,
  };
};

export const extractRoutineFromCoachText = (rawText: string): ExtractedCoachRoutine => {
  if (!rawText) {
    return { cleanText: '', routine: null };
  }

  const blockRegex = /```(?:yabati-routine|ironlog-routine)\s*([\s\S]*?)```/i;
  const match = rawText.match(blockRegex);

  if (!match || !match[1]) {
    return {
      cleanText: rawText,
      routine: fallbackExtractRoutineFromPlainText(rawText),
    };
  }

  const cleanText = rawText.replace(blockRegex, '').replace(/\n{3,}/g, '\n\n').trim();

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.exercises)) {
      return { cleanText, routine: fallbackExtractRoutineFromPlainText(cleanText) };
    }

    const name =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim().slice(0, 40)
        : 'AI 教練建議課表';

    const validExercises = parsed.exercises
      .slice(0, 10)
      .map((ex: any, index: number) => {
        const exName = typeof ex?.name === 'string' ? ex.name.trim().slice(0, 40) : '';
        if (!exName) return null;

        const defaultSets = Math.min(10, Math.max(1, Math.round(Number(ex?.defaultSets) || 3)));
        const defaultReps = Math.min(60, Math.max(1, Math.round(Number(ex?.defaultReps) || 10)));
        const rawWeight = Number(ex?.defaultWeight);
        const defaultWeight = Number.isFinite(rawWeight)
          ? Math.min(400, Math.max(0, Math.round(rawWeight * 2) / 2))
          : 0;

        return {
          id: `coach-ex-${index}-${exName}`,
          name: exName,
          muscleGroup: normalizeMuscleGroupToCore(ex?.muscleGroup, exName),
          defaultSets,
          defaultReps,
          defaultWeight,
        };
      })
      .filter(Boolean) as RoutineTemplate['exercises'];

    if (validExercises.length === 0) {
      return { cleanText, routine: fallbackExtractRoutineFromPlainText(cleanText) };
    }

    return {
      cleanText,
      routine: {
        name,
        exercises: validExercises,
      },
    };
  } catch {
    return { cleanText, routine: fallbackExtractRoutineFromPlainText(cleanText) };
  }
};

/**
 * 清理並轉換 AI 食物分析回傳內容：
 * 1. 徹底去除所有 HTML 標籤（如 <div>、<span>、<h1>、<table>、<style> 等）與 inline styles
 * 2. 將常見 HTML 結構（如 <h1>~<h6>、<strong>、<b>、<li>、<br>）優雅轉為手機友善的 Markdown / 純文字
 * 3. 避免任何 HTML/CSS 原始碼殘留或洩漏到前端畫面
 */
export const sanitizeFoodAnalysisText = (rawText: string): string => {
  if (!rawText) return '';

  let cleaned = rawText;

  // 1. 移除 <style> 與 <script> 區塊及其內容
  cleaned = cleaned.replace(/<style[\s\S]*?<\/style>/gi, '');
  cleaned = cleaned.replace(/<script[\s\S]*?<\/script>/gi, '');

  // 2. 移除 HTML 註解
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '');

  // 3. 將常見標題標籤轉換為 Markdown 加粗標題
  cleaned = cleaned.replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, '\n\n**$1**\n\n');

  // 4. 將 strong / b 轉換為 markdown 加粗
  cleaned = cleaned.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**');

  // 5. 將 em / i 轉換為純文字
  cleaned = cleaned.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '$1');

  // 6. 將 br 標籤轉為換行
  cleaned = cleaned.replace(/<br\s*\/?>/gi, '\n');

  // 7. 將 li 標籤轉換為項目符號
  cleaned = cleaned.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n• $1');

  // 8. 將 p 與 div 標籤轉換為換行分隔
  cleaned = cleaned.replace(/<\/(?:p|div|section|article)>/gi, '\n');
  cleaned = cleaned.replace(/<(?:p|div|section|article)[^>]*>/gi, '\n');

  // 9. 移除表格標籤並保留內容文字
  cleaned = cleaned.replace(/<\/?(?:table|tbody|thead|tfoot|tr)[^>]*>/gi, '\n');
  cleaned = cleaned.replace(/<th[^>]*>([\s\S]*?)<\/th>/gi, ' $1 ');
  cleaned = cleaned.replace(/<td[^>]*>([\s\S]*?)<\/td>/gi, ' $1 ');

  // 10. 徹底濾除所有剩餘的 HTML 標籤（包含帶有 style、class、id 等任意 tag）
  cleaned = cleaned.replace(/<[^>]+>/g, '');

  // 11. 還原常見 HTML Entity 編碼
  cleaned = cleaned
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  // 12. 整理多餘空白與連續換行（最多保留兩個連續換行）
  cleaned = cleaned
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
};

export interface ParsedFoodNutrition {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isValid: boolean;
}

/**
 * 從 AI 食物分析結果文字中解析數值（食物名稱、熱量 kcal、蛋白質、碳水、脂肪）
 * 支援提取數值範圍平均值（如 320 - 350 kcal -> 335 kcal）
 */
export const parseFoodAnalysisResult = (text: string): ParsedFoodNutrition => {
  if (!text) {
    return { name: '', calories: 0, protein: 0, carbs: 0, fat: 0, isValid: false };
  }

  const extractNumberOrRange = (str: string): number => {
    const rangeMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:[-~～至]|到)\s*(\d+(?:\.\d+)?)/);
    if (rangeMatch) {
      const n1 = parseFloat(rangeMatch[1]);
      const n2 = parseFloat(rangeMatch[2]);
      if (!isNaN(n1) && !isNaN(n2)) {
        return Math.round((n1 + n2) / 2);
      }
    }
    const singleMatch = str.match(/(\d+(?:\.\d+)?)/);
    if (singleMatch) {
      const n = parseFloat(singleMatch[1]);
      return isNaN(n) ? 0 : Math.round(n * 10) / 10;
    }
    return 0;
  };

  let name = '';
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;

  const lines = text.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!name && (line.includes('食物') || line.includes('🍱'))) {
      const match = line.match(/(?:🍱\s*)?(?:\*\*)?食物(?:\*\*)?[：:]\s*(.+)/);
      if (match && match[1]) {
        name = match[1].replace(/[*_#`]/g, '').trim();
      }
    }

    if (calories === 0 && (line.includes('熱量') || line.includes('🔥') || /kcal|大卡/i.test(line))) {
      const match = line.match(/(?:🔥\s*)?(?:\*\*)?熱量(?:\*\*)?[：:]\s*(.+)/);
      if (match && match[1]) {
        calories = Math.round(extractNumberOrRange(match[1]));
      } else {
        const calMatch = line.match(/(\d+(?:\.\d+)?(?:\s*[-~～至]\s*\d+(?:\.\d+)?)?)\s*(?:kcal|大卡)/i);
        if (calMatch && calMatch[1]) {
          calories = Math.round(extractNumberOrRange(calMatch[1]));
        }
      }
    }

    if (protein === 0 && (line.includes('蛋白質') || line.includes('🥩'))) {
      const match = line.match(/(?:🥩\s*)?(?:\*\*)?蛋白質(?:\*\*)?[：:]\s*(.+)/);
      if (match && match[1]) {
        protein = extractNumberOrRange(match[1]);
      }
    }

    if (carbs === 0 && (line.includes('碳水') || line.includes('🍚'))) {
      const match = line.match(/(?:🍚\s*)?(?:\*\*)?碳水(?:化合物)?(?:\*\*)?[：:]\s*(.+)/);
      if (match && match[1]) {
        carbs = extractNumberOrRange(match[1]);
      }
    }

    if (fat === 0 && (line.includes('脂肪') || line.includes('🥑'))) {
      const match = line.match(/(?:🥑\s*)?(?:\*\*)?脂肪(?:\*\*)?[：:]\s*(.+)/);
      if (match && match[1]) {
        fat = extractNumberOrRange(match[1]);
      }
    }
  }

  if (calories === 0) {
    const fullCalMatch = text.match(/(\d+(?:\.\d+)?(?:\s*[-~～至]\s*\d+(?:\.\d+)?)?)\s*(?:kcal|大卡)/i) ||
      text.match(/(?:熱量|卡路里)[^\d]*(\d+(?:\.\d+)?(?:\s*[-~～至]\s*\d+(?:\.\d+)?)?)/i);
    if (fullCalMatch && fullCalMatch[1]) {
      calories = Math.round(extractNumberOrRange(fullCalMatch[1]));
    }
  }

  if (!name) {
    name = 'AI 拍照分析食物';
  }

  const isValid = calories > 0 && !isNaN(calories);

  return {
    name,
    calories,
    protein,
    carbs,
    fat,
    isValid
  };
};

export const analyzeFoodText = async (description: string): Promise<string> => {
  try {
    const { ok, data } = await fetchJsonWithRetry('/api/diet/analysis', { description });
    if (!ok) {
      return data?.error || "食物文字分析失敗，請確認網路連線或稍後再試。";
    }
    const rawText = data?.text || "食物文字分析失敗，請確認網路連線或稍後再試。";
    return sanitizeFoodAnalysisText(rawText);
  } catch (error) {
    console.warn("analyzeFoodText fetch error:", error);
    return "食物文字分析失敗，請確認網路連線或稍後再試。";
  }
};

export const analyzeFoodImage = async (base64Image: string): Promise<string> => {
  try {
    const { ok, data } = await fetchJsonWithRetry('/api/diet/analysis', { image: base64Image });
    if (!ok) {
      return data?.error || "食物影像分析失敗，請確認網路連線或重新上傳照片。";
    }
    const rawText = data?.text || "食物影像分析失敗，請確認網路連線或重新上傳照片。";
    return sanitizeFoodAnalysisText(rawText);
  } catch (error) {
    console.warn("analyzeFoodImage fetch error:", error);
    return "食物影像分析失敗，請確認網路連線或重新上傳照片。";
  }
};

export const chatWithCoach = async (
  messages: { role: 'user' | 'model'; parts: { text: string }[] }[],
  metrics: BodyMetric,
  goal: UserGoal,
  coachTone: string = 'taiwanese'
): Promise<string> => {
  try {
    const { ok, data } = await fetchJsonWithRetry('/api/coach', {
      messages,
      metrics,
      goal,
      coachTone,
    });
    if (!ok) {
      return data?.error || "AI 教練目前連線繁忙，請確認網路連線並稍候再試。";
    }
    return data?.text || "AI 教練目前連線繁忙，請確認網路連線並稍候再試。";
  } catch (error) {
    console.warn("chatWithCoach fetch error:", error);
    return "AI 教練目前連線繁忙，請確認網路連線並稍候再試。";
  }
};
