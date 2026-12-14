import React, { useState, useEffect, createContext, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import { WorkoutView, resetWorkoutScrollPosition } from './components/WorkoutView';
import { RoutineView } from './components/RoutineView';
import { HistoryView } from './components/HistoryView';
import { DietView } from './components/DietView';
import { CommunityView } from './components/CommunityView';
import { SettingsView } from './components/SettingsView';
import { RestTimer } from './components/RestTimer';
import { CalendarStrip } from './components/CalendarStrip';
import { WorkoutSummaryModal } from './components/WorkoutSummaryModal';
import { AchievementsView } from './components/AchievementsView';
import { AppTab, WorkoutSession, BodyMetric, UserGoal, RoutineTemplate } from './types';
import { Dumbbell, History, LayoutGrid, Apple, Users, Settings, Calendar } from 'lucide-react';
import { WeekDateStrip } from './components/WeekDateStrip';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isSameDay } from 'date-fns';
import { ContainerStyle, lightTheme } from './themeStyles';
import { isNativeStoreKitAvailable, getCurrentEntitlements } from './utils/storeKit';
import { triggerHapticSuccess } from './utils/feedback';
import { evaluateAllAchievements, calculateUserLevel } from './utils/achievements';
import { RankTierEmblem } from './components/AchievementBadges';
import { OnboardingView } from './components/OnboardingView';

export interface AppContextType {
  history: WorkoutSession[];
  setHistory: React.Dispatch<React.SetStateAction<WorkoutSession[]>>;
  bodyMetrics: BodyMetric[];
  setBodyMetrics: React.Dispatch<React.SetStateAction<BodyMetric[]>>;
  goal: UserGoal;
  setGoal: React.Dispatch<React.SetStateAction<UserGoal>>;
  customRoutines: RoutineTemplate[];
  setCustomRoutines: React.Dispatch<React.SetStateAction<RoutineTemplate[]>>;
  triggerRestTimer: (seconds?: number) => void;
  navigateTab?: (tab: AppTab) => void;
  openHistorySection?: (anchor: string) => void;
  startRoutineWorkout: (template: RoutineTemplate) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('workout');
  const [isExerciseDetailOpen, setIsExerciseDetailOpen] = useState(false);
  const [history, setHistory] = useState<WorkoutSession[]>([]);
  const [currentSession, setCurrentSession] = useState<WorkoutSession | null>(null);
  const [sessionForSummary, setSessionForSummary] = useState<WorkoutSession | null>(null);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>([]);
  const [goal, setGoal] = useState<UserGoal>({
    type: 'maintain',
    targetWeight: 0,
    startWeight: 0,
    activityLevel: 1.55
  });
  const [customRoutines, setCustomRoutines] = useState<RoutineTemplate[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showHistoryCalendar, setShowHistoryCalendar] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const previewOnboarding = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('onboarding') === '1';
  const [showOnboarding, setShowOnboarding] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('onboarding') === '1') return true;
    if (localStorage.getItem('ironlog_onboarding_done') === '1') return false;
    const historyRaw = localStorage.getItem('ironlog_v3_history');
    const hasHistory = !!historyRaw && historyRaw !== '[]';
    const hasProfile = !!localStorage.getItem('ironlog_user_name') || !!localStorage.getItem('ironlog_v3_metrics');
    if (hasHistory || hasProfile) {
      localStorage.setItem('ironlog_onboarding_done', '1');
      return false;
    }
    return true;
  });

  const [restTimer, setRestTimer] = useState({ active: false, seconds: 90 });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  const mainRef = useRef<HTMLElement | null>(null);
  const historyFocusRef = useRef<string | null>(null);

  // 統一重設垂直捲動容器至最頂端（包括主 <main> 容器與全域 window/document）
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

  const scrollMainToAnchor = useCallback((anchor: string) => {
    const main = mainRef.current;
    const node = document.getElementById(anchor);
    if (!main || !node) return;
    const top = node.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 8;
    main.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, []);

  // 每次 activeTab 改變，以多重保險機制確保新頁面絕對由最頂端開始
  useLayoutEffect(() => {
    if (historyFocusRef.current) {
      const anchor = historyFocusRef.current;
      const timers = [80, 280, 460].map(delay => window.setTimeout(() => scrollMainToAnchor(anchor), delay));
      return () => timers.forEach(timer => window.clearTimeout(timer));
    }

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
    }, 220); // 覆蓋 AnimatePresence 過場（0.2s）後的完成狀態

    return () => {
      cancelAnimationFrame(f1);
      clearTimeout(timer);
    };
  }, [activeTab, resetScrollToTop, scrollMainToAnchor]);

  const handleTabClick = useCallback((tab: AppTab) => {
    historyFocusRef.current = null;
    setActiveTab(prev => {
      if (tab === prev) {
        // 再次點選已選中的導覽項目：平滑捲動回頂端
        resetWorkoutScrollPosition();
        resetScrollToTop(true);
        return prev;
      }
      // 切換至新分頁：立即重設捲動至頂端並退出詳情狀態
      setIsExerciseDetailOpen(false);
      resetWorkoutScrollPosition();
      resetScrollToTop(false);
      return tab;
    });
  }, [resetScrollToTop]);

  useEffect(() => {
    // 模擬載入與過場動畫時間
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);

    const savedHistory = localStorage.getItem('ironlog_v3_history');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    
    const savedMetrics = localStorage.getItem('ironlog_v3_metrics');
    if (savedMetrics) setBodyMetrics(JSON.parse(savedMetrics));

    const savedGoal = localStorage.getItem('ironlog_v3_goal');
    if (savedGoal) setGoal(JSON.parse(savedGoal));

    const savedRoutines = localStorage.getItem('ironlog_v3_routines');
    if (savedRoutines) setCustomRoutines(JSON.parse(savedRoutines));

    const savedActiveSession = localStorage.getItem('ironlog_v3_active_session');
    if (savedActiveSession) {
      try {
        const parsed = JSON.parse(savedActiveSession);
        if (parsed && parsed.id) {
          setCurrentSession(parsed);
        } else {
          setCurrentSession({
            id: crypto.randomUUID(),
            startTime: Date.now(),
            isActive: false,
            timerStatus: 'idle',
            timerAccumulatedMs: 0,
            title: `${format(new Date(), 'MM/dd')} 訓練`,
            exercises: []
          });
        }
      } catch {
        setCurrentSession({
          id: crypto.randomUUID(),
          startTime: Date.now(),
          isActive: false,
          timerStatus: 'idle',
          timerAccumulatedMs: 0,
          title: `${format(new Date(), 'MM/dd')} 訓練`,
          exercises: []
        });
      }
    } else {
      setCurrentSession({
        id: crypto.randomUUID(),
        startTime: Date.now(),
        isActive: false,
        timerStatus: 'idle',
        timerAccumulatedMs: 0,
        title: `${format(new Date(), 'MM/dd')} 訓練`,
        exercises: []
      });
    }
    
    if ("Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }

    if (window.webkit?.messageHandlers?.notificationHandler) {
      window.webkit.messageHandlers.notificationHandler.postMessage({ action: 'requestPermission' });
    }

    if (isNativeStoreKitAvailable()) {
      getCurrentEntitlements().catch((err) => {
        console.warn('[StoreKit] Failed to initialize entitlements on startup:', err);
      });
    }

    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('ironlog_v3_history', JSON.stringify(history));
    }
  }, [history, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('ironlog_v3_routines', JSON.stringify(customRoutines));
    }
  }, [customRoutines, isLoaded]);

  useEffect(() => {
    if (isLoaded && currentSession) {
      if (currentSession.isActive || currentSession.exercises.length > 0) {
        localStorage.setItem('ironlog_v3_active_session', JSON.stringify(currentSession));
      } else {
        localStorage.removeItem('ironlog_v3_active_session');
      }
    }
  }, [currentSession, isLoaded]);

  const triggerRestTimer = (seconds: number = 90) => {
    setRestTimer({ active: true, seconds });
  };

  const handleStartWorkout = useCallback(() => {
    const now = Date.now();
    setCurrentSession(prev => ({
      id: prev?.id || crypto.randomUUID(),
      startTime: now,
      isActive: true,
      timerStartedAt: now,
      timerAccumulatedMs: prev?.timerAccumulatedMs || 0,
      timerStatus: 'running',
      title: prev?.title || `${format(new Date(), 'MM/dd')} 訓練`,
      exercises: prev?.exercises || []
    }));
  }, []);

  const handleDiscardWorkout = useCallback(() => {
    setRestTimer(prev => ({ ...prev, active: false }));
    setIsExerciseDetailOpen(false);
    localStorage.removeItem('ironlog_v3_active_session');
    setCurrentSession({
      id: crypto.randomUUID(),
      startTime: Date.now(),
      isActive: false,
      timerStatus: 'idle',
      timerAccumulatedMs: 0,
      title: `${format(new Date(), 'MM/dd')} 訓練`,
      exercises: []
    });
  }, []);

  const startRoutineWorkout = useCallback((template: RoutineTemplate) => {
    const now = Date.now();
    const newSess: WorkoutSession = {
      id: crypto.randomUUID(),
      startTime: now,
      isActive: true,
      timerStartedAt: now,
      timerAccumulatedMs: 0,
      timerStatus: 'running',
      title: template.name,
      exercises: template.exercises.map(te => ({
        id: crypto.randomUUID(),
        name: te.name,
        muscleGroup: te.muscleGroup,
        sets: Array.from({ length: te.defaultSets || 4 }).map((_, idx) => ({
          id: crypto.randomUUID(),
          weight: idx === 0 ? te.defaultWeight : 0,
          reps: te.defaultReps || 10,
          completed: false
        }))
      }))
    };
    setIsExerciseDetailOpen(false);
    setCurrentSession(newSess);
    setActiveTab('workout');
    showToast(`已套用「${template.name}」並開始訓練`, 'success');
  }, [showToast]);

  const { unlockedList } = useMemo(() => evaluateAllAchievements(history), [history]);
  const userLevel = useMemo(() => calculateUserLevel(history, unlockedList), [history, unlockedList]);

  const openHistorySection = useCallback((anchor: string) => {
    historyFocusRef.current = anchor;
    setIsExerciseDetailOpen(false);
    setActiveTab('history');
  }, []);

  const contextValue = useMemo(() => ({
    history, setHistory, 
    bodyMetrics, setBodyMetrics, 
    goal, setGoal, 
    customRoutines, setCustomRoutines,
    triggerRestTimer,
    navigateTab: handleTabClick,
    openHistorySection,
    startRoutineWorkout,
    showToast
  }), [history, bodyMetrics, goal, customRoutines, handleTabClick, openHistorySection, startRoutineWorkout, showToast]);

  const handleSaveWorkout = (): boolean => {
    if (!currentSession) return false;

    const completedExercises = currentSession.exercises.filter(ex => 
      ex.sets.some(set => set.completed)
    );

    if (completedExercises.length === 0) {
      return false;
    }

    const now = Date.now();
    // 確保 startTime 屬於當天（計算總運動時長，含累積與當前執行中時間）
    const totalWorkoutDurationMs = (currentSession.timerAccumulatedMs || 0) + 
      (currentSession.timerStartedAt && currentSession.timerStatus === 'running' ? (now - currentSession.timerStartedAt) : 0);
    const sessionStartTime = totalWorkoutDurationMs > 0 ? (now - totalWorkoutDurationMs) : (currentSession.timerStartedAt || currentSession.startTime || now);
    const isStartedToday = isSameDay(new Date(sessionStartTime), new Date(now));
    const finalStartTime = isStartedToday ? sessionStartTime : now;

    const completedSession: WorkoutSession = { 
      ...currentSession, 
      startTime: finalStartTime,
      endTime: now,
      exercises: completedExercises
    };

    // 1. 立即同步寫入歷史紀錄與 LocalStorage，確保導頁時資料已齊全
    const updatedHistory = [completedSession, ...history];
    setHistory(updatedHistory);
    try {
      localStorage.setItem('ironlog_v3_history', JSON.stringify(updatedHistory));
    } catch (e) {
      console.error('Failed to sync history to localStorage', e);
    }

    // 2. 觸發 iOS 原生風格輕微觸覺震動回饋（備援低調短促溫和提示音）
    triggerHapticSuccess();

    // 3. 重設下一次訓練的空白 Session，並清除彈窗與休息計時器
    setRestTimer(prev => ({ ...prev, active: false }));
    setIsExerciseDetailOpen(false);
    localStorage.removeItem('ironlog_v3_active_session');
    setCurrentSession({
      id: crypto.randomUUID(),
      startTime: Date.now(),
      isActive: false,
      timerStatus: 'idle',
      timerAccumulatedMs: 0,
      title: `${format(new Date(), 'MM/dd')} 訓練`,
      exercises: []
    });
    setSessionForSummary(null);

    // 4. 自然且快速直接導向今日「訓練日報」
    const today = new Date();
    setSelectedDate(today);
    setActiveTab('history');

    return true;
  };

  const handleSaveAsRoutine = (session: WorkoutSession) => {
    const newRoutine: RoutineTemplate = {
      id: crypto.randomUUID(),
      name: `${session.title} (課表)`,
      exercises: session.exercises.map(ex => ({
        id: crypto.randomUUID(),
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        defaultSets: ex.sets.length,
        defaultReps: ex.sets[0]?.reps || 10,
        defaultWeight: ex.sets[0]?.weight || 0
      }))
    };
    setCustomRoutines(prev => [newRoutine, ...prev]);
    showToast('已成功將此訓練紀錄存為自訂課表！', 'success');
    setActiveTab('routines');
  };

  return (
    <AppContext.Provider value={contextValue}>
      <AnimatePresence mode="wait">
        {showSplash ? (
          <motion.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.1, filter: 'blur(10px)' }}
            transition={{ duration: 0.8, ease: [0.43, 0.13, 0.23, 0.96] }}
            className="fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-white"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ 
                duration: 1.2, 
                ease: [0.23, 1, 0.32, 1]
              }}
              className="relative"
            >
              {/* iOS Style App Icon */}
              <div className="w-32 h-32 bg-white rounded-[28px] flex items-center justify-center shadow-[0_20px_40px_rgba(0,0,0,0.1)] border border-black/5 relative overflow-hidden">
                <img 
                  src="https://i.postimg.cc/P5H3QSkC/Gemini-Generated-Image-38bzpo38bzpo38bz.png" 
                  alt="App Icon" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none" />
              </div>
              
              <motion.div 
                animate={{ 
                  scale: [1, 1.15, 1],
                  opacity: [0.2, 0.4, 0.2]
                }}
                transition={{ 
                  duration: 3, 
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
                className="absolute inset-0 bg-[#CCFF00] rounded-[28px] -z-10 blur-3xl"
              />
            </motion.div>
            
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.8 }}
              className="mt-12 flex flex-col items-center"
            >
              <div className="inline-flex flex-col items-stretch gap-6">
                <h1 className="text-3xl font-black tracking-tight text-black leading-none text-center">
                  開始今天的訓練吧!
                </h1>
                <p className="text-3xl font-black text-black uppercase tracking-tight text-center leading-none">
                  耶巴蒂 LightWeight!
                </p>
              </div>
            </motion.div>

            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: 120 }}
              transition={{ delay: 0.8, duration: 1.2, ease: "easeInOut" }}
              className="h-1 bg-black/5 rounded-full mt-12 overflow-hidden"
            >
              <motion.div 
                animate={{ x: [-120, 120] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                className="w-1/2 h-full bg-[#CCFF00]"
              />
            </motion.div>
          </motion.div>
        ) : showOnboarding ? (
          <OnboardingView preview={previewOnboarding} onDone={() => setShowOnboarding(false)} />
        ) : (
          <motion.div 
            key="main-app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            style={ContainerStyle} 
            className="flex flex-col max-w-md mx-auto relative overflow-hidden h-full h-[100dvh] w-full"
          >
            {/* 頂部安全區域防護條：防止 iOS 狀態列與捲動內容重疊 */}
            <div
              aria-hidden="true"
              className="fixed top-0 left-0 right-0 z-[90] bg-white/95 backdrop-blur-md pointer-events-none"
              style={{ height: 'env(safe-area-inset-top, 0px)' }}
            />

            <main 
              ref={mainRef} 
              className="flex-1 pb-40 px-4 overflow-y-auto no-scrollbar overscroll-y-contain"
              style={{ 
                paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
                overscrollBehaviorY: 'contain', 
                WebkitOverflowScrolling: 'touch' 
              }}
            >
              {/* 頂部緊湊標頭：僅於主頁總覽顯示，進入動作詳情時隱藏以釋放垂直空間 */}
              {activeTab === 'workout' && !isExerciseDetailOpen && (
                <div className="flex items-center justify-between mb-4 px-0.5 gap-2">
                  <div className="min-w-0">
                    <h1 style={{ color: lightTheme.text }} className="text-xl sm:text-2xl font-black tracking-tight leading-none truncate">
                      {(() => {
                        const d = new Date();
                        const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
                        return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${weekDays[d.getDay()]}`;
                      })()}
                    </h1>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* 等級與成就入口 */}
                    <button 
                      onClick={() => handleTabClick('achievements')}
                      className="flex items-center gap-1.5 pl-1.5 pr-2.5 h-10 rounded-xl bg-white border border-slate-200/90 hover:border-black/25 hover:bg-slate-50 active:scale-95 transition-all shadow-2xs shrink-0 cursor-pointer"
                      aria-label={`查看鋼鐵成就系統 - 目前等級 ${userLevel.levelFormatted}`}
                      title={`成就殿堂 · 目前等級 ${userLevel.levelFormatted} (${userLevel.title})`}
                    >
                      <RankTierEmblem level={userLevel.level} size="xs" />
                      <span className="text-xs font-black tracking-tight text-slate-900 font-mono tabular-nums">
                        {userLevel.levelFormatted}
                      </span>
                    </button>

                    {/* 設定入口（從底部移至頂部右上角，讓底部分頁精簡為 5 個） */}
                    <button
                      type="button"
                      onClick={() => handleTabClick('settings')}
                      className="w-10 h-10 rounded-xl bg-white border border-slate-200/90 hover:border-black/25 hover:bg-slate-50 active:scale-95 transition-all shadow-2xs flex items-center justify-center text-slate-800 shrink-0 cursor-pointer"
                      aria-label="設定"
                      title="設定"
                    >
                      <Settings className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  onAnimationComplete={() => {
                    if (historyFocusRef.current) {
                      scrollMainToAnchor(historyFocusRef.current);
                      return;
                    }
                    resetScrollToTop(false);
                  }}
                >
                  {activeTab === 'workout' && (
                    <WorkoutView 
                      session={currentSession} 
                      onUpdate={setCurrentSession}
                      onStartWorkout={handleStartWorkout}
                      onDiscardWorkout={handleDiscardWorkout}
                      onFinish={handleSaveWorkout}
                      onDetailOpenChange={setIsExerciseDetailOpen}
                    />
                  )}
                  {activeTab === 'history' && (
                    <div className="space-y-6">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between px-0.5 gap-2">
                          <h1 style={{ color: lightTheme.text }} className="text-xl sm:text-2xl font-black tracking-tight leading-none truncate">
                            {(() => {
                              const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
                              return `${selectedDate.getFullYear()}/${selectedDate.getMonth() + 1}/${selectedDate.getDate()} ${weekDays[selectedDate.getDay()]}`;
                            })()}
                          </h1>
                          <button
                            type="button"
                            onClick={() => setShowHistoryCalendar(open => !open)}
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 active:scale-95 ${
                              showHistoryCalendar ? 'bg-black text-[#CCFF00] border-black' : 'bg-white text-slate-800 border-slate-200/90'
                            }`}
                            aria-label="開啟月曆"
                            aria-pressed={showHistoryCalendar}
                          >
                            <Calendar className="w-5 h-5" />
                          </button>
                        </div>
                        <WeekDateStrip
                          selectedDate={selectedDate}
                          onSelect={setSelectedDate}
                          markedDates={history.map(session => new Date(session.startTime))}
                        />
                      </div>
                      {showHistoryCalendar && (
                        <div style={{ backgroundColor: lightTheme.card }} className="rounded-[32px] border border-black/5 shadow-sm">
                          <CalendarStrip
                            selectedDate={selectedDate}
                            onDateSelect={(date) => {
                              setSelectedDate(date);
                              setShowHistoryCalendar(false);
                            }}
                            workoutDates={history.map(s => new Date(s.startTime))}
                          />
                        </div>
                      )}
                      <HistoryView 
                        history={history} 
                        selectedDate={selectedDate} 
                        onUpdateHistory={setHistory} 
                        onSaveAsRoutine={handleSaveAsRoutine}
                      />
                    </div>
                  )}
                  {activeTab === 'routines' && <RoutineView 
                    onStartRoutine={startRoutineWorkout}
                    onWorkoutSaved={() => {
                      setSelectedDate(new Date());
                      setActiveTab('history');
                    }}
                  />}
                  {activeTab === 'diet' && <DietView />}
                  {activeTab === 'community' && <CommunityView />}
                  {activeTab === 'settings' && <SettingsView onBack={() => handleTabClick('workout')} />}
                  {activeTab === 'achievements' && <AchievementsView onBack={() => handleTabClick('workout')} />}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* 底部導覽列：符合 Apple HIG 建議上限（5 個分頁），底部保留充足留白 */}
            <nav 
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(20px)',
                paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)'
              }} 
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto border-t border-black/8 z-50 px-2 pt-2.5 grid grid-cols-5 items-center shadow-[0_-6px_24px_rgba(0,0,0,0.05)] select-none touch-none"
            >
              <TabButton active={activeTab === 'routines'} onClick={() => handleTabClick('routines')} icon={<LayoutGrid />} label="課表" />
              <TabButton active={activeTab === 'history'} onClick={() => handleTabClick('history')} icon={<History />} label="歷史" />
              <TabButton active={activeTab === 'workout'} onClick={() => handleTabClick('workout')} icon={<Dumbbell />} label="訓練" />
              <TabButton active={activeTab === 'diet'} onClick={() => handleTabClick('diet')} icon={<Apple />} label="飲食" />
              <TabButton active={activeTab === 'community'} onClick={() => handleTabClick('community')} icon={<Users />} label="社群" />
            </nav>

            {/* 全域輕提示 Toast */}
            <AnimatePresence>
              {toast && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)' }}
                  className="fixed left-1/2 -translate-x-1/2 z-[1500] max-w-[90vw] pointer-events-none"
                >
                  <div className={`px-4 py-2.5 rounded-full text-xs font-bold shadow-xl whitespace-nowrap flex items-center gap-2 border ${
                    toast.type === 'error'
                      ? 'bg-rose-600 text-white border-rose-500'
                      : 'bg-black text-white border-white/10'
                  }`}>
                    {toast.type === 'success' && <span className="w-2 h-2 rounded-full bg-[#CCFF00] shrink-0" />}
                    <span>{toast.message}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <RestTimer 
              active={restTimer.active} 
              seconds={restTimer.seconds} 
              onClose={() => setRestTimer(prev => ({ ...prev, active: false }))} 
            />

            <AnimatePresence>
              {sessionForSummary && (
                <WorkoutSummaryModal 
                  session={sessionForSummary} 
                  onClose={() => {
                    setCurrentSession({
                      id: crypto.randomUUID(),
                      startTime: Date.now(),
                      title: `${format(new Date(), 'MM/dd')} 訓練`,
                      exercises: []
                    });
                    setSelectedDate(new Date());
                    setActiveTab('history');
                    setSessionForSummary(null);
                  }}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </AppContext.Provider>
  );
};

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-all cursor-pointer ${active ? 'text-black' : 'text-black/55 hover:text-black'}`}
  >
    <div className={`px-3 py-1 rounded-xl transition-all ${active ? 'bg-[#CCFF00] text-black shadow-2xs' : 'text-stone-500'}`}>
      {React.cloneElement(icon, { className: `w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}` })}
    </div>
    <span className={`text-[11px] tracking-tight leading-tight whitespace-nowrap pb-0.5 transition-all ${active ? 'text-black font-black' : 'text-black/60 font-bold'}`}>
      {label}
    </span>
  </button>
);

export default App;