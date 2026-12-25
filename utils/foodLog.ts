import { FoodItem } from '../types';

export const MEAL_ROWS = [
  { key: 'breakfast', label: '早餐' },
  { key: 'lunch', label: '午餐' },
  { key: 'dinner', label: '晚餐' },
  { key: 'snack', label: '點心' }
] as const;

export type MealKey = typeof MEAL_ROWS[number]['key'];

export const foodDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const readFoodLogs = (dateKey: string): FoodItem[] => {
  try {
    const saved = localStorage.getItem(`ironlog_food_logs_${dateKey}`);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const appendFoodLog = (dateKey: string, item: FoodItem) => {
  const next = [item, ...readFoodLogs(dateKey)];
  localStorage.setItem(`ironlog_food_logs_${dateKey}`, JSON.stringify(next));
  try {
    const saved = localStorage.getItem('ironlog_diet_recorded_dates');
    const dates: string[] = saved ? JSON.parse(saved) : [];
    if (!dates.includes(dateKey)) {
      dates.push(dateKey);
      localStorage.setItem('ironlog_diet_recorded_dates', JSON.stringify(dates));
    }
  } catch {}
  window.dispatchEvent(new Event('ironlog-food-updated'));
  return next;
};

export const mealCalories = (logs: FoodItem[], meal: MealKey) =>
  logs
    .filter(item => (item.mealType || 'snack') === meal)
    .reduce((sum, item) => sum + (item.calories || 0), 0);

export const readRecentFoods = (limit = 12): FoodItem[] => {
  const seen = new Set<string>();
  const items: FoodItem[] = [];
  for (let offset = 0; offset < 21 && items.length < limit; offset += 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    for (const item of readFoodLogs(foodDateKey(date))) {
      const key = `${item.name}-${item.calories}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      if (items.length >= limit) break;
    }
  }
  return items;
};
