import React, { useContext, useEffect, useState } from 'react';
import { ChevronRight, Plus, Utensils } from 'lucide-react';
import { AppContext } from '../App';
import { FoodItem } from '../types';
import { calculateSuggestedCalories } from '../utils/fitnessMath';
import { foodDateKey, MEAL_ROWS, MealKey, readFoodLogs } from '../utils/foodLog';
import { MealLogSheet } from './MealLogSheet';

const MEAL_MARK = {
  breakfast: '🍔',
  lunch: '☀️',
  dinner: '🍌',
  snack: '🍓'
} as const;

export const TodayMealsCard: React.FC<{ onOpenDiet: () => void }> = ({ onOpenDiet }) => {
  const context = useContext(AppContext);
  const dateKey = foodDateKey();
  const [logs, setLogs] = useState<FoodItem[]>(() => readFoodLogs(dateKey));
  const [meal, setMeal] = useState<MealKey | null>(null);

  useEffect(() => {
    const reload = () => setLogs(readFoodLogs(dateKey));
    window.addEventListener('ironlog-food-updated', reload);
    return () => window.removeEventListener('ironlog-food-updated', reload);
  }, [dateKey]);

  const total = logs.reduce((sum, item) => sum + (item.calories || 0), 0);
  const latest = context?.bodyMetrics?.[0];
  const goal = context?.goal;
  const target = latest && latest.weight > 0 && latest.height > 0 && latest.age > 0 && goal
    ? calculateSuggestedCalories(latest.weight, latest.height, latest.age, latest.gender, goal.type, goal.activityLevel, goal.targetWeight, goal.targetWeeks)
    : 0;
  const progress = target > 0 ? Math.min(100, (total / target) * 100) : 0;

  return (
    <section className="bg-white rounded-[18px] px-4 pt-3.5 pb-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <button type="button" onClick={onOpenDiet} className="w-full flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[17px] font-semibold text-slate-900">
          <Utensils className="w-4 h-4 text-[#FF9F0A]" />
          飲食
        </span>
        <ChevronRight className="w-5 h-5 text-slate-300" />
      </button>
      <div className="mt-2 text-[28px] font-semibold tracking-tight text-slate-900 tabular-nums leading-none">
        {total}<span className="text-[15px] font-normal text-slate-400 ml-1">kcal</span>
      </div>
      <div className="mt-2.5 h-1.5 rounded-full bg-[#E5E5EA] overflow-hidden">
        <div className="h-full rounded-full bg-[#CCFF00]" style={{ width: `${progress}%` }} />
      </div>
      <div className="grid grid-cols-4 gap-2 mt-3">
        {MEAL_ROWS.map(row => (
          <button
            key={row.key}
            type="button"
            onClick={() => setMeal(row.key)}
            className="rounded-[14px] border border-dashed border-slate-200 px-1 pt-3 pb-2 flex flex-col items-center"
            aria-label={`新增${row.label}`}
          >
            <span className="relative h-10 w-12 flex items-center justify-center">
              <span className="absolute left-0 top-1 w-5 h-5 rounded-full bg-[#3A3A3C] text-white flex items-center justify-center">
                <Plus className="w-3 h-3 stroke-[3]" />
              </span>
              <span className="text-[26px] leading-none ml-2">{MEAL_MARK[row.key]}</span>
            </span>
            <span className="mt-1 text-[13px] text-slate-500">{row.label}</span>
          </button>
        ))}
      </div>
      {meal && <MealLogSheet meal={meal} dateKey={dateKey} onClose={() => setMeal(null)} />}
    </section>
  );
};
