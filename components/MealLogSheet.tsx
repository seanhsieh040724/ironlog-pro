import React, { useContext, useRef, useState } from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { AppContext } from '../App';
import { FoodItem } from '../types';
import { analyzeFoodImage, analyzeFoodText, parseFoodAnalysisResult, sanitizeFoodAnalysisText } from '../services/aiService';
import { useEntitlement } from '../services/storeKitBridge';
import { appendFoodLog, MEAL_ROWS, MealKey, readRecentFoods } from '../utils/foodLog';
import { ProPaywall } from './ProPaywall';

interface MealLogSheetProps {
  meal: MealKey;
  dateKey: string;
  onClose: () => void;
  onAdded?: (item: FoodItem) => void;
}

export const MealLogSheet: React.FC<MealLogSheetProps> = ({ meal, dateKey, onClose, onAdded }) => {
  const context = useContext(AppContext);
  const entitlement = useEntitlement();
  const scanRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'text' | 'scan' | 'load'>('text');
  const [manual, setManual] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [resultText, setResultText] = useState('');
  const [showPaywall, setShowPaywall] = useState(false);
  const mealLabel = MEAL_ROWS.find(row => row.key === meal)?.label || '餐點';
  const parsed = resultText ? parseFoodAnalysisResult(resultText) : null;
  const recent = readRecentFoods();

  const requirePro = () => {
    if (entitlement.isPro) return true;
    setShowPaywall(true);
    return false;
  };

  const saveItem = (item: FoodItem) => {
    appendFoodLog(dateKey, item);
    onAdded?.(item);
    context?.showToast(`已加入${mealLabel}「${item.name}」`, 'success');
    onClose();
  };

  const runAnalysis = async (work: () => Promise<string>) => {
    if (!requirePro()) return;
    setBusy(true);
    setResultText('');
    const raw = await work();
    setResultText(sanitizeFoodAnalysisText(raw));
    setBusy(false);
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    await runAnalysis(() => analyzeFoodImage(dataUrl));
  };

  const addResult = () => {
    if (!parsed?.isValid) {
      context?.showToast('還沒有辨識出熱量，請再試一次', 'error');
      return;
    }
    saveItem({
      id: crypto.randomUUID(),
      name: parsed.name || text.trim() || 'AI 辨識食物',
      calories: parsed.calories,
      protein: parsed.protein,
      carbs: parsed.carbs,
      fat: parsed.fat,
      mealType: meal,
      timestamp: Date.now(),
      dateKey,
      isAiAnalyzed: true,
      addedToDaily: true
    });
  };

  const canRecord = manual
    ? Boolean(manualName.trim() && Number(manualCalories) > 0)
    : tab === 'text'
      ? Boolean(text.trim())
      : Boolean(parsed?.isValid);

  return (
    <div className="fixed inset-0 z-[1800] bg-white flex justify-center">
      <div className="w-full max-w-md h-[100dvh] flex flex-col">
        <div className="shrink-0 px-2 pt-[max(10px,env(safe-area-inset-top))] pb-2 flex items-center">
          <button type="button" onClick={onClose} className="w-10 h-10 flex items-center justify-center" aria-label="返回">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h2 className="flex-1 text-center text-[17px] font-semibold text-slate-900">{mealLabel}</h2>
          <button type="button" onClick={() => setManual(true)} className="px-2 text-[15px] text-[#3F6212]">+ 手動新增</button>
        </div>

        {manual ? (
          <div className="px-5 pt-4 space-y-3">
            <input value={manualName} onChange={event => setManualName(event.target.value)} placeholder="食物名稱" className="w-full h-12 border-b border-slate-200 text-[17px] outline-none" />
            <input value={manualCalories} onChange={event => setManualCalories(event.target.value)} placeholder="熱量 kcal" inputMode="decimal" className="w-full h-12 border-b border-slate-200 text-[17px] outline-none" />
          </div>
        ) : (
          <>
            <div className="px-4 flex items-center gap-5 border-b border-slate-100">
              {([
                ['text', 'AI 文字'],
                ['scan', 'AI 掃描'],
                ['load', '載入']
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTab(key);
                    setResultText('');
                    if (key === 'scan') scanRef.current?.click();
                  }}
                  className={`h-11 text-[15px] ${tab === key ? 'text-slate-900 border-b-2 border-slate-900' : 'text-slate-400'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'text' && !resultText && (
              <textarea
                value={text}
                onChange={event => setText(event.target.value)}
                placeholder="例如：雞胸肉沙拉 200 克，雞蛋 1 個，鮭魚排 1 份"
                className="flex-1 px-5 pt-4 text-[17px] leading-relaxed outline-none resize-none placeholder:text-slate-300"
              />
            )}

            {tab === 'scan' && !resultText && !busy && (
              <button type="button" onClick={() => scanRef.current?.click()} className="flex-1 text-[15px] text-slate-400">
                點一下拍照或選擇餐點照片
              </button>
            )}

            {tab === 'load' && !resultText && (
              <div className="flex-1 overflow-y-auto px-5">
                {recent.length === 0 ? (
                  <p className="pt-6 text-[15px] text-slate-400">還沒有可以載入的飲食紀錄</p>
                ) : recent.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => saveItem({ ...item, id: crypto.randomUUID(), mealType: meal, timestamp: Date.now(), dateKey })}
                    className="w-full py-3 border-b border-slate-100 flex items-center justify-between text-left"
                  >
                    <span className="text-[16px] text-slate-900">{item.name}</span>
                    <span className="text-[14px] text-slate-400 tabular-nums">{item.calories} kcal</span>
                  </button>
                ))}
              </div>
            )}

            {busy && (
              <div className="flex-1 flex items-center justify-center gap-2 text-[15px] text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                正在估算份量
              </div>
            )}

            {resultText && (
              <div className="flex-1 px-5 pt-4">
                {parsed?.isValid ? (
                  <div>
                    <div className="text-[20px] font-semibold text-slate-900">{parsed.name || '辨識結果'}</div>
                    <div className="text-[17px] mt-1 tabular-nums">{parsed.calories} kcal</div>
                    <div className="text-[13px] text-slate-500 mt-1">蛋白 {parsed.protein}g · 碳水 {parsed.carbs}g · 脂肪 {parsed.fat}g</div>
                  </div>
                ) : (
                  <p className="text-[15px] text-slate-600 leading-relaxed">{resultText}</p>
                )}
              </div>
            )}
          </>
        )}

        <div className="px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            disabled={busy || (!manual && tab === 'load') || !canRecord}
            onClick={() => {
              if (manual) {
                saveItem({
                  id: crypto.randomUUID(),
                  name: manualName.trim(),
                  calories: Number(manualCalories),
                  protein: 0,
                  carbs: 0,
                  fat: 0,
                  mealType: meal,
                  timestamp: Date.now(),
                  dateKey
                });
                return;
              }
              if (resultText) {
                addResult();
                return;
              }
              if (tab === 'text') runAnalysis(() => analyzeFoodText(text.trim()));
            }}
            className={`w-full h-12 rounded-[12px] text-[16px] font-semibold ${canRecord && !busy ? 'bg-[#CCFF00] text-black' : 'bg-[#E5E5EA] text-slate-400'}`}
          >
            記錄
          </button>
        </div>

        <input ref={scanRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={event => { onFile(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle="AI 飲食辨識"
        featureDescription="升級耶巴蒂 Pro 後，可用文字或掃描估算這餐吃了多少。"
      />
    </div>
  );
};
