import React, { useState, useMemo, useContext, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { WorkoutSession, MuscleGroup } from '../types';
import {
  Plus, Trash2, Search, Save, PlusCircle, Check, Target, ChevronRight, ChevronLeft,
  BookOpen, PlusSquare, Play, Timer, Pause, Clock, TrendingUp, Dumbbell, Flame,
  LayoutGrid, Minus, CheckCircle2, X, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isThisWeek } from 'date-fns';
import { ExerciseSmallGif } from './ExerciseSmallGif';
import { ExerciseGifDisplay } from './ExerciseGifDisplay';
import { ExercisePrChart } from './ExercisePrChart';
import { getMuscleGroup, getMuscleGroupDisplay, getExerciseMethod, EXERCISE_MEDIA_ALIASES } from '../utils/fitnessMath';
import { AppContext } from '../App';
import { lightTheme } from '../themeStyles';
import { triggerHapticSelection, triggerHapticSuccess } from '../utils/feedback';

export const formatWorkoutDuration = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

export const ORGANIZED_EXERCISES: Record<string, string[]> = {
  'chest': ['槓鈴平板臥推', '槓鈴上斜臥推', '啞鈴平板臥推', '啞鈴上斜臥推', '史密斯平板臥推', '坐姿器械胸推', '蝴蝶機夾胸', '站姿繩索夾胸', '平板繩索飛鳥', '平板啞鈴飛鳥', '上斜啞鈴飛鳥', '上斜CABLE飛鳥', '上斜器械胸推', '雙槓撐體輔助', '仰臥器械胸推', '雙槓撐體', '標準俯地挺身', '橫向器械上斜臥推', '史密斯上斜臥推'],
  'back': ['引體向上', '高位下拉', '槓鈴划船', '單臂啞鈴划船', '坐姿器械划船', '俯臥T槓划船', '反握高位划船', '傳統硬舉', '引體向上輔助', 'V把坐姿划船', '寬距坐姿划船', '反握高位下拉', '分動器械下拉', '滑輪直臂下拉', '上斜啞鈴划船'],
  'shoulders': ['坐姿啞鈴肩推', '站姿槓鈴肩推', '阿諾肩推', '器械肩推', '史密斯肩推', '啞鈴側平舉', '繩索單邊側平舉', '器械側平舉', '啞鈴前平舉', '蝴蝶機反向飛鳥', '繩索面拉', 'CABLE 肩內旋'],
  'legs': ['槓鈴深蹲', '啞鈴高腳杯蹲', '上斜器械腿推', '水平器械腿推', '槓鈴臀推', '保加利亞啞鈴分腿蹲', '哈克深蹲', '俯臥腿後勾', '坐姿腿後勾', '器械站姿提踵', '相撲硬舉', '器械腿外展', '器械腿內收', '六角槓硬舉'],
  'arms': ['槓鈴彎舉', '槓鈴反向彎舉', '啞鈴交替彎舉', '站姿啞鈴錘式彎舉', '牧師椅彎舉', '坐姿上斜啞鈴二頭彎舉', '坐姿啞鈴錘式彎舉', '器械三頭下壓', '單臂滑輪三頭下壓', '反手直桿下壓', '繩索下壓', '窄握槓鈴臥推', '碎顱者', '啞鈴頸後臂屈伸', 'CABLE 直桿彎舉', '器械牧師彎舉', 'CABLE 繩索過頭臂屈伸'],
  'core': ['仰臥起坐', '羅馬椅抬腿', '棒式', '俄羅斯轉體', '健腹輪', '器械捲腹', '懸垂抬腿', '登山者', '側棒式', 'cable跪姿捲腹', '下斜捲腹', 'cable單側捲腹']
};

export const EXERCISE_DATABASE = Object.values(ORGANIZED_EXERCISES).flat();

interface WorkoutViewProps {
  session: WorkoutSession | null;
  onUpdate: (session: WorkoutSession) => void;
  onFinish: () => boolean | void;
}

interface PreservedWorkoutState {
  activeCategory: string;
  searchTerm: string;
  scrollMain: number;
  scrollWindow: number;
  lastExerciseName: string;
  shouldRestore: boolean;
}

let preservedWorkoutState: PreservedWorkoutState = {
  activeCategory: 'chest',
  searchTerm: '',
  scrollMain: 0,
  scrollWindow: 0,
  lastExerciseName: '',
  shouldRestore: false
};

export const resetWorkoutScrollPosition = () => {
  preservedWorkoutState.scrollMain = 0;
  preservedWorkoutState.scrollWindow = 0;
  preservedWorkoutState.lastExerciseName = '';
  preservedWorkoutState.shouldRestore = false;
};

export const WorkoutView: React.FC<WorkoutViewProps> = ({ session, onUpdate, onFinish }) => {
  const context = useContext(AppContext);
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>(preservedWorkoutState.activeCategory);
  const [searchTerm, setSearchTerm] = useState(preservedWorkoutState.searchTerm);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // 動作詳情分頁：'guide' (說明) | 'input' (記錄) | 'chart' (圖表)
  const [detailTab, setDetailTab] = useState<'guide' | 'input' | 'chart'>('guide');
  const librarySectionRef = useRef<HTMLDivElement | null>(null);

  // 運動計時器狀態計算
  const timerStatus: 'idle' | 'running' | 'paused' =
    session?.timerStatus || (session?.timerStartedAt ? 'running' : 'idle');

  const [elapsedTime, setElapsedTime] = useState<string>(() => {
    if (!session) return '00:00';
    const accum = session.timerAccumulatedMs || 0;
    const currentMs =
      accum +
      (session.timerStartedAt && session.timerStatus === 'running'
        ? Math.max(0, Date.now() - session.timerStartedAt)
        : 0);
    return formatWorkoutDuration(currentMs);
  });

  useEffect(() => {
    let intervalId: number | undefined;

    const calcCurrentMs = () => {
      if (!session) return 0;
      const accum = session.timerAccumulatedMs || 0;
      if (session.timerStatus === 'running' && session.timerStartedAt) {
        return accum + Math.max(0, Date.now() - session.timerStartedAt);
      }
      return accum;
    };

    setElapsedTime(formatWorkoutDuration(calcCurrentMs()));

    if (session?.timerStatus === 'running' && session.timerStartedAt) {
      intervalId = window.setInterval(() => {
        setElapsedTime(formatWorkoutDuration(calcCurrentMs()));
      }, 500);
    }

    return () => {
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [session?.timerStatus, session?.timerStartedAt, session?.timerAccumulatedMs]);

  const overviewContainerRef = useRef<HTMLDivElement | null>(null);
  const activeExerciseIdRef = useRef<string | null>(activeExerciseId);
  activeExerciseIdRef.current = activeExerciseId;

  const resetDetailScrollToTop = useCallback(() => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo(0, 0);
  }, []);

  const currentDetailEx = useMemo(
    () => session?.exercises.find((e) => e.id === activeExerciseId),
    [session, activeExerciseId]
  );

  // 若當前詳情動作因刪除或放棄訓練已不存在，回到主畫面
  useEffect(() => {
    if (activeExerciseId && !currentDetailEx) {
      setActiveExerciseId(null);
    }
  }, [activeExerciseId, currentDetailEx]);

  const lastPerformedExercise = useMemo(() => {
    if (!currentDetailEx || !context?.history) return null;
    return context.history
      .filter((s) => s.exercises.some((e) => e.name === currentDetailEx.name))
      .sort((a, b) => b.startTime - a.startTime)[0]
      ?.exercises.find((e) => e.name === currentDetailEx.name);
  }, [currentDetailEx?.name, context?.history]);

  // 進行中訓練統計
  const activeSessionStats = useMemo(() => {
    if (!session) return { completedSets: 0, totalSets: 0, volume: 0, exerciseCount: 0 };
    let completedSets = 0;
    let totalSets = 0;
    let volume = 0;
    session.exercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        totalSets += 1;
        if (set.completed) {
          completedSets += 1;
          volume += set.weight * set.reps;
        }
      });
    });
    return {
      completedSets,
      totalSets,
      volume,
      exerciseCount: session.exercises.length
    };
  }, [session]);

  // 本週訓練概況與最近一次完成紀錄（用於首頁未開練時的進度卡片）
  const homeSummary = useMemo(() => {
    const hist = context?.history || [];
    const thisWeekCount = hist.filter((s) => isThisWeek(new Date(s.startTime), { weekStartsOn: 1 })).length;
    const latest = hist[0] || null;
    let latestSets = 0;
    if (latest) {
      latest.exercises.forEach((ex) => {
        latestSets += ex.sets.filter((s) => s.completed).length;
      });
    }
    return { thisWeekCount, latest, latestSets };
  }, [context?.history]);

  const exerciseMethodSections = useMemo(() => {
    if (!currentDetailEx?.name) return [];
    const raw = getExerciseMethod(currentDetailEx.name);
    const parts = raw.split(/\n\n+/).filter(Boolean);
    if (parts.length >= 3) {
      return parts.map((part, idx) => {
        const clean = part.replace(/^0?[1-9]\s*/, '').trim();
        const colonIdx = clean.indexOf('：');
        let title = idx === 0 ? '準備姿勢' : idx === 1 ? '執行方式' : '注意事項';
        let content = clean;
        if (colonIdx > 0 && colonIdx < 14) {
          title = clean.substring(0, colonIdx).trim();
          content = clean.substring(colonIdx + 1).trim();
        }
        return { step: idx + 1, title, content };
      });
    }
    return [{ step: 1, title: '動作要領與規範', content: raw }];
  }, [currentDetailEx?.name]);

  useEffect(() => {
    preservedWorkoutState.activeCategory = activeCategory;
  }, [activeCategory]);

  useEffect(() => {
    preservedWorkoutState.searchTerm = searchTerm;
  }, [searchTerm]);

  useEffect(() => {
    if (activeExerciseId) return;

    const handleScroll = () => {
      if (preservedWorkoutState.shouldRestore || activeExerciseIdRef.current) return;
      const mainEl = document.querySelector('main');
      preservedWorkoutState.scrollMain = mainEl ? mainEl.scrollTop : 0;
      preservedWorkoutState.scrollWindow =
        window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    };

    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (mainEl) mainEl.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeExerciseId]);

  const performScrollRestoration = useCallback(() => {
    if (activeExerciseIdRef.current || !preservedWorkoutState.shouldRestore) return;
    const targetMain = preservedWorkoutState.scrollMain;
    const targetWin = preservedWorkoutState.scrollWindow;
    const targetEx = preservedWorkoutState.lastExerciseName;

    if (targetMain <= 0 && targetWin <= 0 && !targetEx) {
      preservedWorkoutState.shouldRestore = false;
      return;
    }

    const mainEl = document.querySelector('main');
    const applyScroll = (): boolean => {
      if (activeExerciseIdRef.current) return true;
      let applied = false;
      if (mainEl && targetMain > 0) {
        mainEl.scrollTop = targetMain;
        if (Math.abs(mainEl.scrollTop - targetMain) < 15) applied = true;
      }
      if (targetWin > 0) {
        window.scrollTo(0, targetWin);
        const currentWin = window.scrollY || document.documentElement.scrollTop || 0;
        if (Math.abs(currentWin - targetWin) < 15) applied = true;
      }
      if (targetEx && !applied && mainEl && mainEl.scrollTop === 0) {
        const exElement = document.querySelector(`[data-exercise-name="${targetEx}"]`);
        if (exElement) {
          exElement.scrollIntoView({ block: 'center', inline: 'nearest' });
          applied = true;
        }
      }
      return applied;
    };

    applyScroll();
    let frameId: number;
    let count = 0;
    const step = () => {
      if (activeExerciseIdRef.current) return;
      count++;
      applyScroll();
      if (count < 20 && preservedWorkoutState.shouldRestore) {
        frameId = requestAnimationFrame(step);
      } else {
        preservedWorkoutState.shouldRestore = false;
      }
    };
    frameId = requestAnimationFrame(step);
    const timer = setTimeout(() => {
      if (!activeExerciseIdRef.current) applyScroll();
      preservedWorkoutState.shouldRestore = false;
    }, 350);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
    };
  }, []);

  useLayoutEffect(() => {
    if (!activeExerciseId && preservedWorkoutState.shouldRestore) {
      return performScrollRestoration();
    }
  }, [activeExerciseId, performScrollRestoration]);

  useLayoutEffect(() => {
    if (activeExerciseId) {
      preservedWorkoutState.shouldRestore = false;
      resetDetailScrollToTop();
      const t1 = setTimeout(resetDetailScrollToTop, 60);
      return () => clearTimeout(t1);
    }
  }, [activeExerciseId, resetDetailScrollToTop]);

  // 確保訓練計時在開始記錄時自動啟動
  const ensureSessionActive = useCallback(
    (baseSession: WorkoutSession): WorkoutSession => {
      const now = Date.now();
      if (baseSession.isActive && baseSession.timerStatus === 'running') {
        return baseSession;
      }
      if (baseSession.isActive && baseSession.timerStatus === 'paused') {
        return baseSession;
      }
      return {
        ...baseSession,
        isActive: true,
        startTime: baseSession.isActive ? baseSession.startTime : now,
        timerStartedAt: baseSession.timerStartedAt || now,
        timerAccumulatedMs: baseSession.timerAccumulatedMs || 0,
        timerStatus: 'running'
      };
    },
    []
  );

  const openExerciseDetail = (name: string, initialTab: 'guide' | 'input' = 'guide') => {
    const mainEl = document.querySelector('main');
    preservedWorkoutState.scrollMain = mainEl ? mainEl.scrollTop : 0;
    preservedWorkoutState.scrollWindow =
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    preservedWorkoutState.activeCategory = activeCategory;
    preservedWorkoutState.searchTerm = searchTerm;
    preservedWorkoutState.lastExerciseName = name;
    preservedWorkoutState.shouldRestore = false;
    resetDetailScrollToTop();

    const existingEx = session?.exercises.find((e) => e.name === name);
    if (existingEx) {
      setDetailTab(initialTab);
      setActiveExerciseId(existingEx.id);
      return;
    }

    // 查詢上次該動作重量作為貼心預設（若無則為 0）
    const lastHistEx = context?.history
      ?.filter((s) => s.exercises.some((e) => e.name === name))
      .sort((a, b) => b.startTime - a.startTime)[0]
      ?.exercises.find((e) => e.name === name);
    const defaultW = lastHistEx?.sets?.[0]?.weight || 0;
    const defaultR = lastHistEx?.sets?.[0]?.reps || 10;

    const newExId = crypto.randomUUID();
    const muscle = getMuscleGroup(name);
    const baseSess = session!.isActive ? ensureSessionActive(session!) : session!;

    onUpdate({
      ...baseSess,
      exercises: [
        ...baseSess.exercises,
        {
          id: newExId,
          name,
          muscleGroup: muscle,
          sets: Array.from({ length: 4 }).map(() => ({
            id: crypto.randomUUID(),
            weight: defaultW,
            reps: defaultR,
            completed: false
          }))
        }
      ]
    });
    setDetailTab(initialTab);
    setActiveExerciseId(newExId);
  };

  const removeExerciseFromSession = (exId: string) => {
    if (!session) return;
    onUpdate({
      ...session,
      exercises: session.exercises.filter((e) => e.id !== exId)
    });
    triggerHapticSelection();
  };

  const toggleWorkoutTimer = useCallback(() => {
    if (!session) return;
    const now = Date.now();
    if (timerStatus === 'running') {
      const elapsedSinceStart = session.timerStartedAt ? Math.max(0, now - session.timerStartedAt) : 0;
      onUpdate({
        ...session,
        timerStartedAt: null,
        timerAccumulatedMs: (session.timerAccumulatedMs || 0) + elapsedSinceStart,
        timerStatus: 'paused'
      });
    } else {
      onUpdate({
        ...session,
        isActive: true,
        timerStartedAt: now,
        timerAccumulatedMs: session.timerAccumulatedMs || 0,
        timerStatus: 'running'
      });
    }
    triggerHapticSelection();
  }, [session, timerStatus, onUpdate]);

  const filteredExercises = useMemo(() => {
    if (searchTerm) {
      const term = searchTerm.trim().toLowerCase();
      return EXERCISE_DATABASE.filter((ex) => {
        if (ex.toLowerCase().includes(term)) return true;
        for (const [oldName, targetName] of Object.entries(EXERCISE_MEDIA_ALIASES)) {
          if (targetName === ex && oldName.toLowerCase().includes(term)) {
            return true;
          }
        }
        return false;
      });
    }
    return ORGANIZED_EXERCISES[activeCategory] || [];
  }, [searchTerm, activeCategory]);

  const isExactMatch = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return EXERCISE_DATABASE.some((ex) => {
      if (ex.toLowerCase() === term) return true;
      for (const [oldName, targetName] of Object.entries(EXERCISE_MEDIA_ALIASES)) {
        if ((oldName.toLowerCase() === term || targetName.toLowerCase() === term) && ex === targetName) {
          return true;
        }
      }
      return false;
    });
  }, [searchTerm]);

  if (!session) return null;

  const todayFormatted = (() => {
    const d = new Date();
    const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
  })();

  return (
    <div className="relative min-h-full">
      <AnimatePresence mode="wait">
        {!activeExerciseId ? (
          <motion.div
            key="overview"
            ref={(node) => {
              overviewContainerRef.current = node;
              if (node && preservedWorkoutState.shouldRestore) {
                performScrollRestoration();
              }
            }}
            onAnimationComplete={() => {
              if (preservedWorkoutState.shouldRestore) {
                performScrollRestoration();
              }
            }}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="space-y-6 pb-10 pt-1"
          >
            {/* 頂部簡潔日期標頭 */}
            <div className="flex items-center justify-between px-1">
              <div>
                <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{todayFormatted}</span>
                </p>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                  {session.isActive ? '訓練進行中' : '今日訓練'}
                </h1>
              </div>

              {session.isActive && (
                <button
                  type="button"
                  onClick={toggleWorkoutTimer}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-slate-900 text-white flex items-center gap-2 shadow-sm active:scale-95 transition-all"
                  aria-label={timerStatus === 'running' ? '暫停訓練計時' : '繼續訓練計時'}
                >
                  <Clock className={`w-4 h-4 ${timerStatus === 'running' ? 'text-[#CCFF00] animate-pulse' : 'text-amber-400'}`} />
                  <span className="text-sm font-black tabular-nums">{elapsedTime}</span>
                  {timerStatus === 'running' ? (
                    <Pause className="w-3.5 h-3.5 text-slate-300" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[#CCFF00] fill-current" />
                  )}
                </button>
              )}
            </div>

            {/* 1. 核心任務卡片：未開始訓練 vs 進行中訓練工作台 */}
            {!session.isActive ? (
              <div className="bg-white rounded-[28px] p-5 border border-black/8 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3F6212] bg-[#CCFF00]/30 px-2.5 py-0.5 rounded-full">
                      本週已完成 {homeSummary.thisWeekCount} 次訓練
                    </span>
                    <h2 className="text-lg font-black text-slate-900 mt-2">
                      準備好今天的訓練了嗎？
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      開始訓練後會自動計時，並即時保存組數草稿不怕遺失。
                    </p>
                  </div>
                </div>

                {/* 主行動按鈕：開始訓練 */}
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => context?.startWorkout({ title: `${format(new Date(), 'MM/dd')} 自由訓練` })}
                    className="flex-[1.4] min-h-[52px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-sm flex items-center justify-center gap-2 border border-black/10 shadow-sm transition-all"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>開始自由訓練</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => context?.navigateTab('routines')}
                    className="flex-1 min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span>從課表開始</span>
                  </button>
                </div>

                {/* 最近一次訓練快速回顧 */}
                {homeSummary.latest && (
                  <button
                    type="button"
                    onClick={() => context?.navigateTab('history')}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-black/5 flex items-center justify-between text-left transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        最近一次完成 · {format(new Date(homeSummary.latest.startTime), 'MM/dd')}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate block mt-0.5">
                        {homeSummary.latest.title}（{homeSummary.latest.exercises.length} 動作 · {homeSummary.latestSets} 組）
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}
              </div>
            ) : (
              /* 進行中訓練工作台 */
              <div className="bg-white rounded-[28px] p-5 border-2 border-black shadow-md space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#CCFF00] text-black px-2.5 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-black animate-pulse" />
                        進行中
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        已完成 {activeSessionStats.completedSets} / {activeSessionStats.totalSets} 組
                      </span>
                    </div>
                    <input
                      type="text"
                      value={session.title}
                      onChange={(e) => onUpdate({ ...session, title: e.target.value })}
                      className="w-full text-lg font-black text-slate-900 bg-transparent outline-none mt-1.5 focus:underline"
                      aria-label="訓練標題"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDiscardConfirm(true)}
                    className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center shrink-0 transition-colors"
                    aria-label="放棄本次訓練"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* 訓練摘要條 */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-50 rounded-2xl p-2.5 text-center border border-black/5">
                    <span className="text-[10px] font-bold text-slate-500 block">訓練計時</span>
                    <span className="text-sm font-black text-slate-900 tabular-nums mt-0.5 block">{elapsedTime}</span>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-2.5 text-center border border-black/5">
                    <span className="text-[10px] font-bold text-slate-500 block">已完成組數</span>
                    <span className="text-sm font-black text-slate-900 tabular-nums mt-0.5 block">
                      {activeSessionStats.completedSets} 組
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-2.5 text-center border border-black/5">
                    <span className="text-[10px] font-bold text-slate-500 block">累計重量</span>
                    <span className="text-sm font-black text-slate-900 tabular-nums mt-0.5 block">
                      {activeSessionStats.volume.toLocaleString()} kg
                    </span>
                  </div>
                </div>

                {/* 本次訓練已加入動作列表 */}
                {session.exercises.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-xs font-bold text-slate-600">本次動作清單（點擊開始記錄）</span>
                      <span className="text-[11px] font-bold text-slate-400">{session.exercises.length} 個動作</span>
                    </div>
                    <div className="space-y-2">
                      {session.exercises.map((ex) => {
                        const doneCount = ex.sets.filter((s) => s.completed).length;
                        const allDone = ex.sets.length > 0 && doneCount === ex.sets.length;
                        return (
                          <div
                            key={ex.id}
                            className={`p-3 rounded-2xl border flex items-center gap-3 transition-all ${
                              allDone
                                ? 'bg-[#CCFF00]/20 border-[#3F6212]/30'
                                : 'bg-slate-50 border-black/5'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => openExerciseDetail(ex.name, 'input')}
                              className="flex items-center gap-3 flex-1 min-w-0 text-left"
                            >
                              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-black/5 shrink-0 flex items-center justify-center">
                                <ExerciseSmallGif name={ex.name} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-black text-slate-900 truncate">{ex.name}</div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className={`text-xs font-bold ${allDone ? 'text-[#3F6212]' : 'text-slate-500'}`}>
                                    已完成 {doneCount} / {ex.sets.length} 組
                                  </span>
                                  {allDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#3F6212]" />}
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeExerciseFromSession(ex.id)}
                              className="w-9 h-9 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0"
                              aria-label={`移除 ${ex.name}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-600">尚未加入任何動作</p>
                    <p className="text-[11px] text-slate-500">請從下方動作庫點選要訓練的動作，或前往課表直接套用。</p>
                  </div>
                )}

                {/* 放棄確認內嵌條 */}
                {showDiscardConfirm && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2.5">
                    <p className="text-xs font-bold text-rose-800">確定要放棄這次尚未儲存的訓練嗎？</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDiscardConfirm(false)}
                        className="flex-1 min-h-[40px] rounded-xl bg-white border border-rose-200 text-slate-700 font-bold text-xs"
                      >
                        保留繼續練
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDiscardConfirm(false);
                          context?.discardWorkout();
                        }}
                        className="flex-1 min-h-[40px] rounded-xl bg-rose-600 text-white font-bold text-xs"
                      >
                        確定放棄
                      </button>
                    </div>
                  </div>
                )}

                {/* 工作台底部雙按鈕 */}
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => librarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="flex-1 min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>新增動作</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFinish()}
                    className="flex-[1.3] min-h-[48px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-sm flex items-center justify-center gap-1.5 border border-black/10 shadow-xs"
                  >
                    <Save className="w-4 h-4 stroke-[2.5]" />
                    <span>結束並儲存訓練</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. 動作庫（完整保留 6 大肌群 90+ 動作與 MP4/Poster） */}
            <div ref={librarySectionRef} className="space-y-4 pt-1">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-slate-900" />
                  <span>{session.isActive ? '加入動作至本次訓練' : '動作示範庫'}</span>
                </h2>
                <span className="text-xs font-semibold text-slate-500">點擊查看教學與記錄</span>
              </div>

              <div
                style={{ backgroundColor: lightTheme.card }}
                className="flex items-center gap-3 border border-black/8 rounded-2xl px-4 min-h-[48px] shadow-xs"
              >
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  placeholder="搜尋動作名稱（例：臥推、深蹲、下拉）..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent w-full text-sm font-bold outline-none placeholder:text-slate-400 text-slate-900"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-black"
                    aria-label="清除搜尋"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!searchTerm && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {Object.keys(ORGANIZED_EXERCISES).map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => {
                        setActiveCategory(cat);
                        preservedWorkoutState.activeCategory = cat;
                        preservedWorkoutState.scrollMain = 0;
                        preservedWorkoutState.scrollWindow = 0;
                        preservedWorkoutState.lastExerciseName = '';
                        preservedWorkoutState.shouldRestore = false;
                      }}
                      className={`shrink-0 min-h-[42px] px-4 rounded-xl text-xs font-black transition-all border ${
                        activeCategory === cat
                          ? 'bg-black text-white border-black shadow-xs'
                          : 'bg-slate-100 text-slate-700 border-black/5 hover:bg-slate-200'
                      }`}
                    >
                      {getMuscleGroupDisplay(cat as MuscleGroup).cn}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {searchTerm.trim() && !isExactMatch && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    data-exercise-name={searchTerm.trim()}
                    onClick={() => openExerciseDetail(searchTerm.trim(), session.isActive ? 'input' : 'guide')}
                    style={{ backgroundColor: lightTheme.card }}
                    className="p-4 rounded-2xl border border-black/8 flex items-center justify-between group shadow-xs"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#CCFF00] border border-black/10 flex items-center justify-center text-black shrink-0">
                        <PlusSquare className="w-5 h-5" />
                      </div>
                      <div className="text-left min-w-0">
                        <div className="text-[11px] font-bold text-[#3F6212]">建立自訂動作</div>
                        <div className="text-base font-black text-slate-900 truncate mt-0.5">{searchTerm}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#3F6212] shrink-0" />
                  </motion.button>
                )}

                {filteredExercises.map((exName) => {
                  const inSession = session.exercises.some((e) => e.name === exName);
                  return (
                    <motion.button
                      type="button"
                      key={exName}
                      data-exercise-name={exName}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => openExerciseDetail(exName, session.isActive && inSession ? 'input' : 'guide')}
                      className="p-3 rounded-2xl text-left bg-white border border-black/8 flex items-center gap-3.5 group hover:border-black/20 shadow-xs transition-all"
                    >
                      <div className="w-15 h-15 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-slate-50 shrink-0 flex items-center justify-center border border-black/5">
                        <ExerciseSmallGif name={exName} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-black text-slate-900 leading-snug truncate">
                          {exName}
                        </div>
                        <div className="text-xs font-semibold text-slate-500 mt-1 flex items-center gap-2">
                          <span>{getMuscleGroupDisplay(getMuscleGroup(exName)).cn}</span>
                          {inSession && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#CCFF00]/40 text-[#3F6212]">
                              已在本次訓練中
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : (
          /* ================= 單一訓練動作詳情頁（3 分頁：說明 / 記錄 / 圖表） ================= */
          <motion.div
            key="detail"
            ref={(node) => {
              if (node) resetDetailScrollToTop();
            }}
            onAnimationComplete={() => resetDetailScrollToTop()}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            className="space-y-3.5 pb-12"
          >
            {/* 頂部導覽列：返回按鈕 + 動作名稱 + 肌群標籤 */}
            <div className="flex items-center justify-between pt-1 min-h-[44px] gap-2">
              <button
                type="button"
                onClick={() => {
                  preservedWorkoutState.shouldRestore = true;
                  setActiveExerciseId(null);
                }}
                className="min-w-[44px] min-h-[44px] -ml-1.5 px-2 rounded-xl hover:bg-black/5 active:scale-95 transition-all shrink-0 flex items-center gap-0.5 text-black font-black text-sm"
                aria-label="返回動作列表"
              >
                <ChevronLeft className="w-6 h-6 text-black stroke-[2.8]" />
                <span className="hidden sm:inline">返回</span>
              </button>
              <div className="flex-1 text-center min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight truncate">
                  {currentDetailEx?.name}
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 shrink-0">
                {getMuscleGroupDisplay(getMuscleGroup(currentDetailEx?.name || '')).cn}
              </span>
            </div>

            {/* 三段式分頁控制器：固定名稱「說明」、「記錄」、「圖表」 */}
            <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1 select-none border border-black/5">
              <button
                type="button"
                onClick={() => setDetailTab('guide')}
                className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 ${
                  detailTab === 'guide'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>說明</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('input')}
                className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 ${
                  detailTab === 'input'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                <span>記錄</span>
                {currentDetailEx?.sets && currentDetailEx.sets.length > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-black leading-none ${
                      detailTab === 'input' ? 'bg-[#CCFF00] text-black' : 'bg-black/10 text-slate-700'
                    }`}
                  >
                    {currentDetailEx.sets.filter((s) => s.completed).length}/{currentDetailEx.sets.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('chart')}
                className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 ${
                  detailTab === 'chart'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>圖表</span>
              </button>
            </div>

            {/* 分頁 1：「說明」 */}
            {detailTab === 'guide' && (
              <div className="space-y-3.5">
                <div className="w-full bg-white rounded-2xl overflow-hidden flex items-center justify-center">
                  <ExerciseGifDisplay name={currentDetailEx?.name || ''} />
                </div>

                <div className="bg-white p-4 rounded-2xl border border-black/6 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-black">
                      <BookOpen className="w-4 h-4 stroke-[2.5]" />
                      <h3 className="text-sm font-black">動作要領與技巧</h3>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">標準動作規範</span>
                  </div>

                  <div className="space-y-2">
                    {exerciseMethodSections.map((sec, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl">
                        <span className="w-5 h-5 rounded-md bg-black text-[#CCFF00] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {sec.step}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-black text-slate-900 block mb-0.5">{sec.title}</span>
                          <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{sec.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 搜尋 YouTube（維持原本指定功能） */}
                <div className="pt-0.5">
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      `${currentDetailEx?.name || ''} 訓練教學`.trim()
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[48px] rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-all bg-black text-white hover:bg-neutral-900 border border-black/10"
                  >
                    <svg className="w-5 h-5 text-red-500 fill-current" viewBox="0 0 24 24">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                    <span>搜尋 YouTube</span>
                  </a>
                </div>
              </div>
            )}

            {/* 分頁 2：「記錄」 */}
            {detailTab === 'input' && currentDetailEx && (
              <div className="space-y-3">
                {/* 頂部計時條：清楚區分「訓練計時」與「組間休息」 */}
                <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-black/8 shadow-xs">
                  <button
                    type="button"
                    onClick={toggleWorkoutTimer}
                    className="min-h-[42px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center gap-2 transition-colors"
                    aria-label={timerStatus === 'running' ? '暫停訓練計時' : '開始或繼續訓練計時'}
                  >
                    <Clock className={`w-4 h-4 ${timerStatus === 'running' ? 'text-[#3F6212]' : 'text-slate-600'}`} />
                    <div className="text-left">
                      <span className="text-[10px] font-bold text-slate-500 block leading-none">
                        訓練計時{timerStatus === 'paused' ? '（已暫停）' : ''}
                      </span>
                      <span className="text-sm font-black text-slate-900 tabular-nums leading-tight">
                        {elapsedTime}
                      </span>
                    </div>
                    {timerStatus === 'running' ? (
                      <Pause className="w-3.5 h-3.5 text-slate-600 ml-1" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-black fill-current ml-1" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => context?.triggerRestTimer(90)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 text-white hover:bg-black active:scale-95 text-xs font-bold flex items-center gap-1.5 transition-all"
                  >
                    <Timer className="w-4 h-4 text-[#CCFF00]" />
                    <span>休息計時</span>
                  </button>
                </div>

                {/* 欄位標題：統一語系與單位，不重複中英文單位 */}
                <div className="flex items-center justify-between px-2.5 text-[11px] font-bold text-slate-500 select-none">
                  <div className="w-12 shrink-0 text-left">組數</div>
                  <div className="flex-[1.2] text-center">重量 (kg)</div>
                  <div className="flex-1 text-center">次數</div>
                  <div className="w-11 shrink-0 text-center">完成</div>
                </div>

                {/* 各組輸入卡片清單：嚴格維持 重量在左、次數在右 */}
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {currentDetailEx.sets.map((set, index) => (
                      <motion.div
                        key={set.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className={`p-2.5 rounded-2xl border transition-all ${
                          set.completed
                            ? 'bg-[#CCFF00]/35 border-[#3F6212]/40 shadow-xs'
                            : 'bg-white border-black/10 shadow-xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          {/* 1. 刪除與組數編號 */}
                          <div className="flex items-center gap-0.5 w-12 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdate({
                                  ...session,
                                  exercises: session.exercises.map((e) =>
                                    e.id !== currentDetailEx.id
                                      ? e
                                      : { ...e, sets: e.sets.filter((s) => s.id !== set.id) }
                                  )
                                });
                                triggerHapticSelection();
                              }}
                              className="w-7 h-10 rounded-lg text-slate-400 hover:text-rose-600 flex items-center justify-center active:scale-90 transition-colors"
                              aria-label={`刪除第 ${index + 1} 組`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-black text-slate-900 font-mono">
                              #{index + 1}
                            </span>
                          </div>

                          {/* 2. 重量欄位 (含 -2.5 / +2.5 kg 快速微調) */}
                          <div className="flex-[1.2] min-w-0 flex flex-col items-center">
                            <div className="flex items-center justify-center gap-1 w-full">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextW = Math.max(0, Number(((set.weight || 0) - 2.5).toFixed(1)));
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) =>
                                      ex.id === currentDetailEx.id
                                        ? {
                                            ...ex,
                                            sets: ex.sets.map((s) => (s.id === set.id ? { ...s, weight: nextW } : s))
                                          }
                                        : ex
                                    )
                                  });
                                  triggerHapticSelection();
                                }}
                                className="w-8 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/5 flex items-center justify-center text-slate-800 active:scale-90 shrink-0"
                                aria-label="減少 2.5 公斤"
                              >
                                <Minus className="w-3.5 h-3.5 stroke-[2.8]" />
                              </button>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                value={set.weight || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const newWeight = Math.max(0, Number(e.target.value));
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) => {
                                      if (ex.id === currentDetailEx.id) {
                                        const newSets = ex.sets.map((s, i) =>
                                          i >= index && !s.completed ? { ...s, weight: newWeight } : s
                                        );
                                        return { ...ex, sets: newSets };
                                      }
                                      return ex;
                                    })
                                  });
                                }}
                                className="w-12 sm:w-14 h-10 rounded-xl text-center text-sm sm:text-base font-black text-slate-900 bg-white border border-black/15 outline-none focus:border-black tabular-nums"
                                aria-label={`第 ${index + 1} 組重量（公斤）`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextW = Number(((set.weight || 0) + 2.5).toFixed(1));
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) =>
                                      ex.id === currentDetailEx.id
                                        ? {
                                            ...ex,
                                            sets: ex.sets.map((s) => (s.id === set.id ? { ...s, weight: nextW } : s))
                                          }
                                        : ex
                                    )
                                  });
                                  triggerHapticSelection();
                                }}
                                className="w-8 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/5 flex items-center justify-center text-slate-800 active:scale-90 shrink-0"
                                aria-label="增加 2.5 公斤"
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
                              </button>
                            </div>
                            {lastPerformedExercise?.sets[index] && (
                              <span className="text-[10px] font-semibold text-slate-500 mt-1">
                                上次 {lastPerformedExercise.sets[index].weight} kg
                              </span>
                            )}
                          </div>

                          {/* 3. 次數欄位 (含 -1 / +1 次微調) */}
                          <div className="flex-1 min-w-0 flex flex-col items-center">
                            <div className="flex items-center justify-center gap-1 w-full">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextR = Math.max(0, (set.reps || 0) - 1);
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) =>
                                      ex.id === currentDetailEx.id
                                        ? {
                                            ...ex,
                                            sets: ex.sets.map((s) => (s.id === set.id ? { ...s, reps: nextR } : s))
                                          }
                                        : ex
                                    )
                                  });
                                  triggerHapticSelection();
                                }}
                                className="w-8 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/5 flex items-center justify-center text-slate-800 active:scale-90 shrink-0"
                                aria-label="減少 1 次"
                              >
                                <Minus className="w-3.5 h-3.5 stroke-[2.8]" />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                value={set.reps || ''}
                                placeholder="0"
                                onChange={(e) =>
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) =>
                                      ex.id === currentDetailEx.id
                                        ? {
                                            ...ex,
                                            sets: ex.sets.map((s) =>
                                              s.id === set.id ? { ...s, reps: Math.max(0, Number(e.target.value)) } : s
                                            )
                                          }
                                        : ex
                                    )
                                  })
                                }
                                className="w-10 sm:w-12 h-10 rounded-xl text-center text-sm sm:text-base font-black text-slate-900 bg-white border border-black/15 outline-none focus:border-black tabular-nums"
                                aria-label={`第 ${index + 1} 組次數`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextR = (set.reps || 0) + 1;
                                  onUpdate({
                                    ...session,
                                    exercises: session.exercises.map((ex) =>
                                      ex.id === currentDetailEx.id
                                        ? {
                                            ...ex,
                                            sets: ex.sets.map((s) => (s.id === set.id ? { ...s, reps: nextR } : s))
                                          }
                                        : ex
                                    )
                                  });
                                  triggerHapticSelection();
                                }}
                                className="w-8 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/5 flex items-center justify-center text-slate-800 active:scale-90 shrink-0"
                                aria-label="增加 1 次"
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
                              </button>
                            </div>
                            {lastPerformedExercise?.sets[index] && (
                              <span className="text-[10px] font-semibold text-slate-500 mt-1">
                                上次 {lastPerformedExercise.sets[index].reps} 次
                              </span>
                            )}
                          </div>

                          {/* 4. 完成打勾按鈕（>= 44×44pt 舒適觸控熱區） */}
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              const newComp = !set.completed;
                              const activeSess = ensureSessionActive(session);
                              if (newComp && context) {
                                context.triggerRestTimer(90);
                                triggerHapticSuccess();
                              } else {
                                triggerHapticSelection();
                              }
                              onUpdate({
                                ...activeSess,
                                exercises: activeSess.exercises.map((ex) =>
                                  ex.id === currentDetailEx.id
                                    ? {
                                        ...ex,
                                        sets: ex.sets.map((s) =>
                                          s.id === set.id ? { ...s, completed: newComp } : s
                                        )
                                      }
                                    : ex
                                )
                              });
                            }}
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all border shadow-xs ${
                              set.completed
                                ? 'bg-black text-[#CCFF00] border-black'
                                : 'bg-slate-100 hover:bg-slate-200 border-black/10 text-slate-400'
                            }`}
                            aria-label={set.completed ? `取消完成第 ${index + 1} 組` : `完成第 ${index + 1} 組`}
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
                          </motion.button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {/* 新增組數按鈕置於組數清單底部（自然操作動線） */}
                <button
                  type="button"
                  onClick={() => {
                    const lastSet = currentDetailEx.sets[currentDetailEx.sets.length - 1];
                    onUpdate({
                      ...session,
                      exercises: session.exercises.map((ex) =>
                        ex.id === currentDetailEx.id
                          ? {
                              ...ex,
                              sets: [
                                ...ex.sets,
                                {
                                  id: crypto.randomUUID(),
                                  weight: lastSet?.weight || 0,
                                  reps: lastSet?.reps || 10,
                                  completed: false
                                }
                              ]
                            }
                          : ex
                      )
                    });
                    triggerHapticSelection();
                  }}
                  className="w-full min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 border border-black/5 active:scale-[0.98] transition-all"
                >
                  <PlusCircle className="w-4 h-4 stroke-[2.5]" />
                  <span>加一組</span>
                </button>

                {/* 底部雙操作：繼續選其他動作 vs 結束並儲存本次訓練 */}
                <div className="pt-2 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      preservedWorkoutState.shouldRestore = false;
                      setActiveExerciseId(null);
                    }}
                    className="flex-1 min-h-[50px] rounded-2xl bg-white border border-black/15 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                  >
                    <Flame className="w-4 h-4 text-[#3F6212]" />
                    <span>返回本次訓練</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFinish()}
                    className="flex-[1.3] min-h-[50px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-sm flex items-center justify-center gap-2 border border-black/10 shadow-sm active:scale-[0.98] transition-all"
                  >
                    <Save className="w-4 h-4 stroke-[2.5]" />
                    <span>結束並儲存訓練</span>
                  </button>
                </div>
              </div>
            )}

            {/* 分頁 3：「圖表」 */}
            {detailTab === 'chart' && (
              <div className="space-y-3">
                <ExercisePrChart
                  exerciseName={currentDetailEx?.name || ''}
                  history={context?.history || []}
                  onGoToLog={() => setDetailTab('input')}
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};