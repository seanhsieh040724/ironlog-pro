import React, { useState, useEffect, createContext, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import { WorkoutView, resetWorkoutScrollPosition } from './components/WorkoutView';
import { RoutineView } from './components/RoutineView';
import { HistoryView } from './components/HistoryView';
import { DietView } from './components/DietView';
import { CoachView } from './components/CoachView';
import { SettingsView } from './components/SettingsView';
import { RestTimer } from './components/RestTimer';
import { CalendarStrip } from './components/CalendarStrip';
import { WorkoutSummaryModal } from './components/WorkoutSummaryModal';
import { AchievementsView } from './components/AchievementsView';
import { OnboardingModal } from './components/OnboardingModal';
import { NutritionGoalModal } from './components/NutritionGoalModal';
import { AppTab, WorkoutSession, BodyMetric, UserGoal, RoutineTemplate, ExerciseEntry } from './types';
import { Dumbbell, History, LayoutGrid, Apple, User, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isSameDay } from 'date-fns';
import { ContainerStyle, lightTheme } from './themeStyles';
import { isNativeStoreKitAvailable, getCurrentEntitlements } from './utils/storeKit';
import { triggerHapticSuccess } from './utils/feedback';

const ACTIVE_SESSION_STORAGE_KEY = 'ironlog_active_session_v1';
const ONBOARDING_COMPLETED_KEY = 'ironlog_onboarding_completed_v1';

const createIdleSession = (): WorkoutSession => ({
  id: crypto.randomUUID(),
  startTime: Date.now(),
  isActive: false,
  timerStartedAt: null,
  timerAccumulatedMs: 0,
  timerStatus: 'idle',
  title: `${format(new Date(), 'MM/dd')} 訓練`,
  exercises: []
});

export interface AppContextType {
  history: WorkoutSession[];
  setHistory: React.Dispatch<React.SetStateAction<WorkoutSession[]>>;
  bodyMetrics: BodyMetric[];
  setBodyMetrics: React.Dispatch<React.SetStateAction<BodyMetric[]>>;
  goal: UserGoal;
  setGoal: React.Dispatch<React.SetStateAction<UserGoal>>;
  customRoutines: RoutineTemplate[];
  setCustomRoutines: React.Dispatch<React.SetStateAction<RoutineTemplate[]>>;
  currentSession: WorkoutSession | null;
  triggerRestTimer: (seconds?: number) => void;
  navigateTab: (tab: AppTab) => void;
  startWorkout: (options?: { title?: string; exercises?: ExerciseEntry[]; openTab?: boolean }) => void;
  startRoutineWorkout: (template: RoutineTemplate) => void;
  requestFinishWorkout: () => void;
  discardWorkout: () => void;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
  openNutritionModal: () => void;
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('workout');
  const [history, setHistory] = useState<WorkoutSession[]>([]);
  const [currentSession, setCurrentSession] = useState<WorkoutSession | null>(null);
  const [pendingSummarySession, setPendingSummarySession] = useState<WorkoutSession | null>(null);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>([]);
  const [goal, setGoal] = useState<UserGoal>({
    type: 'maintain',
    targetWeight: 0,
    startWeight: 0,
    activityLevel: 1.55
  });
  const [customRoutines, setCustomRoutines] = useState<RoutineTemplate[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isLoaded, setIsLoaded] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showUnifiedNutritionModal, setShowUnifiedNutritionModal] = useState(false);

  const [restTimer, setRestTimer] = useState({ active: false, seconds: 90 });
  const [toast, setToast] = useState<{ id: number; message: string; type: 'info' | 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const mainRef = useRef<HTMLElement | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const resetScrollToTop = useCallback((smooth = false) => {
    if (mainRef.current) {
      if (smooth) {
        mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        mainRef.current.scrollTop = 0;
      }
    }
    if (smooth) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo(0, 0);
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
  }, []);

  useLayoutEffect(() => {
    resetWorkoutScrollPosition();
    resetScrollToTop(false);

    const f1 = requestAnimationFrame(() => {
      resetScrollToTop(false);
      const f2 = requestAnimationFrame(() => {
        resetScrollToTop(false);
      });
      return () => cancelAnimationFrame(f2);
    });

    const timer = setTimeout(() => {
      resetScrollToTop(false);
    }, 220);

    return () => {
      cancelAnimationFrame(f1);
      clearTimeout(timer);
    };
  }, [activeTab, resetScrollToTop]);

  const handleTabClick = useCallback((tab: AppTab) => {
    if (tab === activeTab) {
      resetWorkoutScrollPosition();
      resetScrollToTop(true);
    } else {
      resetWorkoutScrollPosition();
      resetScrollToTop(false);
      setActiveTab(tab);
    }
  }, [activeTab, resetScrollToTop]);

  useEffect(() => {
    const splashTimer = setTimeout(() => {
      setShowSplash(false);
    }, 1400);

    let parsedHistory: WorkoutSession[] = [];
    let parsedMetrics: BodyMetric[] = [];

    try {
      const savedHistory = localStorage.getItem('ironlog_v3_history');
      if (savedHistory) {
        parsedHistory = JSON.parse(savedHistory);
        setHistory(parsedHistory);
      }
    } catch (e) {
      console.warn('Failed to parse saved history', e);
    }

    try {
      const savedMetrics = localStorage.getItem('ironlog_v3_metrics');
      if (savedMetrics) {
        parsedMetrics = JSON.parse(savedMetrics);
        setBodyMetrics(parsedMetrics);
      }
    } catch (e) {
      console.warn('Failed to parse saved metrics', e);
    }

    try {
      const savedGoal = localStorage.getItem('ironlog_v3_goal');
      if (savedGoal) setGoal(JSON.parse(savedGoal));
    } catch (e) {
      console.warn('Failed to parse saved goal', e);
    }

    try {
      const savedRoutines = localStorage.getItem('ironlog_v3_routines');
      if (savedRoutines) setCustomRoutines(JSON.parse(savedRoutines));
    } catch (e) {
      console.warn('Failed to parse saved routines', e);
    }

    // 恢復未結束之訓練工作階段，避免重新整理後遺失紀錄
    try {
      const savedActive = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (savedActive) {
        const parsed: WorkoutSession = JSON.parse(savedActive);
        if (parsed && parsed.id && (parsed.isActive || (parsed.exercises && parsed.exercises.length > 0))) {
          setCurrentSession(parsed);
        } else {
          setCurrentSession(createIdleSession());
        }
      } else {
        setCurrentSession(createIdleSession());
      }
    } catch {
      setCurrentSession(createIdleSession());
    }

    // 僅對全新使用者顯示首次引導，不干擾已有歷史資料的老用戶
    const hasCompletedOnboarding = localStorage.getItem(ONBOARDING_COMPLETED_KEY) === '1';
    if (!hasCompletedOnboarding) {
      if (parsedHistory.length > 0 || parsedMetrics.length > 0) {
        localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
      } else {
        setShowOnboarding(true);
      }
    }

    if (isNativeStoreKitAvailable()) {
      getCurrentEntitlements().catch((err) => {
        console.warn('[StoreKit] Failed to initialize entitlements on startup:', err);
      });
    }

    setIsLoaded(true);

    return () => clearTimeout(splashTimer);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem('ironlog_v3_history', JSON.stringify(history));
      } catch (e) {
        console.error('Failed to persist history', e);
      }
    }
  }, [history, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem('ironlog_v3_routines', JSON.stringify(customRoutines));
      } catch (e) {
        console.error('Failed to persist routines', e);
      }
    }
  }, [customRoutines, isLoaded]);

  // 持續保存進行中的訓練草稿
  useEffect(() => {
    if (!isLoaded || !currentSession) return;
    try {
      if (currentSession.isActive || currentSession.exercises.length > 0) {
        localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(currentSession));
      } else {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch (e) {
      console.error('Failed to persist active session', e);
    }
  }, [currentSession, isLoaded]);

  const triggerRestTimer = useCallback((seconds: number = 90) => {
    setRestTimer({ active: true, seconds });
  }, []);

  const startWorkout = useCallback((options?: { title?: string; exercises?: ExerciseEntry[]; openTab?: boolean }) => {
    const now = Date.now();
    setCurrentSession((prev) => {
      // 若已有進行中且未指定覆寫動作的訓練，直接延續現有工作階段避免重複建立
      if (prev?.isActive && (!options?.exercises || options.exercises.length === 0)) {
        if (prev.timerStatus === 'idle') {
          return { ...prev, timerStatus: 'running', timerStartedAt: now };
        }
        return prev;
      }

      const nextExercises = options?.exercises && options.exercises.length > 0
        ? options.exercises
        : (prev?.exercises || []);

      return {
        id: prev?.isActive ? prev.id : crypto.randomUUID(),
        startTime: prev?.isActive ? prev.startTime : now,
        isActive: true,
        timerStartedAt: now,
        timerAccumulatedMs: prev?.isActive ? (prev.timerAccumulatedMs || 0) : 0,
        timerStatus: 'running',
        title: options?.title || prev?.title || `${format(new Date(), 'MM/dd')} 訓練`,
        exercises: nextExercises
      };
    });

    if (options?.openTab !== false) {
      setActiveTab('workout');
    }
    triggerHapticSuccess();
  }, []);

  const startRoutineWorkout = useCallback((template: RoutineTemplate) => {
    const now = Date.now();
    const mappedExercises: ExerciseEntry[] = template.exercises.map((te) => ({
      id: crypto.randomUUID(),
      name: te.name,
      muscleGroup: te.muscleGroup,
      sets: Array.from({ length: te.defaultSets || 4 }).map((_, idx) => ({
        id: crypto.randomUUID(),
        weight: idx === 0 ? (te.defaultWeight || 0) : 0,
        reps: te.defaultReps || 10,
        completed: false
      }))
    }));

    const newSess: WorkoutSession = {
      id: crypto.randomUUID(),
      startTime: now,
      isActive: true,
      timerStartedAt: now,
      timerAccumulatedMs: 0,
      timerStatus: 'running',
      title: template.name,
      exercises: mappedExercises
    };
    setCurrentSession(newSess);
    setActiveTab('workout');
    triggerHapticSuccess();
    showToast(`已載入課表「${template.name}」，計時已自動開始`, 'success');
  }, [showToast]);

  const discardWorkout = useCallback(() => {
    setCurrentSession(createIdleSession());
    localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    setRestTimer((prev) => ({ ...prev, active: false }));
    showToast('已結束並清空未儲存的訓練草稿', 'info');
  }, [showToast]);

  const requestFinishWorkout = useCallback(() => {
    if (!currentSession) return;
    const hasCompletedSet = currentSession.exercises.some((ex) =>
      ex.sets.some((set) => set.completed)
    );

    if (!hasCompletedSet) {
      showToast('請先勾選至少 1 組已完成的訓練，再儲存紀錄', 'error');
      return;
    }

    const now = Date.now();
    setPendingSummarySession({
      ...currentSession,
      endTime: now
    });
  }, [currentSession, showToast]);

  const confirmSaveWorkout = useCallback((editedTitle: string) => {
    if (!currentSession) return;

    // 嚴格僅保留已完成之組數，避免未完成草稿組數汙染歷史與肌群統計
    const completedExercises: ExerciseEntry[] = currentSession.exercises
      .map((ex) => ({
        ...ex,
        sets: ex.sets.filter((set) => set.completed)
      }))
      .filter((ex) => ex.sets.length > 0);

    if (completedExercises.length === 0) {
      showToast('找不到已完成的組數，無法儲存', 'error');
      setPendingSummarySession(null);
      return;
    }

    const now = Date.now();
    const totalWorkoutDurationMs =
      (currentSession.timerAccumulatedMs || 0) +
      (currentSession.timerStartedAt && currentSession.timerStatus === 'running'
        ? Math.max(0, now - currentSession.timerStartedAt)
        : 0);

    const effectiveDurationMs =
      totalWorkoutDurationMs > 0
        ? totalWorkoutDurationMs
        : Math.max(60000, now - (currentSession.startTime || now));

    const computedStartTime = now - effectiveDurationMs;
    const finalStartTime = isSameDay(new Date(computedStartTime), new Date(now))
      ? computedStartTime
      : now - Math.min(effectiveDurationMs, 60 * 60 * 1000);

    const totalVolume = completedExercises.reduce(
      (sum, ex) => sum + ex.sets.reduce((s, set) => s + set.weight * set.reps, 0),
      0
    );

    const completedSession: WorkoutSession = {
      ...currentSession,
      title: editedTitle.trim() || currentSession.title || `${format(new Date(), 'MM/dd')} 訓練`,
      isActive: false,
      timerStatus: 'idle',
      timerStartedAt: null,
      timerAccumulatedMs: effectiveDurationMs,
      startTime: finalStartTime,
      endTime: now,
      exercises: completedExercises,
      totalVolume
    };

    const updatedHistory = [completedSession, ...history];
    setHistory(updatedHistory);
    try {
      localStorage.setItem('ironlog_v3_history', JSON.stringify(updatedHistory));
      localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } catch (e) {
      console.error('Failed to sync history to localStorage', e);
    }

    triggerHapticSuccess();
    setRestTimer((prev) => ({ ...prev, active: false }));
    setCurrentSession(createIdleSession());
    setPendingSummarySession(null);

    setSelectedDate(new Date());
    setActiveTab('history');
    showToast('訓練紀錄已成功儲存！', 'success');
  }, [currentSession, history, showToast]);

  const handleSaveAsRoutine = useCallback((session: WorkoutSession) => {
    const newRoutine: RoutineTemplate = {
      id: crypto.randomUUID(),
      name: `${session.title} (課表)`,
      exercises: session.exercises.map((ex) => {
        const doneSets = ex.sets.filter((s) => s.completed);
        const refSets = doneSets.length > 0 ? doneSets : ex.sets;
        return {
          id: crypto.randomUUID(),
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          defaultSets: Math.max(1, refSets.length),
          defaultReps: refSets[0]?.reps || 10,
          defaultWeight: refSets[0]?.weight || 0
        };
      })
    };
    setCustomRoutines((prev) => [newRoutine, ...prev]);
    showToast('已將此訓練存為自訂課表！', 'success');
    setActiveTab('routines');
  }, [showToast]);

  const latestMetric: BodyMetric = useMemo(() => {
    const first = bodyMetrics[0];
    if (first && first.weight > 0) return first;
    return { id: '', date: Date.now(), weight: 75, height: 178, age: 26, gender: 'male' };
  }, [bodyMetrics]);

  const handleSaveUnifiedNutrition = useCallback((updatedMetric: BodyMetric, updatedGoal: UserGoal) => {
    const nextMetrics = [updatedMetric, ...bodyMetrics.filter((m) => m.id !== updatedMetric.id)];
    setBodyMetrics(nextMetrics);
    setGoal(updatedGoal);
    try {
      localStorage.setItem('ironlog_v3_metrics', JSON.stringify(nextMetrics));
      localStorage.setItem('ironlog_v3_goal', JSON.stringify(updatedGoal));
    } catch (e) {
      console.error('Failed to save nutrition goal', e);
    }
    showToast('每日營養與 TDEE 目標已同步更新', 'success');
  }, [bodyMetrics, showToast]);

  const handleOnboardingComplete = useCallback((metric: BodyMetric, newGoal: UserGoal, startFirstWorkout: boolean) => {
    const nextMetrics = [metric, ...bodyMetrics];
    setBodyMetrics(nextMetrics);
    setGoal(newGoal);
    try {
      localStorage.setItem('ironlog_v3_metrics', JSON.stringify(nextMetrics));
      localStorage.setItem('ironlog_v3_goal', JSON.stringify(newGoal));
      localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
    } catch (e) {
      console.error('Failed to save onboarding data', e);
    }
    setShowOnboarding(false);
    if (startFirstWorkout) {
      startWorkout({ title: `${format(new Date(), 'MM/dd')} 初次訓練`, openTab: true });
    }
  }, [bodyMetrics, startWorkout]);

  const handleOnboardingSkip = useCallback(() => {
    localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
    setShowOnboarding(false);
  }, []);

  const contextValue = useMemo(() => ({
    history,
    setHistory,
    bodyMetrics,
    setBodyMetrics,
    goal,
    setGoal,
    customRoutines,
    setCustomRoutines,
    currentSession,
    triggerRestTimer,
    navigateTab: handleTabClick,
    startWorkout,
    startRoutineWorkout,
    requestFinishWorkout,
    discardWorkout,
    showToast,
    openNutritionModal: () => setShowUnifiedNutritionModal(true)
  }), [
    history,
    bodyMetrics,
    goal,
    customRoutines,
    currentSession,
    triggerRestTimer,
    handleTabClick,
    startWorkout,
    startRoutineWorkout,
    requestFinishWorkout,
    discardWorkout,
    showToast
  ]);

  const isWorkoutActive = Boolean(currentSession?.isActive);

  return (
    <AppContext.Provider value={contextValue}>
      <AnimatePresence mode="wait">
        {showSplash ? (
          <motion.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.45, ease: [0.43, 0.13, 0.23, 0.96] }}
            onClick={() => setShowSplash(false)}
            className="fixed inset-0 z-[1200] flex flex-col items-center justify-center bg-white px-6 cursor-pointer"
            style={{
              paddingTop: 'env(safe-area-inset-top)',
              paddingBottom: 'env(safe-area-inset-bottom)'
            }}
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              className="relative"
            >
              <div className="w-28 h-28 bg-white rounded-[28px] flex items-center justify-center shadow-[0_16px_36px_rgba(0,0,0,0.1)] border border-black/5 relative overflow-hidden">
                <img
                  src="https://i.postimg.cc/P5H3QSkC/Gemini-Generated-Image-38bzpo38bzpo38bz.png"
                  alt="IronLog Pro"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="absolute inset-0 bg-[#CCFF00]/30 rounded-[28px] -z-10 blur-2xl" />
            </motion.div>

            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="mt-8 text-center space-y-2"
            >
              <h1 className="text-2xl font-black tracking-tight text-slate-900">
                IronLog Pro
              </h1>
              <p className="text-sm font-bold text-slate-500">
                開始今天的訓練吧 · 耶巴蒂 LightWeight!
              </p>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="main-app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
            style={ContainerStyle}
            className="flex flex-col max-w-md mx-auto relative overflow-hidden h-full h-[100dvh] w-full"
          >
            {/* 非侵入式 Toast 通知（取代 window.alert） */}
            <AnimatePresence>
              {toast && (
                <motion.div
                  key={toast.id}
                  initial={{ y: -24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -24, opacity: 0 }}
                  className="fixed left-0 right-0 z-[1300] flex justify-center px-4 pointer-events-none"
                  style={{ top: 'calc(12px + env(safe-area-inset-top))' }}
                >
                  <div
                    className={`pointer-events-auto max-w-sm w-full px-4 py-3 rounded-2xl shadow-lg border flex items-center gap-2.5 text-xs font-bold backdrop-blur-md ${
                      toast.type === 'success'
                        ? 'bg-slate-900 text-white border-white/10'
                        : toast.type === 'error'
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-white/95 text-slate-900 border-black/10'
                    }`}
                  >
                    {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#CCFF00] shrink-0" />}
                    {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-white shrink-0" />}
                    {toast.type === 'info' && <Info className="w-4 h-4 text-slate-600 shrink-0" />}
                    <span className="leading-snug">{toast.message}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <main
              ref={mainRef}
              className="flex-1 px-4 sm:px-5 overflow-y-auto no-scrollbar overscroll-y-contain"
              style={{
                paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
                paddingBottom: restTimer.active
                  ? 'calc(210px + env(safe-area-inset-bottom))'
                  : 'calc(112px + env(safe-area-inset-bottom))',
                overscrollBehaviorY: 'contain',
                WebkitOverflowScrolling: 'touch'
              }}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  onAnimationComplete={() => {
                    resetScrollToTop(false);
                  }}
                >
                  {activeTab === 'workout' && (
                    <WorkoutView
                      session={currentSession}
                      onUpdate={setCurrentSession}
                      onFinish={requestFinishWorkout}
                    />
                  )}
                  {activeTab === 'history' && (
                    <div className="space-y-5 pt-2">
                      <div style={{ backgroundColor: lightTheme.card }} className="rounded-[28px] border border-black/5 shadow-sm">
                        <CalendarStrip
                          selectedDate={selectedDate}
                          onDateSelect={setSelectedDate}
                          workoutDates={history.map((s) => new Date(s.startTime))}
                        />
                      </div>
                      <HistoryView
                        history={history}
                        selectedDate={selectedDate}
                        onUpdateHistory={setHistory}
                        onSaveAsRoutine={handleSaveAsRoutine}
                      />
                    </div>
                  )}
                  {activeTab === 'routines' && (
                    <RoutineView
                      onStartRoutine={startRoutineWorkout}
                      onWorkoutSaved={() => {
                        setSelectedDate(new Date());
                        setActiveTab('history');
                      }}
                    />
                  )}
                  {activeTab === 'diet' && <DietView />}
                  {activeTab === 'coach' && <CoachView onBack={() => handleTabClick('settings')} />}
                  {activeTab === 'settings' && <SettingsView />}
                  {activeTab === 'achievements' && <AchievementsView onBack={() => handleTabClick('settings')} />}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* 精簡為 5 個核心分頁的底部導覽列（支援 iOS Home Indicator Safe Area） */}
            <nav
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))'
              }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto border-t border-black/8 z-50 px-2 pt-2.5 flex justify-around items-center rounded-t-[28px] shadow-[0_-8px_32px_rgba(0,0,0,0.06)] select-none touch-none"
            >
              <TabButton
                active={activeTab === 'workout'}
                onClick={() => handleTabClick('workout')}
                icon={<Dumbbell />}
                label="首頁"
                badge={isWorkoutActive && activeTab !== 'workout'}
              />
              <TabButton
                active={activeTab === 'routines'}
                onClick={() => handleTabClick('routines')}
                icon={<LayoutGrid />}
                label="課表"
              />
              <TabButton
                active={activeTab === 'history'}
                onClick={() => handleTabClick('history')}
                icon={<History />}
                label="歷史"
              />
              <TabButton
                active={activeTab === 'diet'}
                onClick={() => handleTabClick('diet')}
                icon={<Apple />}
                label="飲食分析"
              />
              <TabButton
                active={activeTab === 'settings' || activeTab === 'coach' || activeTab === 'achievements'}
                onClick={() => handleTabClick('settings')}
                icon={<User />}
                label="我的"
              />
            </nav>

            {/* 非阻塞式底部休息計時器 */}
            <RestTimer
              active={restTimer.active}
              seconds={restTimer.seconds}
              onClose={() => setRestTimer((prev) => ({ ...prev, active: false }))}
            />

            {/* 儲存前確認與摘要彈窗 */}
            <AnimatePresence>
              {pendingSummarySession && (
                <WorkoutSummaryModal
                  session={pendingSummarySession}
                  mode="confirm"
                  onConfirmSave={confirmSaveWorkout}
                  onContinueWorkout={() => setPendingSummarySession(null)}
                  onClose={() => setPendingSummarySession(null)}
                />
              )}
            </AnimatePresence>

            {/* 全站統一營養目標與 TDEE 設定 Modal */}
            <NutritionGoalModal
              isOpen={showUnifiedNutritionModal}
              onClose={() => setShowUnifiedNutritionModal(false)}
              latestMetric={latestMetric}
              goal={goal}
              onSave={handleSaveUnifiedNutrition}
            />

            {/* 首次使用引導 */}
            <OnboardingModal
              isOpen={showOnboarding}
              onComplete={handleOnboardingComplete}
              onSkip={handleOnboardingSkip}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </AppContext.Provider>
  );
};

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactElement<{ className?: string }>;
  label: string;
  badge?: boolean;
}

const TabButton: React.FC<TabButtonProps> = ({ active, onClick, icon, label, badge }) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative flex flex-col items-center justify-center gap-1 min-w-[60px] min-h-[48px] px-1 rounded-2xl transition-all active:scale-95 ${
      active ? 'text-black' : 'text-slate-500 hover:text-black'
    }`}
  >
    <div className={`relative p-1.5 rounded-xl transition-all ${active ? 'bg-[#CCFF00] text-black shadow-xs' : 'text-slate-500'}`}>
      {React.cloneElement(icon, { className: `w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}` })}
      {badge && (
        <span
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#3F6212] ring-2 ring-white animate-pulse"
          aria-label="訓練進行中"
        />
      )}
    </div>
    <span className={`text-[11px] tracking-tight leading-none ${active ? 'text-black font-black' : 'text-slate-500 font-semibold'}`}>
      {label}
    </span>
  </button>
);

export default App;