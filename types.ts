export type MuscleGroup = 'chest' | 'back' | 'quads' | 'hamstrings' | 'shoulders' | 'arms' | 'core' | 'glutes' | 'fullbody';

export interface SetEntry {
  id: string;
  weight: number;
  reps: number;
  completed: boolean;
}

export interface ExerciseEntry {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  sets: SetEntry[];
  gifUrl?: string; // 新增：示範動畫連結
}

export interface Exercise {
  id: string;
  name: string;
  weight: number;
  sets: number;
  reps: number;
  timestamp: number;
}

export interface WorkoutSession {
  id: string;
  startTime: number;
  isActive?: boolean; // 是否已正式開始本次訓練（開始 → 新增動作 → 結束）
  timerStartedAt?: number | null; // 點擊「開始」或「繼續」時的時間戳記（暫停或未開始時為 null）
  timerAccumulatedMs?: number; // 暫停時已累積之毫秒數
  timerStatus?: 'idle' | 'running' | 'paused'; // 運動計時器狀態
  endTime?: number;
  title: string;
  exercises: ExerciseEntry[];
  totalVolume?: number;
}

export interface RoutineTemplate {
  id: string;
  name: string;
  exercises: (Omit<ExerciseEntry, 'id' | 'sets'> & { 
    id: string;
    defaultSets: number; 
    defaultReps: number; 
    defaultWeight: number; 
  })[];
}

export interface BodyMetric {
  id: string;
  date: number;
  weight: number;
  height: number;
  age: number;
  gender: 'male' | 'female';
  bodyFat?: number;
  muscleMass?: number;
}

export interface UserGoal {
  type: 'bulk' | 'cut' | 'maintain';
  targetWeight: number;
  startWeight: number;
  targetWeeks?: number;
  activityLevel: 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
  proteinRatio?: number;
  carbRatio?: number;
  fatRatio?: number;
  dietaryPlan?: string;
}

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  timestamp: number;
  dateKey?: string;
  isAiAnalyzed?: boolean;
  addedToDaily?: boolean;
  notes?: string;
}

export interface Achievement {
  id: string;
  type: 'PR_BREAK' | 'STREAK' | 'VOLUME';
  title: string;
  date: number;
  exerciseName?: string;
}

export type AppTab = 'routines' | 'history' | 'workout' | 'diet' | 'community' | 'settings' | 'achievements' | 'profile';

export type SubscriptionStatus = 
  | 'inactive'
  | 'active'
  | 'pending'
  | 'expired'
  | 'revoked'
  | 'unknown';

export interface StoreKitProduct {
  id: string;
  displayName: string;
  description: string;
  displayPrice: string;
  price: number;
  currencyCode: string;
  subscriptionPeriod?: {
    unit: 'day' | 'week' | 'month' | 'year';
    value: number;
  };
}

export interface EntitlementInfo {
  isPro: boolean;
  status: SubscriptionStatus;
  productId: string | null;
  expirationDate: number | null;
  willAutoRenew: boolean;
  isSandbox?: boolean;
  originalPurchaseDate?: number | null;
}

export interface PurchaseResult {
  success: boolean;
  entitlement?: EntitlementInfo;
  userCancelled?: boolean;
  error?: string;
}

export interface RestoreResult {
  success: boolean;
  entitlement?: EntitlementInfo;
  error?: string;
}

declare global {
  interface Window {
    webkit?: {
      messageHandlers?: {
        notificationHandler?: {
          postMessage: (message: any) => void;
        };
        storeKitHandler?: {
          postMessage: (message: any) => void;
        };
        authHandler?: {
          postMessage: (message: any) => void;
        };
      };
    };
    __IRONLOG_STOREKIT_CALLBACK__?: (payload: any) => void;
  }
}
