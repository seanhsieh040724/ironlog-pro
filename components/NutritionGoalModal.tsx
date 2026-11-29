import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calculator, Check, RotateCcw, Target, X } from 'lucide-react';
import { BodyMetric, UserGoal } from '../types';
import {
  ACTIVITY_LEVEL_OPTIONS,
  calculateTDEE,
  calculateSuggestedCalories,
  calculateMacros,
  calculateMacroPercentages,
  estimateWeeksToTargetWeight
} from '../utils/fitnessMath';

interface NutritionGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  latestMetric: BodyMetric;
  goal: UserGoal;
  onSave: (updatedMetric: BodyMetric, updatedGoal: UserGoal) => void;
}

export const NutritionGoalModal: React.FC<NutritionGoalModalProps> = ({
  isOpen,
  onClose,
  latestMetric,
  goal,
  onSave
}) => {
  const [gender, setGender] = useState<'male' | 'female'>(latestMetric.gender || 'male');
  const [weight, setWeight] = useState<number>(latestMetric.weight || 75);
  const [height, setHeight] = useState<number>(latestMetric.height || 178);
  const [age, setAge] = useState<number>(latestMetric.age || 26);
  const [goalType, setGoalType] = useState<'cut' | 'maintain' | 'bulk'>(goal.type || 'maintain');
  const [targetWeight, setTargetWeight] = useState<number>(goal.targetWeight || latestMetric.weight || 75);
  const [targetWeeks, setTargetWeeks] = useState<number | ''>(goal.targetWeeks || '');
  const [activityLevel, setActivityLevel] = useState<1.2 | 1.375 | 1.55 | 1.725 | 1.9>(
    (goal.activityLevel as 1.2 | 1.375 | 1.55 | 1.725 | 1.9) || 1.55
  );

  const [useCustomRatios, setUseCustomRatios] = useState<boolean>(
    Boolean(goal.proteinRatio && goal.carbRatio && goal.fatRatio)
  );
  const [proteinRatio, setProteinRatio] = useState<number>(goal.proteinRatio || 30);
  const [carbRatio, setCarbRatio] = useState<number>(goal.carbRatio || 45);
  const [fatRatio, setFatRatio] = useState<number>(goal.fatRatio || 25);

  useEffect(() => {
    if (!isOpen) return;
    setGender(latestMetric.gender || 'male');
    setWeight(latestMetric.weight || 75);
    setHeight(latestMetric.height || 178);
    setAge(latestMetric.age || 26);
    setGoalType(goal.type || 'maintain');
    setTargetWeight(goal.targetWeight || latestMetric.weight || 75);
    setTargetWeeks(goal.targetWeeks || '');
    setActivityLevel((goal.activityLevel as 1.2 | 1.375 | 1.55 | 1.725 | 1.9) || 1.55);
    const hasCustom = Boolean(goal.proteinRatio && goal.carbRatio && goal.fatRatio);
    setUseCustomRatios(hasCustom);
    setProteinRatio(goal.proteinRatio || 30);
    setCarbRatio(goal.carbRatio || 45);
    setFatRatio(goal.fatRatio || 25);
  }, [isOpen, latestMetric, goal]);

  const preview = useMemo(() => {
    const w = weight > 0 ? weight : 70;
    const h = height > 0 ? height : 175;
    const a = age > 0 ? age : 26;
    const weeksNum = typeof targetWeeks === 'number' && targetWeeks > 0 ? targetWeeks : undefined;

    const tdee = calculateTDEE(w, h, a, gender, activityLevel);
    const calories = calculateSuggestedCalories(
      w,
      h,
      a,
      gender,
      goalType,
      activityLevel,
      targetWeight,
      weeksNum
    );
    const custom = useCustomRatios
      ? { protein: proteinRatio, carbs: carbRatio, fats: fatRatio }
      : undefined;
    const macros = calculateMacros(calories, w, goalType, custom);
    const percentages = calculateMacroPercentages(macros.protein, macros.carbs, macros.fats);
    const estWeeks = estimateWeeksToTargetWeight(w, targetWeight, tdee, calories);

    return { tdee, calories, macros, percentages, estWeeks };
  }, [
    weight,
    height,
    age,
    gender,
    goalType,
    activityLevel,
    targetWeight,
    targetWeeks,
    useCustomRatios,
    proteinRatio,
    carbRatio,
    fatRatio
  ]);

  const customRatioSum = proteinRatio + carbRatio + fatRatio;

  const handleSave = () => {
    const safeWeight = weight > 0 ? weight : 75;
    const updatedMetric: BodyMetric = {
      id: crypto.randomUUID(),
      date: Date.now(),
      weight: safeWeight,
      height: height > 0 ? height : 178,
      age: age > 0 ? age : 26,
      gender
    };

    const updatedGoal: UserGoal = {
      ...goal,
      type: goalType,
      startWeight: goal.startWeight || safeWeight,
      targetWeight: goalType === 'maintain' ? safeWeight : (targetWeight > 0 ? targetWeight : safeWeight),
      activityLevel,
      targetWeeks: typeof targetWeeks === 'number' && targetWeeks > 0 ? targetWeeks : undefined,
      proteinRatio: useCustomRatios && proteinRatio > 0 ? proteinRatio : undefined,
      carbRatio: useCustomRatios && carbRatio > 0 ? carbRatio : undefined,
      fatRatio: useCustomRatios && fatRatio > 0 ? fatRatio : undefined
    };

    onSave(updatedMetric, updatedGoal);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/50 z-[1000] flex items-end sm:items-center justify-center backdrop-blur-sm"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[32px] sm:rounded-[32px] w-full max-w-md max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-black/5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#CCFF00] border border-black/10 flex items-center justify-center text-black">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">營養與 TDEE 目標設定</h3>
                  <p className="text-[11px] font-medium text-slate-500">飲食分析與個人設定同步計算</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                aria-label="關閉營養目標設定"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* 即時計算摘要卡 */}
              <div className="bg-slate-900 text-white rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-semibold">每日目標熱量</span>
                  <span className="text-[#CCFF00] font-bold">預估 TDEE {preview.tdee} kcal</span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-black tabular-nums">{preview.calories}</span>
                  <span className="text-xs font-bold text-slate-400">千卡 / 日</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="bg-white/10 rounded-xl py-2 px-1">
                    <div className="text-[10px] text-slate-300">蛋白質</div>
                    <div className="text-sm font-black tabular-nums">{preview.macros.protein}g</div>
                    <div className="text-[10px] text-[#CCFF00] font-bold">{preview.percentages.protein}%</div>
                  </div>
                  <div className="bg-white/10 rounded-xl py-2 px-1">
                    <div className="text-[10px] text-slate-300">碳水</div>
                    <div className="text-sm font-black tabular-nums">{preview.macros.carbs}g</div>
                    <div className="text-[10px] text-[#CCFF00] font-bold">{preview.percentages.carbs}%</div>
                  </div>
                  <div className="bg-white/10 rounded-xl py-2 px-1">
                    <div className="text-[10px] text-slate-300">脂肪</div>
                    <div className="text-sm font-black tabular-nums">{preview.macros.fats}g</div>
                    <div className="text-[10px] text-[#CCFF00] font-bold">{preview.percentages.fats}%</div>
                  </div>
                </div>
                {preview.estWeeks && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300 pt-1">
                    <Target className="w-3.5 h-3.5 text-[#CCFF00] shrink-0" />
                    <span>依目前攝取差額估算，達成目標體重約需 {preview.estWeeks} 週</span>
                  </div>
                )}
              </div>

              {/* 基本生理資料 */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700">生理數據</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  {([
                    { id: 'male', label: '男性' },
                    { id: 'female', label: '女性' }
                  ] as const).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGender(g.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition-all ${
                        gender === g.id
                          ? 'bg-[#CCFF00] text-black border-black/20'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">目前體重 (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={weight || ''}
                      onChange={(e) => setWeight(Number(e.target.value))}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 text-center font-bold text-slate-900 text-sm outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#3F6212] block mb-1">目標體重 (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={targetWeight || ''}
                      onChange={(e) => setTargetWeight(Number(e.target.value))}
                      className="w-full min-h-[44px] bg-[#CCFF00]/15 border border-[#3F6212]/30 rounded-xl px-3 text-center font-black text-slate-900 text-sm outline-none focus:border-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">身高 (cm)</label>
                    <input
                      type="number"
                      value={height || ''}
                      onChange={(e) => setHeight(Number(e.target.value))}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-2 text-center font-bold text-slate-900 text-sm outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">年齡 (歲)</label>
                    <input
                      type="number"
                      value={age || ''}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-2 text-center font-bold text-slate-900 text-sm outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">預計週數</label>
                    <input
                      type="number"
                      min={1}
                      max={104}
                      placeholder="自動"
                      value={targetWeeks}
                      onChange={(e) => setTargetWeeks(e.target.value ? Number(e.target.value) : '')}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-2 text-center font-bold text-slate-900 text-sm outline-none focus:border-black"
                    />
                  </div>
                </div>
              </div>

              {/* 體態目標 */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">體態目標</h4>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { val: 'cut', label: '減脂' },
                    { val: 'maintain', label: '維持' },
                    { val: 'bulk', label: '增肌' }
                  ] as const).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setGoalType(opt.val)}
                      className={`min-h-[44px] rounded-xl font-bold text-xs border transition-all ${
                        goalType === opt.val
                          ? 'bg-[#CCFF00] text-black border-black/20'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 日常活動量 */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">日常活動量（依平常生活型態選擇）</h4>
                <div className="space-y-1.5">
                  {ACTIVITY_LEVEL_OPTIONS.map((opt) => {
                    const selected = activityLevel === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setActivityLevel(opt.val)}
                        className={`w-full p-3 rounded-xl text-left border flex items-center justify-between gap-2.5 transition-all ${
                          selected
                            ? 'bg-[#CCFF00]/20 border-[#3F6212]/40 text-black'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{opt.desc}</div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#3F6212] shrink-0 stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 巨量營養素比例模式 */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700">三大營養素計算方式</h4>
                  {useCustomRatios && (
                    <button
                      type="button"
                      onClick={() => setUseCustomRatios(false)}
                      className="text-[11px] font-bold text-[#3F6212] flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" /> 改回體重公式預設
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUseCustomRatios(false)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border transition-all ${
                      !useCustomRatios
                        ? 'bg-black text-white border-black'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    體重公式預設（推薦）
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseCustomRatios(true)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border transition-all ${
                      useCustomRatios
                        ? 'bg-black text-white border-black'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    自訂熱量百分比
                  </button>
                </div>

                {useCustomRatios ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="text-center">
                        <label className="text-[11px] font-bold text-rose-600 block mb-1">蛋白質 %</label>
                        <input
                          type="number"
                          min={10}
                          max={60}
                          value={proteinRatio || ''}
                          onChange={(e) => setProteinRatio(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl text-center font-bold text-slate-900 text-sm outline-none focus:border-rose-400"
                        />
                      </div>
                      <div className="text-center">
                        <label className="text-[11px] font-bold text-amber-600 block mb-1">碳水 %</label>
                        <input
                          type="number"
                          min={5}
                          max={75}
                          value={carbRatio || ''}
                          onChange={(e) => setCarbRatio(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl text-center font-bold text-slate-900 text-sm outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="text-center">
                        <label className="text-[11px] font-bold text-sky-600 block mb-1">脂肪 %</label>
                        <input
                          type="number"
                          min={10}
                          max={60}
                          value={fatRatio || ''}
                          onChange={(e) => setFatRatio(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl text-center font-bold text-slate-900 text-sm outline-none focus:border-sky-400"
                        />
                      </div>
                    </div>
                    {customRatioSum !== 100 && (
                      <p className="text-[11px] text-amber-700 font-semibold text-center">
                        目前總和為 {customRatioSum}%，儲存時會自動依比例換算為 100%
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100 leading-relaxed">
                    蛋白質固定依體重 × 2g 計算，脂肪佔 {goalType === 'cut' ? '20%' : '25%'}，剩餘熱量分配給碳水化合物，並自動換算正確百分比。
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 pt-3 border-t border-black/5 flex gap-3 shrink-0 safe-bottom-sheet">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-sm transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-[1.6] min-h-[48px] bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black rounded-2xl text-sm shadow-sm border border-black/10 transition-all"
              >
                套用並同步目標
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
