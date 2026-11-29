import { WorkoutSession, MuscleGroup } from '../types';

export const calculate1RM = (weight: number, reps: number): number => {
  if (reps === 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30));
};

export const getBMIAnalysis = (bmi: number) => {
  if (bmi < 18.5) return { label: '體重過輕', color: 'text-sky-400' };
  if (bmi < 24) return { label: '體態正常', color: 'text-neon-green' };
  if (bmi < 27) return { label: '過重', color: 'text-orange-400' };
  if (bmi < 30) return { label: '輕度肥胖', color: 'text-red-400' };
  return { label: '中重度肥胖', color: 'text-red-600' };
};

export interface ActivityLevelOption {
  val: 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
  title: string;
  desc: string;
}

export const ACTIVITY_LEVEL_OPTIONS: ActivityLevelOption[] = [
  {
    val: 1.2,
    title: '久坐生活',
    desc: '多數時間坐著辦公或讀書，每日步數約 3,000 步以下，幾乎沒有運動'
  },
  {
    val: 1.375,
    title: '輕度活動',
    desc: '日常通勤步行約 5,000–7,000 步，或每週運動 1–2 次'
  },
  {
    val: 1.55,
    title: '中度活躍',
    desc: '工作需偶爾走動（約 7,000–10,000 步），搭配每週重訓或運動 3–4 次'
  },
  {
    val: 1.725,
    title: '高度活躍',
    desc: '日常活動量大（久站、外勤或步數 >10,000 步），且每週規律高強度訓練 5–6 次'
  },
  {
    val: 1.9,
    title: '極高體力消耗',
    desc: '重勞力工作或每日兩練之競技運動員'
  }
];

export const calculateBMR = (
  weight: number,
  height: number,
  age: number,
  gender: 'male' | 'female'
): number => {
  const safeWeight = weight > 0 ? weight : 70;
  const safeHeight = height > 0 ? height : 175;
  const safeAge = age > 0 ? age : 26;
  return Math.round(
    gender === 'male'
      ? (10 * safeWeight) + (6.25 * safeHeight) - (5 * safeAge) + 5
      : (10 * safeWeight) + (6.25 * safeHeight) - (5 * safeAge) - 161
  );
};

export const calculateTDEE = (
  weight: number,
  height: number,
  age: number,
  gender: 'male' | 'female',
  activityLevel: number = 1.55
): number => {
  const bmr = calculateBMR(weight, height, age, gender);
  return Math.round(bmr * (activityLevel || 1.55));
};

export const calculateSuggestedCalories = (
  weight: number, 
  height: number, 
  age: number, 
  gender: 'male' | 'female',
  goal: 'bulk' | 'cut' | 'maintain',
  activityLevel: number = 1.55,
  targetWeight?: number,
  targetWeeks?: number
) => {
  const tdee = calculateTDEE(weight, height, age, gender, activityLevel);
  const minSafeCalories = gender === 'male' ? 1400 : 1200;

  // 若使用者有明確目標體重與目標週數，依科學 1kg ≈ 7700 kcal 計算安全每日調整量
  if (
    targetWeight &&
    targetWeight > 0 &&
    weight > 0 &&
    targetWeeks &&
    targetWeeks > 0 &&
    goal !== 'maintain'
  ) {
    const diffKg = targetWeight - weight;
    if ((goal === 'cut' && diffKg < 0) || (goal === 'bulk' && diffKg > 0)) {
      const rawDailyDelta = (diffKg * 7700) / (targetWeeks * 7);
      // 限制在健康區間：減脂每日赤字 200~750 kcal；增肌每日盈餘 150~500 kcal
      const clampedDelta =
        goal === 'cut'
          ? Math.max(-750, Math.min(-200, Math.round(rawDailyDelta)))
          : Math.min(500, Math.max(150, Math.round(rawDailyDelta)));
      return Math.max(minSafeCalories, Math.round(tdee + clampedDelta));
    }
  }

  // 未指定週數時，依目標類型與體重差距微調（避免目標體重完全無作用）
  if (goal === 'cut') {
    const diff = targetWeight && weight > targetWeight ? weight - targetWeight : 5;
    const deficit = diff <= 3 ? 350 : 500;
    return Math.max(minSafeCalories, Math.round(tdee - deficit));
  }
  if (goal === 'bulk') {
    const diff = targetWeight && targetWeight > weight ? targetWeight - weight : 4;
    const surplus = diff <= 3 ? 250 : 300;
    return Math.round(tdee + surplus);
  }
  return Math.round(tdee);
};

/**
 * 估算達到目標體重所需的週數（1 kg 脂肪/體重變化約對應 7700 kcal）
 */
export const estimateWeeksToTargetWeight = (
  currentWeight: number,
  targetWeight: number,
  tdee: number,
  dailyCalories: number
): number | null => {
  if (!currentWeight || !targetWeight || currentWeight === targetWeight) return null;
  const dailyDelta = dailyCalories - tdee;
  const weightDiff = targetWeight - currentWeight;
  // 方向不一致無法估算
  if ((weightDiff < 0 && dailyDelta >= -50) || (weightDiff > 0 && dailyDelta <= 50)) return null;
  const totalKcal = Math.abs(weightDiff) * 7700;
  const days = totalKcal / Math.abs(dailyDelta);
  return Math.max(1, Math.round(days / 7));
};

export const calculateMacros = (
  calories: number,
  weight: number,
  goal: string,
  customRatios?: { protein?: number; carbs?: number; fats?: number }
) => {
  if (calories <= 0) return { protein: 0, carbs: 0, fats: 0 };
  
  // 僅當三項自訂比例皆有效且總和 > 0 時才套用自訂比例
  const hasCustomRatios =
    customRatios &&
    typeof customRatios.protein === 'number' && customRatios.protein > 0 &&
    typeof customRatios.carbs === 'number' && customRatios.carbs > 0 &&
    typeof customRatios.fats === 'number' && customRatios.fats > 0;

  if (hasCustomRatios) {
    const totalRatio = customRatios!.protein! + customRatios!.carbs! + customRatios!.fats!;
    const pShare = customRatios!.protein! / totalRatio;
    const cShare = customRatios!.carbs! / totalRatio;
    const fShare = customRatios!.fats! / totalRatio;
    const pGrams = Math.round((calories * pShare) / 4);
    const cGrams = Math.round((calories * cShare) / 4);
    const fGrams = Math.round((calories * fShare) / 9);
    return { protein: pGrams, carbs: cGrams, fats: fGrams };
  }

  // 預設科學公式（參考 ISSN / ACSM 運動營養指引）：
  // - 蛋白質依體重與目標計算：減脂期 2.2 g/kg（保護肌肉量）、增肌與維持期 1.8 g/kg（落在 1.6–2.2 g/kg 實證區間）
  // - 脂肪佔總熱量：減脂期 22%、增肌與維持期 25%（不低於 0.6 g/kg 以維持荷爾蒙健康）
  // - 碳水化合物承接剩餘熱量（增肌期自然約 50%–55%，確保阻力訓練肝醣與恢復）
  const safeWeight = weight > 0 ? weight : 70;
  const proteinPerKg = goal === 'cut' ? 2.2 : 1.8;
  const pGrams = Math.round(safeWeight * proteinPerKg);
  const pCal = pGrams * 4;

  const fPercent = goal === 'cut' ? 0.22 : 0.25;
  const minFatGrams = Math.round(safeWeight * 0.6);
  const fGrams = Math.max(minFatGrams, Math.round((calories * fPercent) / 9));
  const fCal = fGrams * 9;

  const cCal = Math.max(0, calories - pCal - fCal);
  const cGrams = Math.round(cCal / 4);

  return {
    protein: pGrams,
    carbs: cGrams,
    fats: fGrams
  };
};

/**
 * 依據實際克數目標反算三大巨量營養素熱量佔比（蛋白 4、碳水 4、脂肪 9 kcal/g）
 * 四捨五入為整數，並自動將捨入誤差調整至佔比最大項目，確保總和恆為 100%
 */
export const calculateMacroPercentages = (
  proteinGrams: number,
  carbsGrams: number,
  fatsGrams: number
): { protein: number; carbs: number; fats: number } => {
  const pCal = Math.max(0, proteinGrams) * 4;
  const cCal = Math.max(0, carbsGrams) * 4;
  const fCal = Math.max(0, fatsGrams) * 9;
  const totalCal = pCal + cCal + fCal;

  if (totalCal <= 0) {
    return { protein: 0, carbs: 0, fats: 0 };
  }

  let pPct = Math.round((pCal / totalCal) * 100);
  let cPct = Math.round((cCal / totalCal) * 100);
  let fPct = Math.round((fCal / totalCal) * 100);

  const diff = 100 - (pPct + cPct + fPct);
  if (diff !== 0) {
    if (cCal >= pCal && cCal >= fCal) {
      cPct += diff;
    } else if (pCal >= cCal && pCal >= fCal) {
      pPct += diff;
    } else {
      fPct += diff;
    }
  }

  return { protein: pPct, carbs: cPct, fats: fPct };
};

export const calculateWaterIntake = (weight: number) => {
  // 基礎建議 35ml - 40ml 每公斤體重
  return Math.round(weight * 35);
};

export type CoreMuscleGroup = 'chest' | 'back' | 'shoulders' | 'quads' | 'arms' | 'core';

export const CORE_MUSCLE_GROUPS: { key: CoreMuscleGroup; label: string; en: string }[] = [
  { key: 'chest', label: '胸部', en: 'CHEST' },
  { key: 'back', label: '背部', en: 'BACK' },
  { key: 'shoulders', label: '肩部', en: 'SHOULDERS' },
  { key: 'quads', label: '腿部', en: 'LEGS' },
  { key: 'arms', label: '手臂', en: 'ARMS' },
  { key: 'core', label: '核心', en: 'CORE' }
];

export const getMuscleGroupDisplay = (mg: MuscleGroup | string): { cn: string, en: string } => {
  const map: Record<string, { cn: string, en: string }> = {
    chest: { cn: '胸部', en: 'CHEST' },
    back: { cn: '背部', en: 'BACK' },
    quads: { cn: '腿部', en: 'LEGS' },
    legs: { cn: '腿部', en: 'LEGS' },
    hamstrings: { cn: '腿部', en: 'LEGS' },
    shoulders: { cn: '肩部', en: 'SHOULDERS' },
    arms: { cn: '手臂', en: 'ARMS' },
    core: { cn: '核心', en: 'CORE' },
    glutes: { cn: '腿部', en: 'LEGS' },
    fullbody: { cn: '全身', en: 'FULL BODY' }
  };
  return map[mg] || { cn: '核心', en: 'CORE' };
};

export const getMuscleGroup = (name: string): MuscleGroup => {
  const n = name.toLowerCase();
  if (n.includes('彎舉') || n.includes('下壓') || n.includes('三頭') || n.includes('二頭') || n.includes('腕') || n.includes('臂屈伸') || n.includes('窄握') || n.includes('碎顱者') || n.includes('curl') || n.includes('tricep') || n.includes('bicep') || n.includes('arm')) return 'arms';
  if (n.includes('捲腹') || n.includes('起坐') || n.includes('抬腿') || n.includes('核心') || n.includes('棒式') || n.includes('腹') || n.includes('轉體') || n.includes('登山者') || n.includes('abs') || n.includes('core') || n.includes('crunch') || n.includes('plank')) return 'core';
  if (n.includes('蹲') || n.includes('腿') || n.includes('squat') || n.includes('leg') || n.includes('踏車') || n.includes('quad') || n.includes('calve') || n.includes('臀推') || n.includes('thrust') || n.includes('hip') || n.includes('提踵') || n.includes('calf') || n.includes('相撲') || n.includes('sumo') || n.includes('六角槓') || n.includes('trap bar') || n.includes('臀')) return 'quads';
  if (n.includes('肩') || n.includes('平舉') || n.includes('聳肩') || n.includes('shoulder') || n.includes('press') || n.includes('lateral') || n.includes('面拉') || n.includes('後三角') || n.includes('反向飛鳥') || n.includes('內旋')) return 'shoulders';
  if (n.includes('臥推') || n.includes('胸') || n.includes('chest') || n.includes('夾胸') || n.includes('bench') || n.includes('fly') || n.includes('飛鳥') || n.includes('撐體') || n.includes('俯地挺身')) return 'chest';
  if (n.includes('划船') || n.includes('下拉') || n.includes('引體') || n.includes('row') || n.includes('lat') || n.includes('硬舉') || n.includes('back') || n.includes('pull') || n.includes('deadlift')) return 'back';
  if (n.includes('臀') || n.includes('glute')) return 'quads';
  return 'core';
};

export const normalizeMuscleGroupToCore = (mg?: MuscleGroup | string, exerciseName?: string): CoreMuscleGroup => {
  if (mg === 'chest' || mg === 'back' || mg === 'shoulders' || mg === 'quads' || mg === 'arms' || mg === 'core') {
    return mg;
  }
  if (mg === 'hamstrings' || mg === 'glutes' || mg === 'legs') return 'quads';
  if (exerciseName) {
    const inferred = getMuscleGroup(exerciseName);
    if (inferred === 'hamstrings' || inferred === 'glutes' || inferred === 'fullbody') return 'quads';
    return inferred;
  }
  return 'core';
};

/**
 * 計算動作對應的主要肌群與次要協同肌群（嚴格對齊 6 大核心肌群，不重複計入虛設群組）
 */
export const getExerciseMuscleAttribution = (
  name: string,
  muscleGroup?: MuscleGroup | string
): { primary: CoreMuscleGroup; secondary: CoreMuscleGroup[] } => {
  const n = (name || '').toLowerCase();
  const primary = normalizeMuscleGroupToCore(muscleGroup || getMuscleGroup(name), name);
  const secondary: CoreMuscleGroup[] = [];

  if (n.includes('硬舉') || n.includes('deadlift')) {
    if (n.includes('羅馬尼亞') || n.includes('直腿') || n.includes('相撲') || n.includes('六角槓')) {
      return { primary: 'quads', secondary: ['back', 'core'] };
    }
    return { primary: 'back', secondary: ['quads', 'core'] };
  }
  if (primary === 'chest' && (n.includes('臥推') || n.includes('胸推') || n.includes('撐體') || n.includes('俯地挺身') || n.includes('bench') || n.includes('press'))) {
    secondary.push('arms', 'shoulders');
  } else if (primary === 'back' && (n.includes('下拉') || n.includes('划船') || n.includes('引體') || n.includes('row') || n.includes('pull'))) {
    secondary.push('arms');
  } else if (primary === 'shoulders' && (n.includes('推舉') || n.includes('press'))) {
    secondary.push('arms');
  } else if (primary === 'quads' && (n.includes('深蹲') || n.includes('squat') || n.includes('弓箭步'))) {
    secondary.push('core');
  }

  return { primary, secondary };
};

/**
 * Immutable commit hashes that permanently host the complete set of exercise GIFs.
 * Pinned to immutable Git trees to guarantee 100% availability and immunity to remote branch changes.
 */
export const IMMUTABLE_ASSET_COMMIT_SHA = 'f9b52cd29d489269f521ec339085567c0fe56b18';
export const BACKUP_ASSET_COMMIT_SHA = 'a7f385c9aa6c1a24b9ce718e25ca0a101986df88';

/**
 * Exercise naming aliases for movements that share visual guides or variations
 */
export const EXERCISE_MEDIA_ALIASES: Record<string, string> = {
  '跪姿繩索夾胸': '站姿繩索夾胸',
  '上斜器械飛鳥': '上斜CABLE飛鳥',
  '器械上斜臥推': '橫向器械上斜臥推',
  '器械上斜胸推': '橫向器械上斜臥推',
  '史密斯上斜臥推': '槓鈴上斜臥推',
  '史密斯平板臥推': '槓鈴平板臥推',
  '俯身啞鈴反向飛鳥': 'CABLE肩內旋',
  'CABLE 肩內旋': 'CABLE肩內旋',
  'CABLE 直桿彎舉': 'CABLE直桿彎舉',
  'cable直槓彎舉': 'CABLE直桿彎舉',
  'CABLE 直槓彎舉': 'CABLE直桿彎舉',
  'CABLE直槓彎舉': 'CABLE直桿彎舉',
  'CABLE 繩索過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'cable直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'CABLE 直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'CABLE直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'cable跪姿捲腹': 'CABLE跪姿捲腹',
  'CABLE 跪姿捲腹': 'CABLE跪姿捲腹',
  'cable單側捲腹': 'CABLE單側捲腹',
  'CABLE 單側捲腹': 'CABLE單側捲腹',
  '平板支撐': '棒式',
  '側平板支撐': '側棒式',
  '懸垂舉腿': '懸垂抬腿',
  '健腹輪推行': '健腹輪',
  '滑輪跪姿捲腹': 'CABLE跪姿捲腹',
  '滑輪單側捲腹': 'CABLE單側捲腹',
  '滑輪捲腹': 'CABLE跪姿捲腹',
  '羅馬椅舉腿': '羅馬椅抬腿',
};

/**
 * All verified Chest movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const CHEST_EXERCISES_WITH_MP4: Record<string, string> = {
  '槓鈴平板臥推': '槓鈴平板臥推',
  '槓鈴上斜臥推': '槓鈴上斜臥推',
  '啞鈴平板臥推': '啞鈴平板臥推',
  '啞鈴上斜臥推': '啞鈴上斜臥推',
  '史密斯平板臥推': '史密斯平板臥推',
  '坐姿器械胸推': '坐姿器械胸推',
  '蝴蝶機夾胸': '蝴蝶機夾胸',
  '站姿繩索夾胸': '站姿繩索夾胸',
  '平板繩索飛鳥': '平板繩索飛鳥',
  '平板啞鈴飛鳥': '平板啞鈴飛鳥',
  '上斜啞鈴飛鳥': '上斜啞鈴飛鳥',
  '上斜CABLE飛鳥': '上斜CABLE飛鳥',
  '上斜器械胸推': '上斜器械胸推',
  '雙槓撐體輔助': '雙槓撐體輔助',
  '仰臥器械胸推': '仰臥器械胸推',
  '雙槓撐體': '雙槓撐體',
  '標準俯地挺身': '標準俯地挺身',
  '橫向器械上斜臥推': '橫向器械上斜臥推',
  '史密斯上斜臥推': '史密斯上斜臥推',
  // Historical / Backward Compatibility & Input Aliases:
  '跪姿繩索夾胸': '跪姿繩索夾胸',
  '上斜器械飛鳥': '上斜CABLE飛鳥',
  '器械上斜臥推': '橫向器械上斜臥推',
  '器械上斜胸推': '橫向器械上斜臥推',
  '器械上斜推胸': '橫向器械上斜臥推',
  '器械胸推': '坐姿器械胸推',
  '器械推胸': '坐姿器械胸推',
  '俯地挺身': '標準俯地挺身',
  '雙槓臂屈伸': '雙槓撐體',
  '雙槓屈臂伸': '雙槓撐體',
  '繩索夾胸': '站姿繩索夾胸',
  '平板飛鳥': '平板啞鈴飛鳥',
  '啞鈴飛鳥': '平板啞鈴飛鳥',
  '上斜飛鳥': '上斜啞鈴飛鳥',
  '史密斯推胸': '史密斯平板臥推',
};

/**
 * All verified Back movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const BACK_EXERCISES_WITH_MP4: Record<string, string> = {
  '高位下拉': '高位下拉',
  '引體向上': '引體向上',
  '槓鈴划船': '槓鈴划船',
  '單臂啞鈴划船': '單臂啞鈴划船',
  '坐姿器械划船': '坐姿器械划船',
  '俯臥T槓划船': '俯臥T槓划船',
  '反握高位划船': '反握高位划船',
  '傳統硬舉': '傳統硬舉',
  '引體向上輔助': '引體向上輔助',
  'V把坐姿划船': 'V把坐姿划船',
  '寬距坐姿划船': '寬距坐姿划船',
  '反握高位下拉': '反握高位下拉',
  '分動器械下拉': '分動器械下拉',
  '滑輪直臂下拉': '滑輪直臂下拉',
  '上斜啞鈴划船': '上斜啞鈴划船',
  // Historical / Input Aliases:
  '硬舉': '傳統硬舉',
  'T槓划船': '俯臥T槓划船',
  'T桿划船': '俯臥T槓划船',
  '直臂下拉': '滑輪直臂下拉',
  '器械划船': '坐姿器械划船',
  '輔助引體向上': '引體向上輔助',
  '器械下拉': '分動器械下拉',
  '啞鈴划船': '單臂啞鈴划船',
};

/**
 * All verified Shoulder movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const SHOULDER_EXERCISES_WITH_MP4: Record<string, string> = {
  '坐姿啞鈴肩推': '坐姿啞鈴肩推',
  '站姿槓鈴肩推': '站姿槓鈴肩推',
  '阿諾肩推': '阿諾肩推',
  '器械肩推': '器械肩推',
  '史密斯肩推': '史密斯肩推',
  '啞鈴側平舉': '啞鈴側平舉',
  '繩索單邊側平舉': '繩索單邊側平舉',
  '器械側平舉': '器械側平舉',
  '啞鈴前平舉': '啞鈴前平舉',
  '蝴蝶機反向飛鳥': '蝴蝶機反向飛鳥',
  '繩索面拉': '繩索面拉',
  'CABLE 肩內旋': 'CABLE肩內旋',
  'CABLE肩內旋': 'CABLE肩內旋',
  // Historical, Input & Backward Compatibility Aliases:
  '俯身啞鈴反向飛鳥': 'CABLE肩內旋',
  '滑輪肩內旋': 'CABLE肩內旋',
  '繩索肩內旋': 'CABLE肩內旋',
  '肩內旋': 'CABLE肩內旋',
  '啞鈴肩推': '坐姿啞鈴肩推',
  '槓鈴肩推': '站姿槓鈴肩推',
  '側平舉': '啞鈴側平舉',
  '前平舉': '啞鈴前平舉',
  '面拉': '繩索面拉',
  '反向飛鳥': '蝴蝶機反向飛鳥',
};

/**
 * All verified Leg movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const LEG_EXERCISES_WITH_MP4: Record<string, string> = {
  '槓鈴深蹲': '槓鈴深蹲',
  '啞鈴高腳杯蹲': '啞鈴高腳杯蹲',
  '上斜器械腿推': '上斜器械腿推',
  '水平器械腿推': '水平器械腿推',
  '槓鈴臀推': '槓鈴臀推',
  '保加利亞啞鈴分腿蹲': '保加利亞啞鈴分腿蹲',
  '哈克深蹲': '哈克深蹲',
  '俯臥腿後勾': '俯臥腿後勾',
  '坐姿腿後勾': '坐姿腿後勾',
  '器械站姿提踵': '器械站姿提踵',
  '相撲硬舉': '相撲硬舉',
  '器械腿外展': '器械腿外展',
  '器械腿內收': '器械腿內收',
  '六角槓硬舉': '六角槓硬舉',
  // Historical, Input & Alias Mappings:
  '深蹲': '槓鈴深蹲',
  '高腳杯深蹲': '啞鈴高腳杯蹲',
  '高腳杯蹲': '啞鈴高腳杯蹲',
  '器械腿推': '上斜器械腿推',
  '斜板腿推': '上斜器械腿推',
  '腿推': '上斜器械腿推',
  '臀推': '槓鈴臀推',
  '分腿蹲': '保加利亞啞鈴分腿蹲',
  '保加利亞分腿蹲': '保加利亞啞鈴分腿蹲',
  '哈克蹲': '哈克深蹲',
  '腿後勾': '俯臥腿後勾',
  '提踵': '器械站姿提踵',
  '站姿提踵': '器械站姿提踵',
  '腿外展': '器械腿外展',
  '腿內收': '器械腿內收',
  '六角槓': '六角槓硬舉',
};

/**
 * All verified Arm movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const ARM_EXERCISES_WITH_MP4: Record<string, string> = {
  '槓鈴彎舉': '槓鈴彎舉',
  '槓鈴反向彎舉': '槓鈴反向彎舉',
  '啞鈴交替彎舉': '啞鈴交替彎舉',
  '站姿啞鈴錘式彎舉': '站姿啞鈴錘式彎舉',
  '牧師椅彎舉': '牧師椅彎舉',
  '坐姿上斜啞鈴二頭彎舉': '坐姿上斜啞鈴二頭彎舉',
  '坐姿啞鈴錘式彎舉': '坐姿啞鈴錘式彎舉',
  '器械三頭下壓': '器械三頭下壓',
  '單臂滑輪三頭下壓': '單臂滑輪三頭下壓',
  '反手直桿下壓': '反手直桿下壓',
  '繩索下壓': '繩索下壓',
  '窄握槓鈴臥推': '窄握槓鈴臥推',
  '碎顱者': '碎顱者',
  '啞鈴頸後臂屈伸': '啞鈴頸後臂屈伸',
  'CABLE 直桿彎舉': 'CABLE直桿彎舉',
  'CABLE直桿彎舉': 'CABLE直桿彎舉',
  '器械牧師彎舉': '器械牧師彎舉',
  'CABLE 繩索過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'CABLE繩索過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  // Historical, Input & Alias Mappings:
  'CABLE 直槓彎舉': 'CABLE直桿彎舉',
  'cable直槓彎舉': 'CABLE直桿彎舉',
  'CABLE直槓彎舉': 'CABLE直桿彎舉',
  'CABLE 直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'cable直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  'CABLE直槓過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  '繩索過頭臂屈伸': 'CABLE繩索過頭臂屈伸',
  '直桿彎舉': 'CABLE直桿彎舉',
  '滑輪直桿彎舉': 'CABLE直桿彎舉',
  '三頭下壓': '繩索下壓',
  '滑輪三頭下壓': '單臂滑輪三頭下壓',
  '頸後臂屈伸': '啞鈴頸後臂屈伸',
  '窄距臥推': '窄握槓鈴臥推',
  '窄握臥推': '窄握槓鈴臥推',
  '錘式彎舉': '站姿啞鈴錘式彎舉',
  '啞鈴錘式彎舉': '站姿啞鈴錘式彎舉',
  '交替彎舉': '啞鈴交替彎舉',
};

/**
 * All verified Core movements that have hosted MP4 video demonstrations.
 * Verified on https://ironlog-pro.vercel.app/assets/
 */
export const CORE_EXERCISES_WITH_MP4: Record<string, string> = {
  '仰臥起坐': '仰臥起坐',
  '羅馬椅抬腿': '羅馬椅抬腿',
  '棒式': '棒式',
  '俄羅斯轉體': '俄羅斯轉體',
  '健腹輪': '健腹輪',
  '器械捲腹': '器械捲腹',
  '懸垂抬腿': '懸垂抬腿',
  '登山者': '登山者',
  '側棒式': '側棒式',
  'CABLE跪姿捲腹': 'CABLE跪姿捲腹',
  'cable跪姿捲腹': 'CABLE跪姿捲腹',
  'CABLE 跪姿捲腹': 'CABLE跪姿捲腹',
  '下斜捲腹': '下斜捲腹',
  'CABLE單側捲腹': 'CABLE單側捲腹',
  'cable單側捲腹': 'CABLE單側捲腹',
  'CABLE 單側捲腹': 'CABLE單側捲腹',
  // Common aliases:
  '平板支撐': '棒式',
  '側平板支撐': '側棒式',
  '懸垂舉腿': '懸垂抬腿',
  '健腹輪推行': '健腹輪',
  '滑輪跪姿捲腹': 'CABLE跪姿捲腹',
  '滑輪單側捲腹': 'CABLE單側捲腹',
  '滑輪捲腹': 'CABLE跪姿捲腹',
  '羅馬椅舉腿': '羅馬椅抬腿',
  '登山步': '登山者',
};

/**
 * Combined registry of all exercises (Chest, Back, Shoulders, Legs, Arms & Core) with MP4 demonstrations.
 */
export const EXERCISES_WITH_MP4: Record<string, string> = {
  ...CHEST_EXERCISES_WITH_MP4,
  ...BACK_EXERCISES_WITH_MP4,
  ...SHOULDER_EXERCISES_WITH_MP4,
  ...LEG_EXERCISES_WITH_MP4,
  ...ARM_EXERCISES_WITH_MP4,
  ...CORE_EXERCISES_WITH_MP4,
};

/**
 * Checks whether an exercise is configured as an MP4 demonstration.
 */
export const isChestMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(CHEST_EXERCISES_WITH_MP4[cleanName]);
};

export const isBackMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(BACK_EXERCISES_WITH_MP4[cleanName]);
};

export const isShoulderMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(SHOULDER_EXERCISES_WITH_MP4[cleanName]);
};

export const isLegMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(LEG_EXERCISES_WITH_MP4[cleanName]);
};

export const isArmMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(ARM_EXERCISES_WITH_MP4[cleanName]);
};

export const isCoreMp4Exercise = (name: string): boolean => {
  if (!name) return false;
  const cleanName = name.trim();
  return Boolean(CORE_EXERCISES_WITH_MP4[cleanName]);
};

/**
 * Resolves the target canonical asset name for an MP4 exercise,
 * handling clean names, space variations, and historical/input aliases.
 */
export const getExerciseMp4TargetName = (name: string): string | null => {
  if (!name) return null;
  const cleanName = name.trim();
  const noSpace = cleanName.replace(/\s+/g, '');
  const aliasResolved = EXERCISE_MEDIA_ALIASES[cleanName] || EXERCISE_MEDIA_ALIASES[noSpace] || cleanName;
  const aliasNoSpace = aliasResolved.replace(/\s+/g, '');

  return (
    EXERCISES_WITH_MP4[cleanName] ||
    EXERCISES_WITH_MP4[noSpace] ||
    EXERCISES_WITH_MP4[aliasResolved] ||
    EXERCISES_WITH_MP4[aliasNoSpace] ||
    null
  );
};

export const isMp4Exercise = (name: string): boolean => {
  return Boolean(getExerciseMp4TargetName(name));
};

/**
 * Returns the hosted MP4 URL for an exercise if it is a movement with verified MP4 demonstration.
 * Returns null for exercises without MP4.
 */
export const getExerciseMp4Url = (name: string): string | null => {
  const target = getExerciseMp4TargetName(name);
  if (!target) return null;
  return `https://ironlog-pro.vercel.app/assets/${encodeURIComponent(target)}.mp4`;
};

/**
 * Returns the primary verified fallback GIF URL for an exercise.
 */
export const getExercisePrimaryFallbackGifUrl = (name: string): string | null => {
  const target = getExerciseMp4TargetName(name);
  if (!target) return null;
  return `https://ironlog-pro.vercel.app/assets/${encodeURIComponent(target)}.gif`;
};

/**
 * Returns the static poster preview image URL for an exercise with MP4 demonstration.
 * Serves static asset path /assets/posters/[targetAssetName].jpg
 * Returns null for exercises without MP4.
 */
export const getExercisePosterUrl = (name: string): string | null => {
  const target = getExerciseMp4TargetName(name);
  if (!target) return null;
  return `/assets/posters/${encodeURIComponent(target)}.jpg`;
};

/**
 * Generates an ordered cascade of candidate asset URLs:
 * 1. Primary: Local / Vercel public static asset path (/assets/[encodedName].gif)
 * 2. Local / Vercel public static asset path (/assets/[rawName].gif)
 * 3. Fallback: High-performance immutable jsDelivr CDN (Pinned to permanent commit hash)
 * 4. Fallback: Fastly GitHub Raw CDN via immutable commit SHA
 * 5. Alias URLs for visual fallback
 */
export const getExerciseGifSources = (name: string): string[] => {
  if (!name) return [];
  const cleanName = name.trim();

  // MP4 exercises (Chest, Back, Shoulders, Legs, Arms & Core) strictly use MP4 and dedicated static poster, NEVER fall back to legacy GIFs
  if (isMp4Exercise(cleanName)) {
    return [];
  }

  const encodedName = encodeURIComponent(cleanName);
  
  const sources: string[] = [
    // 1. Primary: Local / Vercel public static asset path (URL-encoded)
    `/assets/${encodedName}.gif`,
    // 2. Local / Vercel public static asset path (Raw)
    `/assets/${cleanName}.gif`,
    // 3. Fallback: High-performance immutable jsDelivr CDN (Pinned to permanent commit)
    `https://cdn.jsdelivr.net/gh/seanhsieh040724/ironlog-pro@${IMMUTABLE_ASSET_COMMIT_SHA}/assets/${encodedName}.gif`,
    // 4. Fallback: Fastly-backed GitHub Raw with permanent commit
    `https://raw.githubusercontent.com/seanhsieh040724/ironlog-pro/${IMMUTABLE_ASSET_COMMIT_SHA}/assets/${encodedName}.gif`
  ];

  // 5. Append alias fallback sources if alias exists
  const alias = EXERCISE_MEDIA_ALIASES[cleanName];
  if (alias && alias !== cleanName) {
    const encodedAlias = encodeURIComponent(alias);
    sources.push(
      `/assets/${encodedAlias}.gif`,
      `/assets/${alias}.gif`,
      `https://cdn.jsdelivr.net/gh/seanhsieh040724/ironlog-pro@${IMMUTABLE_ASSET_COMMIT_SHA}/assets/${encodedAlias}.gif`
    );
  }

  return sources;
};

/**
 * Returns primary Vercel static asset URL for an exercise GIF.
 */
export const getExerciseGifUrl = (name: string): string => {
  if (!name) return '';
  const cleanName = name.trim();
  return `/assets/${encodeURIComponent(cleanName)}.gif`;
};

export const fetchExerciseGif = async (name: string): Promise<string | null> => {
  if (!name) return null;
  return getExerciseGifUrl(name);
};

const EXERCISE_MEDIA_REGISTRY: Record<string, string> = new Proxy({}, {
  get: (_target, prop: string) => getExerciseGifUrl(prop)
});

const EXERCISE_METHODS: Record<string, string> = {
  // 胸部 (Chest)
  "槓鈴平板臥推": "01 平躺於長凳上，展開胸部，雙手比肩膀略寬的位置握住槓鈴，將槓鈴從架上舉起。\n\n02 緩慢彎曲手肘，控制槓鈴下降，直到槓鈴接近胸部，此時應感受到胸肌的舒張。\n\n03 感覺胸肌收縮時，用胸肌力量將槓鈴向上推起。",

  "槓鈴上斜臥推": "01 將長凳調整至上斜角度（約 30-45 度），平躺後收攏肩胛骨，雙手以略寬於肩的距離握槓並舉起。\n\n02 緩慢控制槓鈴下降至鎖骨下方（上胸位置），感受上胸肌群的延伸與舒張。\n\n03 感覺上胸肌群收縮，用力將槓鈴垂直推回起始位置。",

  "啞鈴平板臥推": "01 平躺於平板長凳，雙手各持啞鈴舉至胸部正上方，掌心朝前，保持手腕與前臂垂直於地面。\n\n02 緩慢向兩側下降啞鈴，感受胸大肌被拉長與舒張，注意手肘位置不要低於背部平面過多。\n\n03 感覺胸肌收縮發力，帶動啞鈴向中心靠攏並推起，頂峰時擠壓胸肌。",

  "啞鈴上斜臥推": "01 坐在上斜長凳上，雙手持啞鈴舉至肩上方，背部緊貼凳面，核心收緊以穩定身體。\n\n02 緩慢下降啞鈴至胸部兩側，控制動作節奏，感受上胸與肩部交界處的舒張。\n\n03 感覺上胸肌群收縮，將啞鈴向中間斜上方推起，並在最高點與胸肌鎖定。",

  "史密斯平板臥推": "01 在史密斯機下的平板凳平躺，調整身體使槓鈴軌道位於胸部上方，雙手握穩後轉動槓鈴解鎖。\n\n02 沿著固定軌道緩慢下降槓鈴，感受胸肌在穩定的路徑中受力與舒張。\n\n03 感覺胸肌收縮時，順著軌道將槓鈴推起，利用機器穩定性專注於胸肌發力。",

  "坐姿器械胸推": "01 調整座椅高度使握把與胸部中線齊平，背部與頭部緊貼靠墊，雙手握緊把手。\n\n02 控制重量緩慢回放，感受握把向後移動時胸部肌群的深度舒張。\n\n03 感覺胸肌收縮，用力將握把向前推至手臂伸直，注意手肘不鎖死。",

  "蝴蝶機夾胸": "01 坐在機器上，背部貼緊靠背，雙臂向兩側張開握住把手，手肘微彎並保持固定。\n\n02 緩慢讓把手向兩側張開，控制回彈力道，直到感受胸肌內側至外側的完全舒張。\n\n03 感覺胸肌內側收縮，帶動雙臂向中心擠壓，直到雙手接近併攏，加強對胸部中縫的刺激。",

  "跪姿繩索夾胸": "01 採跪姿於滑輪機中央，雙手握住高位把手，身體稍微前傾，核心收緊維持平衡。\n\n02 緩慢將手臂向兩側斜上方打開，控制繩索拉力，感受胸大肌整體的舒張。\n\n03 感覺胸肌下緣與內側收縮，雙臂向身體前方斜下方劃出弧線合併，專注於胸肌擠壓感。",

  "站姿繩索夾胸": "01 採站姿雙腳前後或並排站立於滑輪機中央，雙手握住高位把手，身體稍微前傾，核心收緊維持平衡。\n\n02 保持手肘微彎，緩慢將雙臂向兩側斜上方打開，控制繩索拉力，感受胸肌（特別是中下胸）的深度拉伸與舒張。\n\n03 感覺胸肌收縮發力，雙臂向身體前下方劃出弧線合併，並在動作頂點（雙手接近或交叉時）強力擠壓胸肌，稍作停頓。",

  "雙槓撐體": "01 雙手握住雙槓支撐起身體，上半身微前傾，膝蓋微彎，使身體重心稍微偏向前胸。\n\n02 緩慢彎曲手肘下降身體，直到感受胸肌下緣有明顯的牽拉感與舒張。\n\n03 感覺胸肌下緣收縮發力，將身體撐回起始位置，過程保持肩部穩定。",

  "標準俯地挺身": "01 雙手撐地與肩同寬，身體從頭到腳呈一直線，指尖朝前，維持全身張力。\n\n02 緩慢彎曲手肘下降軀幹，直到胸部幾乎觸碰地面，感受胸部肌肉的橫向舒張。\n\n03 感覺胸肌收縮，用雙手推地的力量將身體抬起，回到起始的平板姿勢。",

  "器械上斜胸推": "01 坐在上斜推胸機上，調整座椅使握把位於上胸高度，雙腳踩穩地面。\n\n02 緩慢控制握把回收，感受上胸肌群在傾斜角度下的受壓與舒張。\n\n03 感覺上胸收縮，將握把沿著機器軌道向上方推起，專注於上胸的飽滿感。",

  "橫向器械上斜臥推": "01 坐在橫向器械上斜推胸機上，調整座椅使握把位於上胸高度，背部緊貼椅背，雙腳踩穩地面。\n\n02 緩慢控制握把橫向向外回放，感受上胸纖維在固定弧形軌道下的深度舒張。\n\n03 感覺上胸肌群強力收縮，順應器械軌道向前上方推起並在頂點擠壓，專注於上胸的飽滿受力。",

  "器械上斜臥推": "01 坐在橫向器械上斜推胸機上，調整座椅使握把位於上胸高度，背部緊貼椅背，雙腳踩穩地面。\n\n02 緩慢控制握把橫向向外回放，感受上胸纖維在固定弧形軌道下的深度舒張。\n\n03 感覺上胸肌群強力收縮，順應器械軌道向前上方推起並在頂點擠壓，專注於上胸的飽滿受力。",

  "史密斯上斜臥推": "01 將斜凳置於史密斯機內，平躺後確認槓鈴路徑對準上胸，雙手握寬後解鎖。\n\n02 沿著垂直或微斜軌道緩慢降下槓鈴，控制重心，感受上胸纖維的拉伸與舒張。\n\n03 感覺上胸肌肉強力收縮，將槓鈴推回頂端，利用固定軌道進行高強度擠壓。",

  "平板繩索飛鳥": "01 將平板長凳置於兩台滑輪機中間，平躺於凳上，雙手各握住低位滑輪把手。\n\n02 保持手肘微彎，緩慢將手臂向兩側張開，直到感受胸肌完全舒張與拉伸。\n\n03 感覺胸肌收縮發力，帶動雙臂向胸部上方中心併攏，頂峰時強力擠壓胸肌。",

  "平板啞鈴飛鳥": "01 平躺於平板凳，雙手持啞鈴舉至胸部上方，掌心相對，手肘微彎並保持固定。\n\n02 緩慢將啞鈴向兩側弧形下降，感受胸肌的橫向拉伸與舒張。\n\n03 感覺胸肌收縮，帶動啞鈴沿原路徑向上劃弧線併攏，頂峰時擠壓胸肌中縫。",

  "上斜啞鈴飛鳥": "01 坐在上斜凳上，雙手持啞鈴舉至上胸上方，掌心相對，手肘微彎。\n\n02 緩慢將啞鈴向兩側斜下方打開，感受上胸肌群的深度舒張與牽拉。\n\n03 感覺上胸收縮發力，將啞鈴向中心斜上方帶回，專注於上胸中縫的擠壓感。",

  "上斜CABLE飛鳥": "01 將滑輪設定在低位或下斜高度，雙手握住 D 型把手，仰臥在約 30-45 度的上斜長凳上。\n\n02 保持手肘微彎固定角度，緩慢向兩側斜下方打開，控制繩索張力，感受上胸與胸肌內側的舒張。\n\n03 感覺上胸肌群收縮，將雙手沿著弧線向胸部上方夾攏，頂峰時強力擠壓上胸中縫。",

  "上斜器械飛鳥": "01 坐在上斜飛鳥機上，背部貼緊靠墊，雙手握住把手，手臂微彎。\n\n02 緩慢控制握把向兩側張開，感受上胸肌群在固定軌道下的舒張。\n\n03 感覺上胸收縮，將握把向中心擠壓併攏，利用機器穩定性專注於上胸發力。",

  "上斜器械胸推": "01 坐在上斜推胸機上，調整座椅使握把位於上胸高度，雙腳踩穩。\n\n02 緩慢控制握把回放，感受上胸肌群在傾斜角度下的深度舒張。\n\n03 感覺上胸收縮，用力將握把向前上方推起，頂峰時保持胸肌張力。",

  "雙槓撐體輔助": "01 雙膝跪在輔助墊上，雙手握住雙槓，身體微前傾以將重心移向胸部。\n\n02 緩慢彎曲手肘下降身體，直到感受胸肌下緣有明顯的牽拉感與舒張。\n\n03 感覺胸肌下緣收縮發力，利用機器輔助將身體撐回起始位置。",

  "仰臥器械胸推": "01 平躺於器械推胸機上，雙手握住握把，調整位置使握把位於胸部中線。\n\n02 緩慢控制重量下降，感受胸大肌整體的受壓與舒張。\n\n03 感覺胸肌強力收縮，將握把向上推起，專注於胸肌整體的發力感。",

  // 背部 (Back)
  "引體向上": "01 雙手略寬於肩握住單槓，身體自然垂懸，核心收緊，穩定軀幹不晃動。\n\n02 緩慢下降身體回到垂懸狀態，控制下落速度，感受背闊肌兩側的拉伸與舒張。\n\n03 感覺背部肌群收縮時，帶動手肘向下拉，將身體向上拉起直到下巴超過單槓高度。",

  "高位下拉": "01 坐在機器上並將護墊調整至大腿，雙手寬握把手，身體微後傾，鎖定肩胛骨。\n\n02 緩慢放回重量使把手向上移動，控制背部的張力，感受背闊肌由內而外的完全舒張。\n\n03 感覺背部肌群收縮，用力將把手向下拉至上胸處，手肘向下並向後夾緊，稍作停頓。",

  "槓鈴划船": "01 雙腳與肩同寬，上半身前傾並保持背部平直，雙手略寬於肩握住槓鈴，雙臂自然下垂。\n\n02 緩慢放下槓鈴，控制重量不與地面碰撞，始讓背部保持緊繃，感受背部肌群的深度舒張。\n\n03 感覺背部肌群收縮，將槓鈴拉向腹部位置，手肘向後上方帶動，並在頂峰擠壓背部。",

  "單臂啞鈴划船": "01 一手撐在長凳上，同側膝蓋也跪於凳面穩定身體，另一手持啞鈴自然垂下，保持背部與地面平行。\n\n02 緩慢控制啞鈴下降，延伸肩胛骨但不讓身體傾斜，感受單側背肌的完整舒張。\n\n03 感覺背肌收縮發力，帶動手肘向後上方拉起啞鈴，直至與軀幹平行，感受肌肉強力擠壓。",

  "坐姿器械划船": "01 坐在機器上，雙腳踩穩踏板，背部挺直，雙手握緊把手，保持肩胛骨下壓並挺胸。\n\n02 緩慢回放重量，讓雙臂向前伸展，控制背部的張力，感受大圓肌與背闊肌的拉伸與舒張。\n\n03 感覺背部肌群收縮時，將把手拉向身體，手肘緊貼身體兩側向後延伸，夾緊後背。",

  "俯臥T槓划船": "01 跨站於機器上方，雙手握住 V 型握把，膝蓋微彎，保持背部平直且核心極度穩定。\n\n02 緩慢放下重量，控制下降幅度，保持腰背部張力，感受到中背部肌群的舒張。\n\n03 感覺中背部收縮發力，將 T 桿向上拉起，專注於肩胛骨向中線靠攏的擠壓感受。",

  "反握高位划船": "01 坐在機器上，雙手反握把手（掌心朝向自己），調整座椅高度使手臂能充分向上延伸。\n\n02 緩慢放回重量向上移動，控制背部受力，感受到背闊肌下緣強烈的延伸與舒張。\n\n03 感覺背部收縮發力，將把手下拉至胸前，專注於手肘向下夾緊並感受下背闊肌的收縮。",

  "傳統硬舉": "01 雙腳與肩同寬站立，槓鈴位於腳掌中央，俯身雙手握槓，背部平直，核心緊鎖，臀部稍微下壓。\n\n02 緩慢放下槓鈴，屁股向後推，控制重量沿著腿部下滑，感受下背部與後側鏈的張力與舒張。\n\n03 感覺背部與腿後肌群收縮，雙腳踩穩地面，將槓鈴垂直拉起直至身體完全站直。",

  "引體向上輔助": "01 根據需求調整配重，雙膝跪在輔助墊上，雙手握穩上方把手，保持軀幹垂直。\n\n02 緩慢下降身體，控制下降速度，讓輔助墊帶著身體向下，感受整個背部肌群的舒張。\n\n03 感覺背肌收縮發力，利用背部力量將身體向上拉起，直到下巴與握把齊平。",

  "V把坐姿划船": "01 坐在划船機上，雙手握住 V 型把手，雙腳微彎踏穩踏板，背部保持挺直不晃動。\n\n02 緩慢將手臂前伸回放重量，控制背部張力，感受背部深層肌群的牽拉與舒張。\n\n03 感覺背部肌群收縮，將 V 把拉向腹部中線，手肘向後夾緊並保持挺胸擠壓。",

  "寬距坐姿划船": "01 使用寬握把手，坐穩後背部挺直，雙手略寬於肩握把，手肘抬高與肩膀接近水平。\n\n02 緩慢回放重量，讓把手帶動雙臂前伸，感受到後三角肌與中背部肌群的舒張。\n\n03 感覺後三角肌收縮，將把手向胸部方向拉，手肘向兩側張開並向後擠壓，強化後背厚度。",

  "反握高位下拉": "01 雙手反握（掌心朝己）滑輪把手，坐穩並鎖定大腿，上半身微後傾以穩定重心。\n\n02 緩慢將把手送回上方，控制肌肉放鬆的速度，感受到背闊肌垂直向上的舒張。\n\n03 感覺背部收縮，帶動手肘垂直向下夾緊，將把手下拉至鎖骨位置並擠壓背肌。",

  "分動器械下拉": "01 坐在機器上，雙手握住把手，調整座椅高度使雙臂能充分向上延伸。\n\n02 緩慢放回重量向上移動，控制背部受力，感受到背闊肌的延伸與舒張。\n\n03 感覺背部收縮發力，將把手下拉至胸前，專注於手肘向下夾緊並感受背闊肌的收縮。",

  "滑輪直臂下拉": "01 面對滑輪機站立，雙手握住直桿或繩索，手臂伸直，身體微前傾。\n\n02 緩慢讓把手回升，控制背部張力，感受到背闊肌的拉伸與舒張。\n\n03 感覺背闊肌收縮發力，保持手臂伸直（或微彎固定），將把手向下拉至大腿處。",

  "上斜啞鈴划船": "01 俯臥在上斜長凳上（約 30-45 度），雙手持啞鈴自然垂下，掌心相對。\n\n02 緩慢控制啞鈴下降，延伸肩胛骨，感受中背部肌群的深度舒張。\n\n03 感覺背肌收縮發力，帶動手肘向後上方拉起啞鈴，專注於肩胛骨向中線靠攏的擠壓感受。",

  // 肩部 (Shoulders)
  "坐姿啞鈴肩推": "01 坐姿或站立，背部挺直，雙手持啞鈴舉至耳朵兩側高度，掌心朝前。\n\n02 緩慢下降啞鈴，手肘保持與地面垂直，感受到肩部三角肌的舒張。\n\n03 感覺三角肌收縮發力，將啞鈴垂直向上推起，注意手肘不完全鎖死。",

  "站姿槓鈴肩推": "01 雙手略寬於肩握槓，將槓鈴置於上胸鎖骨處，挺胸收腹，背部挺直。\n\n02 緩慢控制槓鈴下降至起始位置，頭部微後仰避開軌道，感受肩膀的舒張。\n\n03 感覺三角肌強力收縮，將槓鈴垂直向上推過頭頂。",

  "阿諾肩推": "01 坐在靠背凳上，雙手持啞鈴置於胸前，掌心朝向自己（起始姿勢）。\n\n02 緩慢下降並旋轉啞鈴回到胸前，控制旋轉過程，感受肩部多角度的舒張。\n\n03 感覺三角肌收縮，推起啞鈴的同時旋轉手腕，使掌心轉向前方並推至頂點。",

  "器械肩推": "01 坐穩並握住手把，調整座椅使把手位於肩膀高度，背部緊貼靠墊。\n\n02 緩慢放回重量，感受握把向下移動時肩部肌肉的延伸與舒張。\n\n03 感覺三角肌收縮，用力將握把向上推起，維持動作軌跡穩定。",

  "史密斯肩推": "01 將長凳置於史密斯機下，調整好位置，雙手握穩槓鈴後解鎖。\n\n02 沿著固定軌道緩慢降下槓鈴至下巴位置，控制速度感受肩部的受壓與舒張。\n\n03 感覺三角肌發力收縮，將槓鈴順著軌道推回上方。",

  "啞鈴側平舉": "01 雙手各持一啞鈴垂於身體兩側，手肘微彎，身體稍微前傾。\n\n02 緩慢控制啞鈴向下降，保持三角肌張力不流失，感受到中三角肌的舒張。\n\n03 感覺中三角肌收縮發力，將啞鈴向兩側抬起至與肩膀齊平的高度。",

  "繩索單邊側平舉": "01 單手握住滑輪把手，身體微傾，另一手支撐機器以穩定中心。\n\n02 緩慢將手臂帶回身體前方，控制繩索拉力，感受到單側三角肌的持續舒張。\n\n03 感覺中三角肌收縮，帶動手臂向側面拉起把手，維持平滑的弧線路徑。",

  "器械側平舉": "01 調整機器，將前臂或手肘靠在墊片上，握緊把手並維持身體挺直。\n\n02 控制重量緩慢回放，保持肌肉緊繃感，感受三角肌中束的拉伸與舒張。\n\n03 感覺中三角肌收縮，用力將墊片向上方平舉，直到上臂與肩膀水平。",

  "啞鈴前平舉": "01 雙手各持一啞鈴垂於大腿前方，背部挺直，核心收緊。\n\n02 緩慢放下啞鈴回到起始位置，控制下降節奏，感受前三角肌的舒張。\n\n03 感覺前三角肌收縮，將啞鈴向前上方舉起至眼睛高度，保持手肘固定。",

  "蝴蝶機反向飛鳥": "01 面向機器坐，胸口貼緊靠墊，雙手握住把手，手臂維持與地面平行。\n\n02 緩慢讓把手向前方併攏回位，控制重量速度，感受後三角肌的延伸與舒張。\n\n03 感覺後三角肌收縮，將把手向身體後方兩側拉開，擠壓後肩部。",

  "繩索面拉": "01 雙手握住繩索把手，向後退一步使繩索繃緊，手臂向前伸直，稍微挺胸。\n\n02 緩慢讓繩索拉回前方，控制背部與肩後的張力，感受到後三角肌的舒張。\n\n03 感覺後三角肌與上背肌群收縮，將繩索拉向臉部方向，手肘向外張開。",

  "CABLE 肩內旋": "01 準備姿勢：將滑輪調整至手肘水平高度，身體側對滑輪機，手肘彎曲約 90 度並貼近身體，前臂起始位置朝外握住把手。\n\n02 執行方式：保持手肘貼近身體，以肩關節為軸心帶動前臂向身體內側旋轉，穩定控制速度，完成後緩慢回到起始位置。\n\n03 注意事項與肌群：主要訓練肩胛下肌等肩部內旋肌群。保持軀幹穩定，切勿轉身或甩動借力；手肘全程不可離開身體，使用平穩可控重量避免肩部不適。",

  "CABLE肩內旋": "01 準備姿勢：將滑輪調整至手肘水平高度，身體側對滑輪機，手肘彎曲約 90 度並貼近身體，前臂起始位置朝外握住把手。\n\n02 執行方式：保持手肘貼近身體，以肩關節為軸心帶動前臂向身體內側旋轉，穩定控制速度，完成後緩慢回到起始位置。\n\n03 注意事項與肌群：主要訓練肩胛下肌等肩部內旋肌群。保持軀幹穩定，切勿轉身或甩動借力；手肘全程不可離開身體，使用平穩可控重量避免肩部不適。",

  "俯身啞鈴反向飛鳥": "01 準備姿勢：將滑輪調整至手肘水平高度，身體側對滑輪機，手肘彎曲約 90 度並貼近身體，前臂起始位置朝外握住把手。\n\n02 執行方式：保持手肘貼近身體，以肩關節為軸心帶動前臂向身體內側旋轉，穩定控制速度，完成後緩慢回到起始位置。\n\n03 注意事項與肌群：主要訓練肩胛下肌等肩部內旋肌群。保持軀幹穩定，切勿轉身或甩動借力；手肘全程不可離開身體，使用平穩可控重量避免肩部不適。",

  // 腿部 (Legs)
  "槓鈴深蹲": "01 槓鈴架於上背後三角肌及斜方肌上，雙腳與肩同寬，核心收緊並維持背部平直。\n\n02 緩慢下蹲，控制重心於腳掌中央，直到大腿與地面平行或略低，感受臀部與大腿肌群的舒張。\n\n03 感覺腿部肌群收縮發力，腳掌踩穩地面，將身體向上推回起始位置。",

  "啞鈴高腳杯蹲": "01 雙手捧住啞鈴一端置於胸前，雙腳目標設定正確路徑，挺胸。\n\n02 保持背部挺直，緩慢下降臀部進行深蹲，感受到股四頭肌與臀大肌的舒張。\n\n03 感覺腿部收縮，利用下肢力量垂直推起身體，回到站立姿勢。",

  "上斜器械腿推": "01 斜躺於座墊，雙腳踩在踏板中央與肩同寬，解鎖安全把手後伸直雙腿但不鎖死膝蓋。\n\n02 緩慢彎曲手肘下降身體，直到感受胸肌下緣有明顯的牽拉感與舒張。\n\n03 感覺胸肌下緣收縮發力，將身體撐回起始位置，過程保持肩部穩定。",

  "水平器械腿推": "01 坐在機器上並將雙腳平放於踏板，與肩同寬。\n\n02 用力推開踏板直到雙腿伸直，注意膝蓋不鎖死。\n\n03 緩慢控制重量回放，感受股四頭肌的受力與舒張。",

  "槓鈴臀推": "01 坐地靠在長凳邊緣，將槓鈴置於髖部上方（可使用護墊）。\n\n02 呼氣並收縮臀肌，將髖部向上推起直至大腿與軀幹呈水平。\n\n03 緩慢下降回到起始位置，專注於臀大肌發力。",

  "保加利亞啞鈴分腿蹲": "01 一腳向後跨置於長凳，另一腳在前踩地支撐，雙手各持一啞鈴垂於身體兩側。\n\n02 緩慢下降身體，保持重心在支撐腳腳跟，感受臀部肌群的深度舒張與牽拉。\n\n03 感覺臀部與大腿收縮，用力蹬地將身體撐起，回到起始位置。",

  "哈克深蹲": "01 背部貼緊靠墊，肩部抵住護墊，雙腳踩在踏板適當位置並解鎖安全栓。\n\n02 沿著固定軌道緩慢下蹲，控制下降節奏，感受股四頭肌極致的拉伸與舒張。\n\n03 感覺大腿前側收縮，用力蹬起踏板回到高位，專注於股四頭肌的飽滿感受。",

  "俯臥腿後勾": "01 俯臥於機器上，腳踝後方抵住滾輪墊，雙手握緊把手以穩定上半身。\n\n02 緩慢伸直雙腿，控制重量回放，感受到腿後腱肌群的拉長與舒張。\n\n03 感覺腿後肌群收縮，用力將滾輪勾向臀部方向，並在頂點稍作停頓擠壓。",

  "坐姿腿後勾": "01 坐在機器上，背部貼緊靠墊，腿後方抵住邊緣，腳踝後方放置於滾輪墊上。\n\n02 緩慢放鬆雙腿讓重量上升，控制動作路徑，感受到腿後肌群的穩定舒張。\n\n03 感覺腿後肌群強力收縮，將滾輪向下勾起，專注於大腿後側的收縮感。",

  "器械站姿提踵": "01 站立於提踵機，腳掌前緣踩在踏板，肩膀抵住護墊，腳跟自然懸空。\n\n02 緩慢放低腳跟至低於踏板平面，感受小腿肌群（腓腸肌）的深度舒張。\n\n03 感覺小腿肌群收縮發力，用力墊起腳尖至最高點，頂峰擠壓小腿肌肉。",

  "相撲硬舉": "01 雙腳寬於肩站立，腳尖外展，背部平直俯身，雙手在雙腿內側握住槓鈴。\n\n02 緩慢控制槓鈴沿著腿部下滑，臀部後推，感受到內收肌群與臀部的張力與舒張。\n\n03 感覺臀部與內收肌群收縮，腳掌強力蹬地，將槓鈴垂直拉起至完全站直。",

  "器械腿外展": "01 坐在機器上，背部貼齊靠背，膝蓋外側抵住護墊，雙手握穩把手維持穩定。\n\n02 緩慢讓雙腿併攏，控制重量回彈速度，感受臀中肌與臀外側肌群的舒張。\n\n03 感覺臀部外側收縮發力，將雙腿向兩側張開，頂峰時強力擠壓臀肌。",

  "器械腿內收": "01 坐在機器上，雙腿張開並將膝蓋內側抵住護墊，挺胸收腹維持姿勢。\n\n02 緩慢讓雙腿張開，控制負重回收節奏，感受到大腿內側肌群的拉伸與舒張。\n\n03 感覺大腿內收肌群收縮，用力將雙腿向中心併攏擠壓，專注於內側發力。",

  "六角槓硬舉": "01 站在六角槓中央，下蹲握住兩側把手，保持背部平直與核心極度緊鎖。\n\n02 緩慢控制重量下降，臀部後推，感受到下肢肌群與後側鏈的受力與舒張。\n\n03 感覺腿部強力收縮，垂直向上蹬地站起，利用六角槓穩定的重心專注發力。",

  // 手臂 (Arms)
  "槓鈴彎舉": "01 雙腳與肩同寬站立，雙手以略寬於肩的距離反握槓鈴（掌心朝前），挺胸收腹，手肘微靠於身體兩側。\n\n02 緩慢放下槓鈴回到起始位置，控制下降速度，感受到二頭肌的延伸與舒張。\n\n03 感覺二頭肌收縮發力，帶動手肘彎曲將槓鈴向上劃弧線舉起，頂峰時擠壓肌肉。",

  "槓鈴反向彎舉": "01 雙手以正握（掌心朝下）方式握住槓鈴，雙臂自然垂於體前，維持肩部穩定。\n\n02 緩慢放下槓鈴，控制肌肉伸展的路徑，感受到前臂伸肌與二頭肌外側的舒張。\n\n03 感覺前臂與二頭肌收縮，將槓鈴向上彎舉，此動作能加強前臂線條與二頭肌厚度。",

  "啞鈴交替彎舉": "01 雙手各持一啞鈴垂於體側，掌心朝向大腿，身體挺直不晃動。\n\n02 緩慢下放啞鈴，控制單側肌肉受力，感受二頭肌在旋轉回位的過程中的舒張。\n\n03 單臂二頭肌收縮，向上彎舉的同時轉動手腕（使掌心朝上），交替進行以專注於單側擠壓。",

  "站姿啞鈴錘式彎舉": "01 雙手握住啞鈴，掌心始終保持相對（對掌位），手肘固定在身體兩側。\n\n02 緩慢控制啞鈴下降，維持大拇指朝上的姿勢，感受肱橈肌與二頭肌長頭的舒張。\n\n03 感覺側邊肌群收縮，像揮動錘子般將啞鈴向上舉起，專注於增強手臂側面厚度。",

  "牧師椅彎舉": "01 坐在牧師椅上，將雙臂後側平貼於斜墊，雙手握住槓鈴或啞鈴，腋下卡緊墊子邊緣。\n\n02 緩慢伸展手臂，控制重量向下移動，直到手臂接近伸直，感受二頭肌下端的強烈舒張。\n\n03 感覺二頭肌孤立收縮，利用二頭肌力量將重量拉向肩部，避免身體借力晃動。",

  "繩索下壓": "01 面對滑輪機，雙手握住繩索把手，手肘夾緊肋骨兩側，前臂與地面平行。\n\n02 緩慢讓把手回升到胸部高度，控制配重片不相撞，感受三頭肌的拉長與舒張。\n\n03 感覺三頭肌收縮發力，用力將繩索向下壓至手臂伸直，並在底部向兩側拉開以加強擠壓。",

  "窄握槓鈴臥推": "01 平躺於長凳，雙手以窄於肩寬（約與胸同寬）的距離握槓，肩胛骨收攏並挺胸。\n\n02 緩慢彎曲手肘下降槓鈴至下胸位置，保持手肘貼近身體，感受三頭肌的受壓與舒張。\n\n03 感覺三頭肌收縮發力，將槓鈴垂直向上推起，專注於手臂後側的推力感受。",

  "碎顱者": "01 平躺於長凳，雙手握住槓鈴舉至胸部正上方，手臂與地面垂直。\n\n02 保持上臂不動，僅移動前臂，將槓鈴緩慢降至額頭上方，感受到三頭肌長頭的深度舒張。\n\n03 感覺三頭肌收縮發力，將槓鈴推回到起始的垂直位置，注意手肘不完全鎖死。",

  "啞鈴頸後臂屈伸": "01 坐姿或站立，雙手合抱一隻啞鈴舉過頭頂，手臂伸直貼近耳側。\n\n02 緩慢控制啞鈴降至頸後，維持上臂穩定，感受到三頭肌內側與長頭的極限舒張。\n\n03 感覺三頭肌收縮，將啞鈴垂直向上推舉至手臂完全伸直。",

  "CABLE 直桿彎舉": "01 準備姿勢：將滑輪調至較低位置，安裝直桿把手，雙手握住直桿，手肘靠近身體，站穩並保持軀幹穩定。\n\n02 執行方式：保持上臂相對固定，以手肘屈曲帶動直桿向上彎舉，收縮二頭肌，再控制重量緩慢回到起始位置。\n\n03 注意事項：避免身體後仰、甩動或聳肩借力，手肘不要大幅前後移動，使用可控制的重量。",

  "CABLE直桿彎舉": "01 準備姿勢：將滑輪調至較低位置，安裝直桿把手，雙手握住直桿，手肘靠近身體，站穩並保持軀幹穩定。\n\n02 執行方式：保持上臂相對固定，以手肘屈曲帶動直桿向上彎舉，收縮二頭肌，再控制重量緩慢回到起始位置。\n\n03 注意事項：避免身體後仰、甩動或聳肩借力，手肘不要大幅前後移動，使用可控制的重量。",

  "CABLE 直槓彎舉": "01 準備姿勢：將滑輪調至較低位置，安裝直桿把手，雙手握住直桿，手肘靠近身體，站穩並保持軀幹穩定。\n\n02 執行方式：保持上臂相對固定，以手肘屈曲帶動直桿向上彎舉，收縮二頭肌，再控制重量緩慢回到起始位置。\n\n03 注意事項：避免身體後仰、甩動或聳肩借力，手肘不要大幅前後移動，使用可控制的重量。",

  "cable直槓彎舉": "01 準備姿勢：將滑輪調至較低位置，安裝直桿把手，雙手握住直桿，手肘靠近身體，站穩並保持軀幹穩定。\n\n02 執行方式：保持上臂相對固定，以手肘屈曲帶動直桿向上彎舉，收縮二頭肌，再控制重量緩慢回到起始位置。\n\n03 注意事項：避免身體後仰、甩動或聳肩借力，手肘不要大幅前後移動，使用可控制的重量。",

  "器械牧師彎舉": "01 坐在機器上，調整座椅高度使腋下貼合墊子，雙手握住把手，手肘與軸心齊平。\n\n02 緩慢放回把手，控制重量下降的節奏，感受二頭肌在固定軌道上的完整舒張。\n\n03 感覺二頭肌孤立收縮，將把手向上拉起，專注於動作頂點的肌肉峰值擠壓。",

  "坐姿上斜啞鈴二頭彎舉": "01 將長凳調整至上斜角度（約 45-60 度），雙手各持啞鈴坐下，背部緊貼凳面，雙臂自然下垂。\n\n02 保持上臂固定，緩慢將啞鈴向上彎舉，同時旋轉手腕使掌心朝上，感受二頭肌長頭的強烈收縮。\n\n03 緩慢控制啞鈴下降回到起始位置，感受二頭肌在拉伸狀態下的受力與舒張。",

  "坐姿啞鈴錘式彎舉": "01 坐在長凳上，背部挺直，雙手各持一啞鈴垂於體側，掌心相對（對掌位）。\n\n02 保持上臂固定，像揮動錘子般將啞鈴向上舉起，直到啞鈴接近肩部位置。\n\n03 緩慢控制啞鈴下降回到起始位置，專注於肱橈肌與二頭肌長頭的發力。",
  
  "器械三頭下壓": "01 準備姿勢：坐在器械椅上，調整適當座椅高度，雙手握住兩側握把，背部靠緊靠墊，手肘靠近身體，坐穩並保持軀幹穩定。\n\n02 執行方式：保持上臂相對固定，以手肘伸展將把手向下推，強力收縮三頭肌，稍作停頓後控制重量緩慢回到起始位置。\n\n03 注意事項：避免聳肩借力或靠身體下壓帶動重量，手肘不要過度外張，手肘伸展到底時避免過度鎖死以保護手肘關節。",

  "站姿繩索錘式彎舉": "01 面對滑輪機站立，雙手握住繩索把手，掌心相對，手肘固定在身體兩側。\n\n02 保持背部挺直，利用二頭肌與前臂力量將繩索向上拉起，直到手部接近肩膀。\n\n03 緩慢控制重量回放，感受肌肉在拉伸狀態下的張力，專注於手臂側面線條。",

  "單臂滑輪三頭下壓": "01 面對滑輪機站立，單手握住把手，手肘夾緊肋骨，另一手可輔助穩定身體。\n\n02 緩慢讓把手回升，控制肌肉受力，感受到三頭肌的延伸與舒張。\n\n03 感覺三頭肌收縮發力，用力將把手向下壓至手臂伸直，專注於單側肌肉的孤立收縮感。",

  "反手直桿下壓": "01 雙手反握（掌心朝上）直桿，手肘夾緊身體兩側，維持穩定站姿。\n\n02 緩慢讓直桿隨繩索回升，控制手臂張力，感受到三頭肌的拉長與舒張。\n\n03 感覺三頭肌收縮，強力將直桿向下壓至手臂完全伸直，專注於三頭肌內側的收縮感。",

  "CABLE 繩索過頭臂屈伸": "01 準備姿勢：將滑輪調至適當高度並安裝繩索把手，背對滑輪機，雙手握住繩索舉過頭頂，手肘彎曲，保持軀幹微前傾並站穩。\n\n02 執行方式：保持上臂相對固定且靠近頭部兩側，以手肘伸展將繩索向前上方伸展，頂峰時可微向兩側分開以強化三頭肌收縮，再控制重量緩慢回到起始位置。\n\n03 注意事項：保持核心收緊，避免過度挺腰拱背或甩動身體借力，手肘不要大幅向外擴張，使用適當重量避免肩關節或肘關節不適。",

  "CABLE繩索過頭臂屈伸": "01 準備姿勢：將滑輪調至適當高度並安裝繩索把手，背對滑輪機，雙手握住繩索舉過頭頂，手肘彎曲，保持軀幹微前傾並站穩。\n\n02 執行方式：保持上臂相對固定且靠近頭部兩側，以手肘伸展將繩索向前上方伸展，頂峰時可微向兩側分開以強化三頭肌收縮，再控制重量緩慢回到起始位置。\n\n03 注意事項：保持核心收緊，避免過度挺腰拱背或甩動身體借力，手肘不要大幅向外擴張，使用適當重量避免肩關節或肘關節不適。",

  "CABLE 直槓過頭臂屈伸": "01 準備姿勢：將滑輪調至適當高度並安裝繩索把手，背對滑輪機，雙手握住繩索舉過頭頂，手肘彎曲，保持軀幹微前傾並站穩。\n\n02 執行方式：保持上臂相對固定且靠近頭部兩側，以手肘伸展將繩索向前上方伸展，頂峰時可微向兩側分開以強化三頭肌收縮，再控制重量緩慢回到起始位置。\n\n03 注意事項：保持核心收緊，避免過度挺腰拱背或甩動身體借力，手肘不要大幅向外擴張，使用適當重量避免肩關節或肘關節不適。",

  "cable直槓過頭臂屈伸": "01 準備姿勢：將滑輪調至適當高度並安裝繩索把手，背對滑輪機，雙手握住繩索舉過頭頂，手肘彎曲，保持軀幹微前傾並站穩。\n\n02 執行方式：保持上臂相對固定且靠近頭部兩側，以手肘伸展將繩索向前上方伸展，頂峰時可微向兩側分開以強化三頭肌收縮，再控制重量緩慢回到起始位置。\n\n03 注意事項：保持核心收緊，避免過度挺腰拱背或甩動身體借力，手肘不要大幅向外擴張，使用適當重量避免肩關節或肘關節不適。",

  // 核心 (Core) - 已更新
  "仰臥起坐": "01 平躺於地或墊子上，雙腿彎曲且腳掌踩地，手部輕扶耳後或交叉於胸前。\n\n02 緩慢將上半身向後放下，控制下降節奏，感受到腹部肌群受力與舒張。\n\n03 感覺腹肌收縮發力，將軀幹向上捲起至接近膝蓋，專注於腹部摺疊感。",

  "羅馬椅抬腿": "01 雙臂支撐在羅馬椅扶手上，背部貼緊靠墊，雙腿自然下垂並核心收緊。\n\n02 緩慢控制雙腿下降回到起始位置，控制重心不晃動，感受下腹肌群的舒張。\n\n03 感覺腹肌（尤其是下腹）收縮，用力將雙腿抬起至與地面平行或更高。",

  "棒式": "01 以手肘及腳尖支撐身體，前臂平放，身體從頭到腳跟呈一直線，核心極度緊鎖。\n\n02 維持靜態支撐，感受重力對身體的牽引，深層核心肌群穩定地對抗並舒張（維持長度張力）。\n\n03 持續感覺核心肌群強力收縮，將腹部與臀部緊扣，專注於維持全身的穩定度。",

  "俄羅斯轉體": "01 坐在墊上，膝蓋微彎且腳跟微離開地面，上半身微後傾，雙手於胸前併攏。\n\n02 緩慢將軀幹轉向一側，控制動作軌跡，感受側腹（腹斜肌）的牽拉與舒張。\n\n03 感覺側腹肌群收縮，用力將身體轉向另一側，過程中保持下半身穩定不晃動。",

  "健腹輪": "01 跪在墊上，雙手握住健腹輪手把置於肩膀正下方，維持腰背平直。\n\n02 控制健腹輪緩慢向前推，身體隨之延伸至極限，感受到腹部肌群強烈的受壓與舒張。\n\n03 感覺腹肌強力收縮，用力將健腹輪拉回至起始位置，注意過程中不塌腰。",

  "器械捲腹": "01 坐在機器上並握住把手，背部緊貼靠墊，雙腳固定在下方擋板。\n\n02 緩慢放回把手，控制重量移動，感受腹部肌群在阻力下的完全舒張。\n\n03 感覺腹肌收縮，帶動上半身向前捲曲，專注於擠壓腹部肌肉。",

  "懸垂抬腿": "01 雙手握住單槓垂懸，身體放鬆但核心維持張力，穩定軀幹避免擺盪。\n\n02 緩慢將雙腿降回垂直位置，控制下落速度，感受腹部肌群由下而上的舒張。\n\n03 感覺腹肌收縮發力，帶動骨盆向上翻轉，將雙腿抬起至水平位置。",

  "登山者": "01 呈高位平板支撐姿勢，手掌撐地且手臂伸直，核心與臀部維持高度穩定。\n\n02 緩慢將單腿伸回起始位置，控制身體不上下晃動，感受核心的穩定與舒張。\n\n03 感覺腹肌收縮，迅速但有控制地將單邊膝蓋向胸部方向帶動，交替進行。",

  "側棒式": "01 側臥並以單手肘支撐，另一手置於腰間，身體側向呈一直線，側面核心收緊。\n\n02 維持支撐姿勢，感受側腹肌群對抗重力的持續舒張與張力。\n\n03 感覺側腹（腹斜肌）強力收縮，將髖部持續推離地面，確保身體不向下塌陷。",

  "cable跪姿捲腹": "01 跪在滑輪機前，雙手握住繩索並置於耳側，身體微前傾，背部微拱。\n\n02 緩慢讓滑輪拉力帶動軀幹向上回位，控制肌肉拉長速度，感受腹肌的舒張。\n\n03 感覺腹肌強力收縮，用力將手肘向膝蓋方向拉近，在底部深壓腹部。",

  "CABLE跪姿捲腹": "01 跪在滑輪機前，雙手握住繩索並置於耳側，身體微前傾，背部微拱。\n\n02 緩慢讓滑輪拉力帶動軀幹向上回位，控制肌肉拉長速度，感受腹肌的舒張。\n\n03 感覺腹肌強力收縮，用力將手肘向膝蓋方向拉近，在底部深壓腹部。",

  "CABLE 跪姿捲腹": "01 跪在滑輪機前，雙手握住繩索並置於耳側，身體微前傾，背部微拱。\n\n02 緩慢讓滑輪拉力帶動軀幹向上回位，控制肌肉拉長速度，感受腹肌的舒張。\n\n03 感覺腹肌強力收縮，用力將手肘向膝蓋方向拉近，在底部深壓腹部。",

  "下斜捲腹": "01 躺在下斜凳上，雙腳勾住護擋固定身體，手部輕扶頭部兩側。\n\n02 緩慢將上半身向後下降，對抗重力控制節節，感受到腹部肌群深度的舒張。\n\n03 感覺腹肌收縮，將胸部向腿部方向捲起，專注於腹部上端的擠壓感受。",

  "cable單側捲腹": "01 側面面向滑輪機並握住把手，單手或雙手握把，維持站姿且核心鎖定。\n\n02 緩慢控制滑輪回收，讓軀幹向滑輪方向微側彎，感受另一側腹斜肌的舒張。\n\n03 感覺側腹肌群收縮，將軀幹向反方向下拉捲曲，強化腰側線條。",

  "CABLE單側捲腹": "01 側面面向滑輪機並握住把手，單手或雙手握把，維持站姿且核心鎖定。\n\n02 緩慢控制滑輪回收，讓軀幹向滑輪方向微側彎，感受另一側腹斜肌的舒張。\n\n03 感覺側腹肌群收縮，將軀幹向反方向下拉捲曲，強化腰側線條。",

  "CABLE 單側捲腹": "01 側面面向滑輪機並握住把手，單手或雙手握把，維持站姿且核心鎖定。\n\n02 緩慢控制滑輪回收，讓軀幹向滑輪方向微側彎，感受另一側腹斜肌的舒張。\n\n03 感覺側腹肌群收縮，將軀幹向反方向下拉捲曲，強化腰側線條。"
};

export const getExerciseMethod = (name: string): string => {
  const cleanName = (name || '').trim();
  const resolvedName = EXERCISE_MEDIA_ALIASES[cleanName] || cleanName;
  const method = EXERCISE_METHODS[cleanName] || EXERCISE_METHODS[resolvedName] || "01 準備起始姿勢並確保脊椎中立穩定核心。調整負重與器械高度，確保身體重心穩固且安全。\n\n02 按照標準生理運動路徑執行動作。發力時呼氣，還原時吸氣. 專注於目標肌群的收縮感，而非僅是移動重量。\n\n03 全程控制離心還原速度，維持肌肉張力不流失. 結束後平穩放下重量，確保不對關節造成衝擊性的傷害。";
  return method
    .replace(/\b01\b/g, "1")
    .replace(/\b02\b/g, "2")
    .replace(/\b03\b/g, "3");
};

export const calculateMuscleActivation = (history: WorkoutSession[]): Record<MuscleGroup, number> => {
  const last7Days = Date.now() - (7 * 24 * 60 * 60 * 1000);
  const recentSessions = history.filter(s => s.startTime > last7Days);
  const scores: Record<MuscleGroup, number> = {
    chest: 0, back: 0, quads: 0, hamstrings: 0, shoulders: 0, arms: 0, core: 0, glutes: 0, fullbody: 0
  };
  recentSessions.forEach(session => {
    session.exercises.forEach(ex => {
      const setCount = ex.sets.length; 
      if (scores[ex.muscleGroup] !== undefined) {
        scores[ex.muscleGroup] += setCount;
      }
    });
  });
  const maxFreq = Math.max(...Object.values(scores), 1);
  Object.keys(scores).forEach(key => {
    const k = key as MuscleGroup;
    scores[k] = Math.min(100, Math.round((scores[k] / maxFreq) * 100));
  });
  return scores;
};
