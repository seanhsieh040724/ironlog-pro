import React, { useState, useMemo, useContext, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { WorkoutSession, ExerciseEntry, SetEntry, MuscleGroup } from '../types';
import { 
  Plus, Minus, Trash2, Search, Save, PlusCircle, 
  Check, Target, ChevronRight, ChevronLeft, BookOpen, PlusSquare, Play, Timer,
  Pause, RotateCcw, TrendingUp, X, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { eachDayOfInterval, endOfWeek, format, isSameDay, startOfWeek } from 'date-fns';
import { ExerciseSmallGif } from './ExerciseSmallGif';
import { ExerciseGifDisplay } from './ExerciseGifDisplay';
import { ExercisePrChart } from './ExercisePrChart';
import { getMuscleGroup, getMuscleGroupDisplay, getExerciseMethod, EXERCISE_MEDIA_ALIASES } from '../utils/fitnessMath';
import { AppContext } from '../App';
import { lightTheme } from '../themeStyles';
import { WeekDateStrip } from './WeekDateStrip';
import { TodayMealsCard } from './TodayMealsCard';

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
  onStartWorkout: () => void;
  onDiscardWorkout: () => void;
  onFinish: () => boolean | void;
  onDetailOpenChange?: (isOpen: boolean) => void;
}

/**
 * 列表狀態保存結構（支援切換 Tab、重新 Mount 與條件渲染）
 */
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

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  session,
  onUpdate,
  onStartWorkout,
  onDiscardWorkout,
  onFinish,
  onDetailOpenChange
}) => {
  const context = useContext(AppContext);
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  // 保留選定的肌群分類與搜尋字串，即使切換 tab 或重新渲染也不會被重置
  const [activeCategory, setActiveCategory] = useState<string>(preservedWorkoutState.activeCategory);
  const [searchTerm, setSearchTerm] = useState(preservedWorkoutState.searchTerm);
  const [showFinishEmptyConfirm, setShowFinishEmptyConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // 通知父層是否處於動作詳情模式（進入詳情時隱藏全域標頭以釋放垂直空間）
  useEffect(() => {
    onDetailOpenChange?.(Boolean(activeExerciseId));
  }, [activeExerciseId, onDetailOpenChange]);

  useEffect(() => {
    return () => {
      onDetailOpenChange?.(false);
    };
  }, [onDetailOpenChange]);

  // 運動計時器狀態計算
  const timerStatus: 'idle' | 'running' | 'paused' = session?.timerStatus || (session?.timerStartedAt ? 'running' : 'idle');
  const [elapsedTime, setElapsedTime] = useState<string>(() => {
    if (!session) return "00:00";
    const accum = session.timerAccumulatedMs || 0;
    const currentMs = accum + (session.timerStartedAt && session.timerStatus !== 'paused' ? Math.max(0, Date.now() - session.timerStartedAt) : 0);
    return formatWorkoutDuration(currentMs);
  });

  // 精準運動計時器：利用 timestamp 差值與累積毫秒，無漂移且安全支援前景/背景與 Tab 切換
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

  // 保持 activeExerciseId 即時 ref，供非同步 frame / timeout 嚴格判定
  const activeExerciseIdRef = useRef<string | null>(activeExerciseId);
  activeExerciseIdRef.current = activeExerciseId;

  // 將捲動容器獨立重設至最上方（專供動作詳情頁）
  const resetDetailScrollToTop = useCallback(() => {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, []);

  const currentDetailEx = useMemo(() => session?.exercises.find(e => e.id === activeExerciseId), [session, activeExerciseId]);

  const lastPerformedExercise = useMemo(() => {
    if (!currentDetailEx || !context?.history) return null;
    // 找出歷史紀錄中該動作最近的一次（排除當前 session，雖然 history 通常不含當前）
    return context.history
      .filter(s => s.exercises.some(e => e.name === currentDetailEx.name))
      .sort((a, b) => b.startTime - a.startTime)[0]
      ?.exercises.find(e => e.name === currentDetailEx.name);
  }, [currentDetailEx?.name, context?.history]);

  // 動作詳情分頁：'guide' (說明) | 'input' (記錄) | 'chart' (圖表)
  const [detailTab, setDetailTab] = useState<'guide' | 'input' | 'chart'>('guide');
  const nextDetailTabRef = useRef<'guide' | 'input' | 'chart'>('guide');

  // 當使用者點進不同動作時，依來源決定開啟「說明」或「記錄」分頁
  useEffect(() => {
    if (activeExerciseId) {
      setDetailTab(nextDetailTabRef.current);
    }
  }, [activeExerciseId]);

  // 將運動方法文字結構化為步驟清單（準備姿勢、執行方式、注意事項）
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
    return [
      { step: 1, title: '動作要領與規範', content: raw }
    ];
  }, [currentDetailEx?.name]);

  // 同步分類與搜尋狀態至模組層，跨 Tab 與 Mount 保留
  useEffect(() => {
    preservedWorkoutState.activeCategory = activeCategory;
  }, [activeCategory]);

  useEffect(() => {
    preservedWorkoutState.searchTerm = searchTerm;
  }, [searchTerm]);

  // 當使用者在列表視圖（overview）滾動時，持續記錄目前捲動位置（詳情頁滾動絕對不寫入）
  useEffect(() => {
    if (activeExerciseId) return;

    const handleScroll = () => {
      // 若正在執行恢復動畫過程或處於非列表狀態，避免覆寫目標滾動值
      if (preservedWorkoutState.shouldRestore || activeExerciseIdRef.current) return;

      const mainEl = document.querySelector('main');
      const mainTop = mainEl ? mainEl.scrollTop : 0;
      const winTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

      preservedWorkoutState.scrollMain = mainTop;
      preservedWorkoutState.scrollWindow = winTop;
    };

    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.addEventListener('scroll', handleScroll, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (mainEl) mainEl.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeExerciseId]);

  // 執行精確滾動位置恢復（僅用於動作列表 Overview，嚴禁在詳情頁執行）
  const performScrollRestoration = useCallback(() => {
    // 雙重安全守衛：若當前在詳情頁，或未標記恢復，立即退出
    if (activeExerciseIdRef.current || !preservedWorkoutState.shouldRestore) return;

    const targetMain = preservedWorkoutState.scrollMain;
    const targetWin = preservedWorkoutState.scrollWindow;
    const targetEx = preservedWorkoutState.lastExerciseName;

    // 若原本在頂部且無特定動作目標，無須恢復
    if (targetMain <= 0 && targetWin <= 0 && !targetEx) {
      preservedWorkoutState.shouldRestore = false;
      return;
    }

    const mainEl = document.querySelector('main');

    const applyScroll = (): boolean => {
      // 隨時檢查：若使用者進入詳情頁，立即中止避免將詳情頁滾動到底部
      if (activeExerciseIdRef.current) return true;

      let applied = false;

      // 1. 恢復 <main> 獨立捲動容器之 scrollTop
      if (mainEl && targetMain > 0) {
        mainEl.scrollTop = targetMain;
        if (Math.abs(mainEl.scrollTop - targetMain) < 15) {
          applied = true;
        }
      }

      // 2. 恢復 window 捲動位置（相容 window scrolling 情境）
      if (targetWin > 0) {
        window.scrollTo(0, targetWin);
        const currentWin = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
        if (Math.abs(currentWin - targetWin) < 15) {
          applied = true;
        }
      }

      // 3. 雙重保險：若因佈局折疊無法抵達 targetMain，以目標動作卡片為錨點確保該動作進入畫面
      if (targetEx) {
        const exElement = document.querySelector(`[data-exercise-name="${targetEx}"]`);
        if (exElement) {
          if (!applied && mainEl && mainEl.scrollTop === 0) {
            exElement.scrollIntoView({ block: 'center', inline: 'nearest' });
            applied = true;
          }
        }
      }

      return applied;
    };

    // 立即嘗試一次
    applyScroll();

    // 隨幀重試以克服 Framer Motion 動畫過程及非同步渲染中 DOM 高度尚未齊備的問題
    let frameId: number;
    let count = 0;
    const maxFrames = 25; // 約 400ms，涵蓋動畫過渡期

    const step = () => {
      if (activeExerciseIdRef.current) return;
      count++;
      applyScroll();
      if (count < maxFrames && preservedWorkoutState.shouldRestore) {
        frameId = requestAnimationFrame(step);
      } else {
        preservedWorkoutState.shouldRestore = false;
      }
    };

    frameId = requestAnimationFrame(step);

    const timer = setTimeout(() => {
      if (!activeExerciseIdRef.current) {
        applyScroll();
      }
      preservedWorkoutState.shouldRestore = false;
    }, 380);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
    };
  }, []);

  // 當返回 overview 且標記需要恢復時，於 LayoutEffect 觸發列表位置恢復
  useLayoutEffect(() => {
    if (!activeExerciseId && preservedWorkoutState.shouldRestore) {
      const cleanup = performScrollRestoration();
      return cleanup;
    }
  }, [activeExerciseId, performScrollRestoration]);

  // 進入動作詳情時：徹底將捲動容器重設至頂部（標題、GIF 與運動方法），絕對從 0 開始
  useLayoutEffect(() => {
    if (activeExerciseId) {
      preservedWorkoutState.shouldRestore = false;
      resetDetailScrollToTop();

      let frameId: number;
      let count = 0;
      const step = () => {
        count++;
        resetDetailScrollToTop();
        if (count < 12) {
          frameId = requestAnimationFrame(step);
        }
      };
      frameId = requestAnimationFrame(step);

      const t1 = setTimeout(resetDetailScrollToTop, 50);
      const t2 = setTimeout(resetDetailScrollToTop, 150);

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [activeExerciseId, resetDetailScrollToTop]);

  const addExercise = (name: string, openTab?: 'guide' | 'input' | 'chart') => {
    // 進入動作詳情前：立即擷取目前列表的實際捲動位置與目標動作
    const mainEl = document.querySelector('main');
    const mainTop = mainEl ? mainEl.scrollTop : 0;
    const winTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    preservedWorkoutState.scrollMain = mainTop;
    preservedWorkoutState.scrollWindow = winTop;
    preservedWorkoutState.activeCategory = activeCategory;
    preservedWorkoutState.searchTerm = searchTerm;
    preservedWorkoutState.lastExerciseName = name;
    preservedWorkoutState.shouldRestore = false;

    resetDetailScrollToTop();

    // 若訓練進行中，預設直接進入「記錄」分頁；未開始訓練瀏覽動作庫時先顯示「說明」
    nextDetailTabRef.current = openTab || (session?.isActive ? 'input' : 'guide');

    // 若目前訓練階段已存在該動作，直接開啟既有卡片避免重複建立空白組數
    const existingEx = session?.exercises.find(e => e.name === name);
    if (existingEx) {
      setActiveExerciseId(existingEx.id);
      return;
    }

    const newExId = crypto.randomUUID();
    const muscle = getMuscleGroup(name);
    onUpdate({ 
      ...session!, 
      exercises: [
        ...session!.exercises, 
        { 
          id: newExId, 
          name: name, 
          muscleGroup: muscle, 
          sets: Array.from({ length: 4 }).map(() => ({ 
            id: crypto.randomUUID(), 
            weight: 0, 
            reps: 10, 
            completed: false 
          })) 
        }
      ] 
    });
    setActiveExerciseId(newExId);
  };

  const startWorkoutTimer = useCallback(() => {
    if (!session || session.timerStatus === 'running') return;
    const now = Date.now();
    onUpdate({
      ...session,
      timerStartedAt: now,
      timerAccumulatedMs: session.timerAccumulatedMs || 0,
      timerStatus: 'running'
    });
  }, [session, onUpdate]);

  const pauseWorkoutTimer = useCallback(() => {
    if (!session || session.timerStatus !== 'running') return;
    const now = Date.now();
    const elapsedSinceStart = session.timerStartedAt ? Math.max(0, now - session.timerStartedAt) : 0;
    const totalAccum = (session.timerAccumulatedMs || 0) + elapsedSinceStart;
    onUpdate({
      ...session,
      timerStartedAt: null,
      timerAccumulatedMs: totalAccum,
      timerStatus: 'paused'
    });
  }, [session, onUpdate]);

  const resumeWorkoutTimer = useCallback(() => {
    if (!session || session.timerStatus !== 'paused') return;
    const now = Date.now();
    onUpdate({
      ...session,
      timerStartedAt: now,
      timerAccumulatedMs: session.timerAccumulatedMs || 0,
      timerStatus: 'running'
    });
  }, [session, onUpdate]);

  const resetWorkoutTimer = useCallback(() => {
    if (!session) return;
    onUpdate({
      ...session,
      timerStartedAt: null,
      timerAccumulatedMs: 0,
      timerStatus: 'idle'
    });
    setElapsedTime("00:00");
  }, [session, onUpdate]);

  const filteredExercises = useMemo(() => {
    if (searchTerm) {
      const term = searchTerm.trim().toLowerCase();
      return EXERCISE_DATABASE.filter(ex => {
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
    return EXERCISE_DATABASE.some(ex => {
      if (ex.toLowerCase() === term) return true;
      for (const [oldName, targetName] of Object.entries(EXERCISE_MEDIA_ALIASES)) {
        if ((oldName.toLowerCase() === term || targetName.toLowerCase() === term) && ex === targetName) {
          return true;
        }
      }
      return false;
    });
  }, [searchTerm]);

  const [homeDate, setHomeDate] = useState(() => new Date());
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    if (!session?.isActive) setLibraryOpen(false);
  }, [session?.isActive]);

  const weekHome = useMemo(() => {
    const history = context?.history || [];
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) });
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
    const bars = days.map(day => {
      const sessions = history.filter(item => isSameDay(new Date(item.startTime), day));
      const volume = sessions.reduce((sum, item) => (
        sum + item.exercises.reduce((exSum, ex) => (
          exSum + ex.sets.reduce((setSum, set) => setSum + (set.completed ? (set.weight || 0) * (set.reps || 0) : 0), 0)
        ), 0)
      ), 0);
      return {
        key: format(day, 'yyyy-MM-dd'),
        name: dayNames[day.getDay()],
        date: day.getDate(),
        volume,
        isToday: isSameDay(day, new Date())
      };
    });
    const lastTrained = new Map<string, number>();
    const noteMuscle = (name: string, at: number) => {
      const label = getMuscleGroupDisplay(getMuscleGroup(name)).cn;
      const prev = lastTrained.get(label) || 0;
      if (at > prev) lastTrained.set(label, at);
    };
    history.forEach(item => {
      item.exercises.forEach(ex => {
        if (ex.sets.some(set => set.completed)) noteMuscle(ex.name, item.endTime || item.startTime);
      });
    });
    session?.exercises.forEach(ex => {
      if (ex.sets.some(set => set.completed)) noteMuscle(ex.name, Date.now());
    });
    const recoveryHours = 48;
    const trainedRecovery = new Map([...lastTrained.entries()].map(([name, at]) => {
      const hours = Math.max(0, (Date.now() - at) / 3600000);
      return [name, Math.min(100, Math.round((hours / recoveryHours) * 100))] as const;
    }));
    const muscles = ['胸部', '背部', '肩部', '腿部', '手臂', '核心']
      .map(name => ({ name, pct: trainedRecovery.get(name) ?? 100 }))
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 3);
    const total = bars.reduce((sum, day) => sum + day.volume, 0);
    const max = Math.max(1, ...bars.map(day => day.volume));
    const markedDates = history.map(item => new Date(item.startTime));
    const weekSessions = history.filter(item => item.startTime >= start.getTime());
    const weekMinutes = weekSessions.reduce((sum, item) => {
      const begin = item.timerStartedAt || item.startTime;
      const done = item.endTime || item.startTime;
      return sum + Math.max(0, Math.round((done - begin) / 60000));
    }, 0);
    return { bars, muscles, total, max, markedDates, weekSessions: weekSessions.length, weekMinutes };
  }, [context?.history, session]);

  const featuredRoutine = context?.customRoutines?.[0];
  const previewExercises = useMemo(() => {
    const names: string[] = [];
    const pushName = (name: string) => {
      if (name && !names.includes(name)) names.push(name);
    };
    [...(context?.history || [])].reverse().forEach(item => item.exercises.forEach(ex => pushName(ex.name)));
    featuredRoutine?.exercises.forEach(item => pushName(item.name));
    ['槓鈴平板臥推', '高位下拉', '槓鈴深蹲', '坐姿啞鈴肩推', '槓鈴彎舉'].forEach(pushName);
    return names.slice(0, 5);
  }, [context?.history, featuredRoutine]);
  const featuredExercises = previewExercises;
  const latestWeight = context?.bodyMetrics?.[0];
  const progressPhotos = (() => {
    try {
      return JSON.parse(localStorage.getItem('ironlog_progress_photos') || '{}') as { before?: string; now?: string };
    } catch {
      return {};
    }
  })();
  const userName = localStorage.getItem('ironlog_user_name') || '';

  const startSelfLog = () => {
    setLibraryOpen(true);
    onStartWorkout();
    requestAnimationFrame(() => {
      document.getElementById('exercise-library')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  if (!session) return null;

  const totalCompletedSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter(s => s.completed).length,
    0
  );

  const resetAndDiscardSession = () => {
    setShowFinishEmptyConfirm(false);
    setShowDiscardConfirm(false);
    preservedWorkoutState.shouldRestore = false;
    preservedWorkoutState.scrollMain = 0;
    preservedWorkoutState.scrollWindow = 0;
    preservedWorkoutState.lastExerciseName = '';
    setActiveExerciseId(null);
    onDiscardWorkout();
    context?.showToast('已結束訓練', 'info');
  };

  const handleAttemptFinish = () => {
    if (totalCompletedSets === 0) {
      setShowFinishEmptyConfirm(true);
      return;
    }
    const result = onFinish();
    if (result !== false) {
      preservedWorkoutState.shouldRestore = false;
      preservedWorkoutState.scrollMain = 0;
      preservedWorkoutState.scrollWindow = 0;
      preservedWorkoutState.lastExerciseName = '';
      setActiveExerciseId(null);
    }
  };

  // 更新某組重量並選擇性套用到後方尚未完成的組數
  const updateSetWeight = (exerciseId: string, setIndex: number, rawWeight: number) => {
    const cleanWeight = Math.max(0, Math.round(rawWeight * 10) / 10);
    onUpdate({
      ...session,
      exercises: session.exercises.map(ex => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, i) => {
            if (i === setIndex || (i > setIndex && !s.completed)) {
              return { ...s, weight: cleanWeight };
            }
            return s;
          })
        };
      })
    });
  };

  // 更新某組次數
  const updateSetReps = (exerciseId: string, setId: string, rawReps: number) => {
    const cleanReps = Math.max(0, Math.round(rawReps));
    onUpdate({
      ...session,
      exercises: session.exercises.map(ex => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, reps: cleanReps } : s)
        };
      })
    });
  };

  return (
    <div className="relative min-h-screen">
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
            initial={{ opacity: 0, x: -20 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: -20 }} 
            className="space-y-5 pb-32"
          >
            {/* 一次訓練主操作卡片：未開始時顯示「開始訓練」，進行中顯示「本次訓練狀態」 */}
            {!session.isActive ? (
              <div className="space-y-3 pb-16">
                <WeekDateStrip
                  selectedDate={homeDate}
                  onSelect={setHomeDate}
                  markedDates={weekHome.markedDates}
                />

                <section className="pt-3 pb-1 text-center">
                  <div className="inline-flex items-center rounded-full bg-white px-3 py-1 text-[12px] text-slate-500 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    {userName ? `Made for ${userName}` : '今日訓練'} · {format(homeDate, 'M月d日')}
                  </div>
                  <h2 className="mt-3 text-[20px] font-semibold tracking-tight text-slate-900 leading-snug">
                    今天可以開始記錄訓練
                  </h2>
                  <div className="mt-4 flex items-center justify-center">
                    {featuredExercises.map((name, index) => (
                      <div
                        key={name}
                        className="w-14 h-14 rounded-full bg-white border border-black/5 overflow-hidden shadow-sm"
                        style={{ marginLeft: index === 0 ? 0 : -10, zIndex: featuredExercises.length - index }}
                      >
                        <ExerciseSmallGif name={name} />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={startSelfLog}
                    className="mt-5 w-full h-12 rounded-[12px] bg-[#CCFF00] text-black text-[16px] font-semibold"
                  >
                    開始重量訓練
                  </button>
                </section>

                <TodayMealsCard onOpenDiet={() => context?.navigateTab?.('diet')} />

                <button
                  type="button"
                  onClick={() => context?.navigateTab?.('history')}
                  className="w-full bg-white rounded-[18px] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[17px] font-semibold text-slate-900">訓練目標</span>
                    <span className="flex items-center gap-1 text-[15px] text-slate-500 tabular-nums">
                      {Math.min(weekHome.weekSessions, 3)}/3
                      <ChevronRight className="w-5 h-5 text-slate-300" />
                    </span>
                  </div>
                  <div className="mt-4 flex items-center">
                    {[0, 1, 2].map(index => (
                      <React.Fragment key={index}>
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] ${weekHome.weekSessions > index ? 'bg-[#CCFF00] text-black' : 'bg-[#F2F2F7] text-slate-400'}`}>
                          {index + 1}
                        </span>
                        {index < 2 && <span className={`flex-1 h-0.5 ${weekHome.weekSessions > index + 1 ? 'bg-[#CCFF00]' : 'bg-[#E5E5EA]'}`} />}
                      </React.Fragment>
                    ))}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => context?.navigateTab?.('history')}
                  className="w-full bg-white rounded-[18px] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[17px] font-semibold text-slate-900">
                      <Clock className="w-4 h-4 text-slate-400" />
                      時間分析
                    </span>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="mt-2 text-[15px] text-slate-500">
                    平均 <span className="text-[22px] font-semibold text-slate-900 tabular-nums">{weekHome.weekSessions > 0 ? Math.round(weekHome.weekMinutes / weekHome.weekSessions) : 0}</span> 分鐘
                  </div>
                  <div className="text-[13px] text-slate-400 mt-0.5">
                    {weekHome.weekSessions > 0 ? `本週 ${weekHome.weekSessions} 次 · ${weekHome.weekMinutes} 分鐘` : '本週尚無紀錄'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => context?.navigateTab?.('profile')}
                  className="w-full bg-white rounded-[18px] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[17px] font-semibold text-slate-900">體重</span>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="mt-2 text-[28px] font-semibold tracking-tight text-slate-900 tabular-nums leading-none">
                    {latestWeight?.weight ? latestWeight.weight : '--'}
                    <span className="text-[15px] font-normal text-slate-400 ml-1">kg</span>
                  </div>
                  <div className="text-[12px] text-slate-400 mt-1.5">
                    {latestWeight?.weight ? `最後更新：${format(new Date(latestWeight.date), 'yyyy-MM-dd HH:mm')}` : '尚未記錄'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => context?.navigateTab?.('profile')}
                  className="w-full bg-white rounded-[18px] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[17px] font-semibold text-slate-900">體態紀錄</span>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    {(['before', 'now'] as const).map(slot => (
                      <div key={slot} className="rounded-[12px] border border-dashed border-slate-200 aspect-[3/4] overflow-hidden bg-[#FAFAFA] flex flex-col items-center justify-center">
                        {progressPhotos[slot] ? (
                          <img src={progressPhotos[slot]} alt={slot === 'before' ? '之前' : '現在'} className="w-full h-full object-cover" />
                        ) : (
                          <>
                            <Plus className="w-7 h-7 text-slate-400" />
                            <span className="mt-2 text-[13px] text-slate-400">{slot === 'before' ? '之前' : '現在'}</span>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => context?.navigateTab?.('routines')}
                  className="w-full bg-white rounded-[18px] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[17px] font-semibold text-slate-900">課表</span>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="text-[13px] text-slate-400 mt-1">將常用動作儲存為課表</div>
                </button>

                <button
                  type="button"
                  onClick={startSelfLog}
                  className="fixed left-1/2 -translate-x-1/2 z-40 h-11 px-5 rounded-full bg-black text-white text-[15px] font-semibold shadow-lg flex items-center gap-1"
                  style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
                >
                  <Plus className="w-4 h-4" />
                  記錄運動
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-[28px] p-4 sm:p-5 border-2 border-black shadow-sm space-y-3.5">
                {/* 進行中狀態列 */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-500 leading-none">運動時間</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-2xl font-black text-slate-900 tabular-nums leading-none">
                        {elapsedTime}
                      </span>
                      <button
                        type="button"
                        onClick={timerStatus === 'running' ? pauseWorkoutTimer : (timerStatus === 'paused' ? resumeWorkoutTimer : startWorkoutTimer)}
                        className="h-7 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-black text-slate-800 flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                      >
                        {timerStatus === 'running' ? (
                          <>
                            <Pause className="w-3 h-3 fill-current" />
                            <span>暫停</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>繼續</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAttemptFinish}
                    className="h-11 px-4 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-sm active:scale-95 transition-all shadow-xs shrink-0 cursor-pointer"
                  >
                    完成
                  </button>
                </div>

                {/* 本次訓練摘要與放棄按鈕 */}
                <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                  <span className="tabular-nums">
                    已加入 <strong className="text-slate-900">{session.exercises.length}</strong> 項動作 · 已完成 <strong className="text-slate-900">{totalCompletedSets}</strong> 組
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (totalCompletedSets === 0) {
                        resetAndDiscardSession();
                      } else {
                        setShowDiscardConfirm(true);
                      }
                    }}
                    className="text-xs text-slate-400 hover:text-red-600 font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    取消訓練
                  </button>
                </div>

                {/* 本次訓練已加入的動作清單 */}
                {session.exercises.length > 0 ? (
                  <div className="space-y-2 pt-0.5">
                    {session.exercises.map(ex => {
                      const doneCount = ex.sets.filter(s => s.completed).length;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            nextDetailTabRef.current = 'input';
                            setActiveExerciseId(ex.id);
                          }}
                          className="w-full p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-black/5 flex items-center justify-between gap-3 active:scale-[0.99] transition-all text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-black/5 shrink-0 flex items-center justify-center">
                              <ExerciseSmallGif name={ex.name} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-black text-slate-900 truncate">{ex.name}</div>
                              <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                                已完成 {doneCount} / {ex.sets.length} 組
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-xs font-black text-slate-700 shrink-0">
                            <span>記錄</span>
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2.5 text-center">
                    請從下方動作庫點選第一個動作，加入本次訓練並開始記錄。
                  </p>
                )}
              </div>
            )}

            {/* 動作庫區塊：從重量訓練進入後才顯示 */}
            {(session.isActive || libraryOpen) && (
            <div id="exercise-library" className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-black text-slate-900">
                  {session.isActive ? '新增動作到本次訓練' : '動作庫'}
                </h3>
                <span className="text-xs text-slate-400">
                  點選動作查看教學或記錄
                </span>
              </div>

              <div style={{ backgroundColor: lightTheme.card }} className="flex items-center gap-3 border border-black/8 rounded-2xl px-4 h-12 shadow-2xs">
                <Search className="w-5 h-5 text-slate-500 shrink-0" />
                <input 
                  placeholder="搜尋動作名稱..." 
                  value={searchTerm} 
                  onChange={e => setSearchTerm(e.target.value)} 
                  className="bg-transparent w-full text-sm font-bold outline-none placeholder:text-slate-400" 
                  style={{ color: lightTheme.text }}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-black"
                    aria-label="清除搜尋"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!searchTerm && (
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {Object.keys(ORGANIZED_EXERCISES).map(cat => (
                    <button 
                      key={cat} 
                      onClick={() => {
                        setActiveCategory(cat);
                        preservedWorkoutState.activeCategory = cat;
                        preservedWorkoutState.scrollMain = 0;
                        preservedWorkoutState.scrollWindow = 0;
                        preservedWorkoutState.lastExerciseName = '';
                        preservedWorkoutState.shouldRestore = false;
                        const mainEl = document.querySelector('main');
                        if (mainEl) mainEl.scrollTop = 0;
                        window.scrollTo(0, 0);
                      }} 
                      className={`shrink-0 px-5 py-2.5 rounded-xl text-[12px] font-black uppercase tracking-widest transition-all border ${activeCategory === cat ? 'bg-black text-white border-black' : 'bg-slate-100 text-black border-black/5'}`}
                      style={activeCategory === cat ? { backgroundColor: '#000000', color: '#FFFFFF' } : {}}
                    >
                      {getMuscleGroupDisplay(cat as MuscleGroup).cn}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                {searchTerm.trim() && !isExactMatch && (
                  <motion.button 
                    whileTap={{ scale: 0.95 }} 
                    data-exercise-name={searchTerm.trim()}
                    onClick={() => addExercise(searchTerm.trim())} 
                    style={{ backgroundColor: lightTheme.card }}
                    className="p-5 rounded-[20px] border border-black/5 flex items-center justify-between group shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      <div style={{ backgroundColor: lightTheme.accent }} className="w-10 h-10 rounded-xl flex items-center justify-center text-black">
                        <PlusSquare className="w-6 h-6" />
                      </div>
                      <div className="text-left overflow-hidden">
                        <div className="text-[12px] font-black uppercase tracking-widest leading-none text-black">建立自訂動作</div>
                        <div style={{ color: lightTheme.text }} className="text-lg font-black uppercase leading-tight mt-1.5 pr-2">{searchTerm}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#82CC00] stroke-[3]" />
                  </motion.button>
                )}

                {filteredExercises.map(exName => (
                  <motion.button 
                    key={exName} 
                    data-exercise-name={exName}
                    whileTap={{ scale: 0.95 }} 
                    onClick={() => addExercise(exName)} 
                    style={{ backgroundColor: lightTheme.card }}
                    className="p-3 rounded-[20px] text-left border border-black/5 flex items-center gap-4 group active:border-black/20 shadow-sm"
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center border border-black/5">
                      <ExerciseSmallGif name={exName} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div style={{ color: lightTheme.text }} className="text-[16px] font-black uppercase leading-tight py-0.5 pr-1">
                        {exName}
                      </div>
                      <div className="text-[11px] font-bold text-black uppercase tracking-widest mt-1.5 flex items-center justify-between">
                        {getMuscleGroupDisplay(getMuscleGroup(exName)).cn}
                        <Plus className="w-3.5 h-3.5 text-[#82CC00] stroke-[3] opacity-0 group-active:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
            )}
          </motion.div>
        ) : (
          <motion.div 
            key="detail" 
            ref={(node) => {
              if (node) {
                resetDetailScrollToTop();
              }
            }}
            onAnimationComplete={() => {
              resetDetailScrollToTop();
            }}
            initial={{ opacity: 0, x: 20 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: 20 }} 
            className="space-y-3 pb-32"
          >
            {/* 緊湊頂部導覽列：返回按鈕 + 動作名稱 + 肌群文字（不再疊加全域日期標頭） */}
            <div className="flex items-center justify-between gap-2 min-h-[44px]">
              <button 
                type="button"
                onClick={() => {
                  preservedWorkoutState.shouldRestore = true;
                  setActiveExerciseId(null);
                }} 
                className="w-11 h-11 -ml-2 rounded-xl hover:bg-black/5 active:scale-95 transition-all shrink-0 flex items-center justify-center text-black cursor-pointer"
                title="返回動作清單"
                aria-label="返回動作清單"
              >
                <ChevronLeft className="w-6 h-6 text-black stroke-[3]" />
              </button>
              <div className="flex-1 text-center min-w-0">
                <h2 style={{ color: lightTheme.text }} className="text-lg sm:text-xl font-black tracking-tight truncate">
                  {currentDetailEx?.name}
                </h2>
              </div>
              <div className="shrink-0 text-xs font-bold text-slate-500 pr-1">
                {getMuscleGroupDisplay(getMuscleGroup(currentDetailEx?.name || '')).cn}
              </div>
            </div>

            {detailTab === 'guide' && (
              <div className="w-full bg-white rounded-2xl overflow-hidden flex items-center justify-center border border-black/5">
                <ExerciseGifDisplay
                  name={currentDetailEx?.name || ''}
                  className="w-full h-auto max-h-[280px] object-contain rounded-2xl block select-none mx-auto bg-white"
                  containerClassName="relative overflow-hidden rounded-2xl flex items-center justify-center bg-white min-h-[220px]"
                />
              </div>
            )}

            {/* 三段式分頁控制器：說明 / 記錄 / 圖表 */}
            <div className="bg-slate-100 p-1 rounded-2xl flex items-center justify-between gap-1 select-none border border-black/5">
              <button
                type="button"
                onClick={() => setDetailTab('guide')}
                className={`flex-1 h-10 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  detailTab === 'guide'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black hover:bg-black/5'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>說明</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('input')}
                className={`flex-1 h-10 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  detailTab === 'input'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black hover:bg-black/5'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                <span>記錄</span>
                {currentDetailEx?.sets && currentDetailEx.sets.length > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black tabular-nums ${
                    detailTab === 'input' ? 'bg-[#CCFF00] text-black' : 'bg-black/10 text-slate-700'
                  }`}>
                    {currentDetailEx.sets.filter(s => s.completed).length}/{currentDetailEx.sets.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('chart')}
                className={`flex-1 h-10 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  detailTab === 'chart'
                    ? 'bg-black text-white shadow-xs'
                    : 'text-slate-600 hover:text-black hover:bg-black/5'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>圖表</span>
              </button>
            </div>

            {/* 分頁 1：「說明」 */}
            {detailTab === 'guide' && (
              <div className="space-y-3">
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-black/5 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-black">
                      <BookOpen className="w-4 h-4 text-black stroke-[2.5]" />
                      <h3 className="text-xs sm:text-sm font-black tracking-wider">動作要領與技巧</h3>
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">標準動作規範</span>
                  </div>

                  <div className="space-y-2 pt-0.5">
                    {exerciseMethodSections.map((sec, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 bg-slate-50/80 p-2.5 rounded-xl">
                        <span className="w-4 h-4 rounded-md bg-black text-[#CCFF00] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {sec.step}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-black text-black block mb-0.5">{sec.title}</span>
                          <p className="text-xs sm:text-[13px] text-slate-700 font-medium leading-relaxed">
                            {sec.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      const exName = currentDetailEx?.name || '';
                      const query = `${exName} 訓練教學`.trim();
                      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
                      const win = window.open(url, '_blank', 'noopener,noreferrer');
                      if (!win) {
                        const link = document.createElement('a');
                        link.href = url;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.click();
                      }
                    }}
                    className="w-full h-12 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs active:scale-95 transition-all cursor-pointer bg-black text-white hover:bg-neutral-900 border border-black/10"
                  >
                    <svg className="w-5 h-5 text-red-600 fill-current" viewBox="0 0 24 24">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                    </svg>
                    <span>搜尋 YouTube</span>
                  </button>
                </div>
              </div>
            )}

            {/* 分頁 2：「記錄」- 44pt 單手友善組數記錄、±2.5kg 與 ±1 次一致操作、新增組數置於底部 */}
            {detailTab === 'input' && (
              <div className="space-y-2.5">
                {/* 精簡單行運動計時列 */}
                <div className="flex items-center justify-between bg-slate-50 px-3 py-1.5 rounded-xl border border-black/5">
                  <div className="flex items-center gap-2">
                    <Timer className={`w-4 h-4 ${timerStatus === 'running' ? 'animate-pulse text-[#82CC00]' : 'text-slate-700'}`} />
                    <span className="text-sm font-black text-slate-900 tabular-nums">{elapsedTime}</span>
                    <div className="flex items-center gap-1 ml-1">
                      {timerStatus === 'idle' && (
                        <button 
                          type="button"
                          onClick={onStartWorkout} 
                          className="flex items-center gap-1 text-black text-xs font-black px-2.5 h-8 rounded-lg bg-white border border-black/10 hover:border-black/30 active:scale-95 transition-all cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" /> 開始計時
                        </button>
                      )}
                      {timerStatus === 'running' && (
                        <>
                          <button 
                            type="button"
                            onClick={pauseWorkoutTimer} 
                            className="flex items-center gap-1 text-black text-xs font-black px-2.5 h-8 rounded-lg bg-white border border-black/10 hover:border-black/30 active:scale-95 transition-all cursor-pointer"
                          >
                            <Pause className="w-3 h-3 fill-current" /> 暫停
                          </button>
                          <button 
                            type="button"
                            onClick={resetWorkoutTimer} 
                            className="flex items-center gap-1 text-slate-600 hover:text-black text-xs font-bold px-2 h-8 rounded-lg hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> 重設
                          </button>
                        </>
                      )}
                      {timerStatus === 'paused' && (
                        <>
                          <button 
                            type="button"
                            onClick={resumeWorkoutTimer} 
                            className="flex items-center gap-1 text-black text-xs font-black px-2.5 h-8 rounded-lg bg-white border border-black/10 hover:border-black/30 active:scale-95 transition-all cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" /> 繼續
                          </button>
                          <button 
                            type="button"
                            onClick={resetWorkoutTimer} 
                            className="flex items-center gap-1 text-slate-600 hover:text-black text-xs font-bold px-2 h-8 rounded-lg hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> 重設
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    已完成 {currentDetailEx!.sets.filter(s => s.completed).length}/{currentDetailEx!.sets.length} 組
                  </span>
                </div>

                {/* 欄位標題（僅表頭標示單位，各列不重複顯示 kg / 次） */}
                <div className="flex items-center gap-1.5 px-2.5 pt-1 text-[11px] font-bold text-slate-500 select-none">
                  <div className="w-9 shrink-0 text-center">組數</div>
                  <div className="flex-[1.15] min-w-0 text-center">重量 (kg) · ±2.5</div>
                  <div className="flex-1 min-w-0 text-center">次數 · ±1</div>
                  <div className="w-11 shrink-0 text-center">完成</div>
                </div>

                {/* 各組輸入卡片清單 */}
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {currentDetailEx!.sets.map((set, index) => {
                      const prevSet = lastPerformedExercise?.sets[index];
                      return (
                        <motion.div 
                          key={set.id}
                          layout
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ 
                            opacity: 1, 
                            y: 0, 
                            scale: set.completed ? [1, 1.015, 1] : 1 
                          }}
                          exit={{ opacity: 0, scale: 0.95, y: -10, transition: { duration: 0.15 } }}
                          className={`relative p-2 sm:p-2.5 pt-3 rounded-2xl border transition-all ${
                            set.completed 
                              ? 'bg-[#CCFF00] border-black/80 shadow-xs' 
                              : 'bg-white border-slate-200 shadow-2xs'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onUpdate({
                              ...session,
                              exercises: session.exercises.map(e => e.id !== currentDetailEx!.id ? e : {
                                ...e,
                                sets: e.sets.filter(s => s.id !== set.id)
                              })
                            })}
                            className="absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-black active:scale-90"
                            title="刪除此組"
                            aria-label={`刪除第 ${index + 1} 組`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center gap-1.5 pl-4">
                            <div className="w-8 shrink-0 flex items-center justify-center">
                              <span className="text-xs font-black text-slate-900 font-mono tabular-nums leading-none">
                                #{index + 1}
                              </span>
                            </div>

                            {/* 2. 重量控制欄位（±2.5kg，44px 高度觸控友善） */}
                            <div className={`flex-[1.15] min-w-0 h-11 rounded-xl border flex items-center overflow-hidden ${
                              set.completed ? 'bg-white/95 border-black/25' : 'bg-slate-50 border-slate-300/80'
                            }`}>
                              <button
                                type="button"
                                onClick={() => updateSetWeight(currentDetailEx!.id, index, (set.weight || 0) - 2.5)}
                                className="w-8 sm:w-9 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-r border-black/10 shrink-0 cursor-pointer"
                                title="減 2.5 公斤"
                                aria-label="減少 2.5 公斤"
                              >
                                <Minus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                              <input 
                                type="number" 
                                step="0.5"
                                inputMode="decimal"
                                value={set.weight || ''} 
                                placeholder="0" 
                                onChange={(e) => updateSetWeight(currentDetailEx!.id, index, Number(e.target.value))} 
                                style={{ color: '#000000' }}
                                className="flex-1 min-w-0 w-full h-full bg-transparent text-center text-base font-black tabular-nums outline-none px-0.5 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() => updateSetWeight(currentDetailEx!.id, index, (set.weight || 0) + 2.5)}
                                className="w-8 sm:w-9 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-l border-black/10 shrink-0 cursor-pointer"
                                title="加 2.5 公斤"
                                aria-label="增加 2.5 公斤"
                              >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                            </div>

                            {/* 3. 次數控制欄位（±1次，與重量一致的 44px 高度分段按鈕） */}
                            <div className={`flex-1 min-w-0 h-11 rounded-xl border flex items-center overflow-hidden ${
                              set.completed ? 'bg-white/95 border-black/25' : 'bg-slate-50 border-slate-300/80'
                            }`}>
                              <button
                                type="button"
                                onClick={() => updateSetReps(currentDetailEx!.id, set.id, (set.reps || 0) - 1)}
                                className="w-8 sm:w-9 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-r border-black/10 shrink-0 cursor-pointer"
                                title="減 1 次"
                                aria-label="減少 1 次"
                              >
                                <Minus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                              <input 
                                type="number" 
                                inputMode="numeric"
                                value={set.reps || ''} 
                                placeholder="0" 
                                onChange={(e) => updateSetReps(currentDetailEx!.id, set.id, Number(e.target.value))} 
                                style={{ color: '#000000' }}
                                className="flex-1 min-w-0 w-full h-full bg-transparent text-center text-base font-black tabular-nums outline-none px-0.5 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() => updateSetReps(currentDetailEx!.id, set.id, (set.reps || 0) + 1)}
                                className="w-8 sm:w-9 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-l border-black/10 shrink-0 cursor-pointer"
                                title="加 1 次"
                                aria-label="增加 1 次"
                              >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                            </div>

                            {/* 4. 完成確認鈕（完整 44×44pt、高對比視覺聚焦） */}
                            <motion.button 
                              type="button"
                              whileTap={{ scale: 0.9 }}
                              onClick={() => { 
                                const newComp = !set.completed; 
                                if (newComp && context) context.triggerRestTimer(); 
                                const shouldStart = newComp && (!session.isActive || session.timerStatus === 'idle');
                                onUpdate({ 
                                  ...session, 
                                  isActive: shouldStart ? true : session.isActive,
                                  timerStartedAt: shouldStart && !session.timerStartedAt ? Date.now() : session.timerStartedAt,
                                  timerStatus: shouldStart ? 'running' : session.timerStatus,
                                  exercises: session.exercises.map(ex => ex.id === currentDetailEx!.id ? { 
                                    ...ex, 
                                    sets: ex.sets.map(s => s.id === set.id ? { ...s, completed: newComp } : s) 
                                  } : ex) 
                                }); 
                              }} 
                              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition-all border-2 cursor-pointer ${
                                set.completed 
                                  ? 'bg-black text-[#CCFF00] border-black shadow-sm' 
                                  : 'bg-white hover:bg-slate-100 border-slate-900/45 text-slate-800 shadow-2xs'
                              }`}
                              title={set.completed ? '標記為未完成' : '完成此組'}
                              aria-label={set.completed ? `取消完成第 ${index + 1} 組` : `完成第 ${index + 1} 組`}
                            >
                              <Check className="w-5 h-5 stroke-[3.2]" />
                            </motion.button>
                          </div>

                          {/* 上次同組紀錄參考（安靜排版，無重複單位干擾） */}
                          {prevSet && (
                            <div className="pl-12 pt-1 text-[11px] font-bold text-black/55 tabular-nums">
                              上次：{prevSet.weight} kg × {prevSet.reps} 次
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                {/* 新增一組按鈕：置於最後一組正下方，符合自然操作動線 */}
                <button 
                  type="button"
                  onClick={() => onUpdate({ 
                    ...session, 
                    exercises: session.exercises.map(ex => ex.id === currentDetailEx!.id 
                      ? { 
                          ...ex, 
                          sets: [...ex.sets, { 
                            id: crypto.randomUUID(), 
                            weight: ex.sets[ex.sets.length - 1]?.weight || 0, 
                            reps: ex.sets[ex.sets.length - 1]?.reps || 10, 
                            completed: false 
                          }] 
                        } 
                      : ex
                    ) 
                  })} 
                  className="w-full h-12 rounded-2xl border-2 border-dashed border-slate-300 hover:border-black bg-slate-50 hover:bg-slate-100 text-slate-900 font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 stroke-[2.5]" />
                  <span>新增一組</span>
                </button>

                {/* 底部次要操作列：不搶過組數勾選的視覺焦點 */}
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      preservedWorkoutState.shouldRestore = true;
                      setActiveExerciseId(null);
                    }}
                    className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                    <span>返回選擇動作</span>
                  </button>

                  <button 
                    type="button"
                    onClick={handleAttemptFinish} 
                    className="h-11 rounded-xl bg-black text-white font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                  >
                    <Save className="w-4 h-4 stroke-[2.5]" />
                    <span>結束並儲存訓練</span>
                  </button>
                </div>
              </div>
            )}

            {/* 分頁 3：「圖表」- 呈現此動作在歷史訓練中的 PR 成長折線圖 */}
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

      {/* 尚未勾選完成組數時的「結束訓練」彈窗（取代會被 iframe/WebView 封鎖的 alert） */}
      <AnimatePresence>
        {showFinishEmptyConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFinishEmptyConfirm(false)}
            className="fixed inset-0 bg-black/55 z-[1100] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-900 flex items-center justify-center mx-auto">
                <Timer className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900">尚未勾選已完成的組數</h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  至少勾選 1 組完成才會存入歷史紀錄。你可以繼續記錄，或直接結束本次訓練並停止計時。
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFinishEmptyConfirm(false)}
                  className="w-full h-11 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-xs transition-all cursor-pointer"
                >
                  繼續訓練
                </button>
                <button
                  type="button"
                  onClick={resetAndDiscardSession}
                  className="w-full h-11 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 font-bold text-xs transition-all cursor-pointer"
                >
                  結束訓練（不儲存紀錄）
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 放棄已勾選組數之進行中訓練的確認彈窗 */}
      <AnimatePresence>
        {showDiscardConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDiscardConfirm(false)}
            className="fixed inset-0 bg-black/55 z-[1100] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900">取消本次訓練？</h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  目前已有 {totalCompletedSets} 組完成紀錄尚未儲存，取消後將會清除並停止計時。
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className="flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  繼續訓練
                </button>
                <button
                  type="button"
                  onClick={resetAndDiscardSession}
                  className="flex-1 h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer"
                >
                  確認取消
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};