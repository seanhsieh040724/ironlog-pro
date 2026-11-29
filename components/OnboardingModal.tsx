import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, Check, Dumbbell, Flame, Sparkles, Target, X } from 'lucide-react';
import { BodyMetric, UserGoal } from '../types';
import {
  ACTIVITY_LEVEL_OPTIONS,
  calculateTDEE,
  calculateSuggestedCalories,
  calculateMacros,
  calculateMacroPercentages,
  estimateWeeksToTargetWeight
} from '../utils/fitnessMath';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: (metric: BodyMetric, goal: UserGoal, startFirstWorkout: boolean) => void;
  onSkip: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onComplete,
  onSkip
}) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState<number>(26);
  const [height, setHeight] = useState<number>(175);
  const [weight, setWeight] = useState<number>(72);
  const [targetWeight, setTargetWeight] = useState<number>(68);
  const [goalType, setGoalType] = useState<'cut' | 'maintain' | 'bulk'>('cut');
  const [activityLevel, setActivityLevel] = useState<1.2 | 1.375 | 1.55 | 1.725 | 1.9>(1.375);

  const previewStats = useMemo(() => {
    const safeWeight = weight > 0 ? weight : 70;
    const safeHeight = height > 0 ? height : 175;
    const safeAge = age > 0 ? age : 26;
    const tdee = calculateTDEE(safeWeight, safeHeight, safeAge, gender, activityLevel);
    const calories = calculateSuggestedCalories(
      safeWeight,
      safeHeight,
      safeAge,
      gender,
      goalType,
      activityLevel,
      targetWeight
    );
    const macros = calculateMacros(calories, safeWeight, goalType);
    const pcts = calculateMacroPercentages(macros.protein, macros.carbs, macros.fats);
    const estimatedWeeks = estimateWeeksToTargetWeight(safeWeight, targetWeight, tdee, calories);
    return { tdee, calories, macros, pcts, estimatedWeeks };
  }, [weight, height, age, gender, goalType, activityLevel, targetWeight]);

  const handleFinish = (startFirstWorkout: boolean) => {
    const safeWeight = weight > 0 ? weight : 70;
    const safeTarget = goalType === 'maintain' ? safeWeight : (targetWeight > 0 ? targetWeight : safeWeight);
    const metric: BodyMetric = {
      id: crypto.randomUUID(),
      date: Date.now(),
      weight: safeWeight,
      height: height > 0 ? height : 175,
      age: age > 0 ? age : 26,
      gender
    };
    const userGoal: UserGoal = {
      type: goalType,
      startWeight: safeWeight,
      targetWeight: safeTarget,
      activityLevel
    };
    onComplete(metric, userGoal, startFirstWorkout);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1100] bg-white flex flex-col max-w-md mx-auto overflow-hidden"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))'
      }}
    >
      {/* 頂部進度條與跳過按鈕 */}
      <div className="px-5 pt-2 pb-3 flex items-center justify-between gap-3 shrink-0">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep((step - 1) as 0 | 1 | 2 | 3)}
            className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800 active:scale-95 transition-all"
            aria-label="返回上一步"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
        ) : (
          <div className="w-11" />
        )}

        <div className="flex items-center gap-1.5 flex-1 justify-center">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === step
                  ? 'w-7 bg-black'
                  : idx < step
                    ? 'w-4 bg-[#CCFF00] border border-black/15'
                    : 'w-2.5 bg-slate-200'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="h-11 px-3 text-xs font-bold text-slate-500 hover:text-black rounded-xl transition-colors"
        >
          稍後設定
        </button>
      </div>

      {/* 步驟主內容區 */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-0"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-7 pt-4"
            >
              <div className="w-16 h-16 rounded-3xl bg-[#CCFF00] border border-black/10 flex items-center justify-center shadow-sm">
                <Dumbbell className="w-8 h-8 text-black stroke-[2.5]" />
              </div>

              <div className="space-y-3">
                <span className="inline-block text-xs font-bold text-[#3F6212] bg-[#CCFF00]/30 px-3 py-1 rounded-full">
                  歡迎使用 IronLog Pro
                </span>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">
                  把每一次重量與飲食，<br />變成看得見的進步
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  只要 30 秒設定基本身體數據與目標，我們會為你計算每日熱量與蛋白質建議，並立刻準備好你的第一場訓練。
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {[
                  { icon: Dumbbell, title: '快速記錄每一組', desc: '內建 90+ 動作影片示範、重量微調與不遮擋休息計時器' },
                  { icon: Flame, title: '個人化營養目標', desc: '根據日常活動量與體重目標，自動對齊每日熱量與巨量營養素' },
                  { icon: Sparkles, title: '本機優先保護隱私', desc: '所有訓練與飲食紀錄優先保存在你的裝置本機，安心掌控資料' }
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-50 border border-black/5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-black/5 flex items-center justify-center shrink-0 text-black shadow-xs">
                      <item.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6 pt-2"
            >
              <div>
                <span className="text-xs font-bold text-[#3F6212]">步驟 1 / 3</span>
                <h2 className="text-2xl font-black text-slate-900 mt-1">基本身體數據</h2>
                <p className="text-xs text-slate-500 mt-1">用於計算基礎代謝率（BMR）與每日蛋白質建議量。</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-2">生理性別</label>
                  <div className="grid grid-cols-2 gap-3">
                    {([
                      { id: 'male', label: '男性' },
                      { id: 'female', label: '女性' }
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGender(opt.id)}
                        className={`min-h-[48px] rounded-2xl font-bold text-sm border transition-all ${
                          gender === opt.id
                            ? 'bg-[#CCFF00] text-black border-black/20 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200">
                    <label className="text-xs font-bold text-slate-600 block mb-1">年齡（歲）</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={age || ''}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full bg-transparent text-2xl font-black text-slate-900 outline-none"
                    />
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200">
                    <label className="text-xs font-bold text-slate-600 block mb-1">身高（cm）</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={height || ''}
                      onChange={(e) => setHeight(Number(e.target.value))}
                      className="w-full bg-transparent text-2xl font-black text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200">
                    <label className="text-xs font-bold text-slate-600 block mb-1">目前體重（kg）</label>
                    <input
                      type="number"
                      step="0.1"
                      inputMode="decimal"
                      value={weight || ''}
                      onChange={(e) => setWeight(Number(e.target.value))}
                      className="w-full bg-transparent text-2xl font-black text-slate-900 outline-none"
                    />
                  </div>
                  <div className="bg-[#CCFF00]/15 rounded-2xl p-3.5 border border-[#3F6212]/25">
                    <label className="text-xs font-bold text-[#3F6212] block mb-1">目標體重（kg）</label>
                    <input
                      type="number"
                      step="0.1"
                      inputMode="decimal"
                      value={targetWeight || ''}
                      onChange={(e) => setTargetWeight(Number(e.target.value))}
                      className="w-full bg-transparent text-2xl font-black text-slate-900 outline-none"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6 pt-2"
            >
              <div>
                <span className="text-xs font-bold text-[#3F6212]">步驟 2 / 3</span>
                <h2 className="text-2xl font-black text-slate-900 mt-1">目標與日常活動量</h2>
                <p className="text-xs text-slate-500 mt-1">請依平常一週的生活型態與走動量選擇，結果會更貼近真實消耗。</p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">主要體態目標</label>
                <div className="grid grid-cols-3 gap-2.5">
                  {([
                    { id: 'cut', label: '減脂', sub: '溫和赤字' },
                    { id: 'maintain', label: '維持', sub: '體態平衡' },
                    { id: 'bulk', label: '增肌', sub: '乾淨盈餘' }
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setGoalType(opt.id);
                        if (opt.id === 'maintain') setTargetWeight(weight);
                      }}
                      className={`p-3 rounded-2xl border text-center transition-all ${
                        goalType === opt.id
                          ? 'bg-[#CCFF00] text-black border-black/20 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <div className="text-sm font-black">{opt.label}</div>
                      <div className="text-[11px] font-medium opacity-75 mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">平常生活與活動量</label>
                <div className="space-y-2">
                  {ACTIVITY_LEVEL_OPTIONS.map((opt) => {
                    const selected = activityLevel === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setActivityLevel(opt.val)}
                        className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                          selected
                            ? 'bg-[#CCFF00]/20 border-[#3F6212]/40 text-black'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900">{opt.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5 leading-snug">{opt.desc}</div>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            selected ? 'bg-black text-[#CCFF00]' : 'border border-slate-300'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-5 pt-2"
            >
              <div>
                <span className="text-xs font-bold text-[#3F6212]">步驟 3 / 3</span>
                <h2 className="text-2xl font-black text-slate-900 mt-1">你的專屬每日目標</h2>
                <p className="text-xs text-slate-500 mt-1">之後隨時可以在「我的」或「飲食分析」中微調。</p>
              </div>

              <div className="bg-slate-900 text-white rounded-[28px] p-6 space-y-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400">建議每日攝取熱量</span>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#CCFF00] text-black">
                    TDEE {previewStats.tdee} kcal
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-black tracking-tight tabular-nums">{previewStats.calories}</span>
                  <span className="text-sm font-bold text-slate-400">kcal / 日</span>
                </div>
                {previewStats.estimatedWeeks && (
                  <div className="flex items-center gap-2 text-xs text-[#CCFF00] font-semibold pt-1">
                    <Target className="w-4 h-4 shrink-0" />
                    <span>
                      從 {weight} kg 到 {targetWeight} kg，預估約 {previewStats.estimatedWeeks} 週達成
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-black/5 text-center">
                  <span className="text-xs font-bold text-rose-600 block">蛋白質</span>
                  <span className="text-xl font-black text-slate-900 block mt-1 tabular-nums">
                    {previewStats.macros.protein}g
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    佔比 {previewStats.pcts.protein}%
                  </span>
                </div>
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-black/5 text-center">
                  <span className="text-xs font-bold text-amber-600 block">碳水</span>
                  <span className="text-xl font-black text-slate-900 block mt-1 tabular-nums">
                    {previewStats.macros.carbs}g
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    佔比 {previewStats.pcts.carbs}%
                  </span>
                </div>
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-black/5 text-center">
                  <span className="text-xs font-bold text-sky-600 block">脂肪</span>
                  <span className="text-xl font-black text-slate-900 block mt-1 tabular-nums">
                    {previewStats.macros.fats}g
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    佔比 {previewStats.pcts.fats}%
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed px-2">
                蛋白質依體重 × 2g 估算（健身族群建議值），比例百分比由實際克數熱量（4 / 4 / 9 kcal）自動換算。
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部主按鈕區 */}
      <div className="px-6 pt-3 shrink-0 space-y-2.5">
        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((step + 1) as 0 | 1 | 2 | 3)}
            className="w-full min-h-[52px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-base flex items-center justify-center gap-2 shadow-sm border border-black/10 transition-all"
          >
            <span>{step === 0 ? '開始快速設定' : '下一步'}</span>
            <ArrowRight className="w-5 h-5 stroke-[2.5]" />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => handleFinish(true)}
              className="w-full min-h-[52px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-base flex items-center justify-center gap-2 shadow-sm border border-black/10 transition-all"
            >
              <Dumbbell className="w-5 h-5 stroke-[2.5]" />
              <span>完成設定，立即開始第一次訓練</span>
            </button>
            <button
              type="button"
              onClick={() => handleFinish(false)}
              className="w-full min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors"
            >
              先進入首頁看看
            </button>
          </>
        )}
      </div>
    </div>
  );
};
