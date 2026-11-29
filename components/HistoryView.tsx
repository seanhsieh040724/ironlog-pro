import React, { useState, useMemo, useContext } from 'react';
import { WorkoutSession } from '../types';
import {
  CORE_MUSCLE_GROUPS,
  CoreMuscleGroup,
  getExerciseMuscleAttribution,
  getMuscleGroupDisplay
} from '../utils/fitnessMath';
import {
  BarChart3, Trash2, CalendarDays, Timer, Save, Check, ChevronLeft, ChevronRight,
  Clock, X, Lock, Sparkles, ChevronDown, ChevronUp, Dumbbell
} from 'lucide-react';
import { AppContext } from '../App';
import {
  isSameDay, format, startOfWeek, endOfWeek, eachDayOfInterval, addWeeks, startOfMonth, endOfMonth
} from 'date-fns';
import { BodyMuscleMap, MuscleLoadInfo, LoadLevel, LEVEL_COLORS } from './BodyMuscleMap';
import { motion, AnimatePresence } from 'framer-motion';
import { lightTheme } from '../themeStyles';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Label } from 'recharts';
import { useEntitlement } from '../services/storeKitBridge';
import { ProPaywall } from './ProPaywall';
import { ExerciseSmallGif } from './ExerciseSmallGif';

interface HistoryViewProps {
  history: WorkoutSession[];
  selectedDate: Date;
  onUpdateHistory: React.Dispatch<React.SetStateAction<WorkoutSession[]>>;
  onSaveAsRoutine: (session: WorkoutSession) => void;
}

const getSessionDurationMinutes = (s: WorkoutSession): number => {
  if (s.timerAccumulatedMs && s.timerAccumulatedMs > 0) {
    return Math.max(1, Math.round(s.timerAccumulatedMs / 60000));
  }
  if (s.endTime && s.startTime && s.endTime > s.startTime) {
    const mins = Math.round((s.endTime - s.startTime) / 60000);
    return mins > 0 ? mins : 0;
  }
  return 0;
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  selectedDate,
  onUpdateHistory,
  onSaveAsRoutine
}) => {
  const context = useContext(AppContext);
  const entitlement = useEntitlement();

  const [historySubTab, setHistorySubTab] = useState<'daily' | 'analysis'>('daily');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);
  const [analysisPeriod, setAnalysisPeriod] = useState<'week' | 'month'>('week');
  const [selectedVolumeMuscle, setSelectedVolumeMuscle] = useState<CoreMuscleGroup | null>(null);
  const [chartWeekOffset, setChartWeekOffset] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<{ sessionId: string; exerciseId?: string } | null>(null);

  const chartWeekStart = useMemo(() => {
    return startOfWeek(addWeeks(new Date(), chartWeekOffset), { weekStartsOn: 1 });
  }, [chartWeekOffset]);

  const weeklyActivityData = useMemo(() => {
    const start = chartWeekStart;
    const end = endOfWeek(start, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

    return days.map((day) => {
      const daySessions = history.filter((s) => isSameDay(new Date(s.startTime), day));
      let dayMinutes = 0;
      daySessions.forEach((s) => {
        dayMinutes += getSessionDurationMinutes(s);
      });

      return {
        name: dayNames[day.getDay()],
        date: format(day, 'MM/dd'),
        minutes: dayMinutes,
        isCurrent: isSameDay(day, new Date()),
        isToday: isSameDay(day, selectedDate)
      };
    });
  }, [history, chartWeekStart, selectedDate]);

  // 篩選該日期有實際完成組數的獨立訓練紀錄
  const daySessions = useMemo(() => {
    return history
      .filter((s) => isSameDay(new Date(s.startTime), selectedDate))
      .map((session) => {
        const exercisesWithDoneSets = session.exercises
          .map((ex) => ({
            ...ex,
            completedSets: ex.sets.filter((set) => set.completed)
          }))
          .filter((ex) => ex.completedSets.length > 0);

        const totalCompletedSets = exercisesWithDoneSets.reduce(
          (sum, ex) => sum + ex.completedSets.length,
          0
        );
        const totalVolume = exercisesWithDoneSets.reduce(
          (sum, ex) => sum + ex.completedSets.reduce((s, set) => s + set.weight * set.reps, 0),
          0
        );
        const durationMinutes = getSessionDurationMinutes(session);

        return {
          session,
          exercisesWithDoneSets,
          totalCompletedSets,
          totalVolume,
          durationMinutes
        };
      })
      .filter((item) => item.totalCompletedSets > 0);
  }, [history, selectedDate]);

  const executeDeleteSession = (sessionId: string) => {
    onUpdateHistory((prev) => prev.filter((s) => s.id !== sessionId));
    setConfirmDelete(null);
    context?.showToast('已刪除該次訓練紀錄', 'info');
  };

  const executeDeleteExercise = (sessionId: string, exerciseId: string) => {
    onUpdateHistory((prev) =>
      prev
        .map((session) => {
          if (session.id !== sessionId) return session;
          return {
            ...session,
            exercises: session.exercises.filter((ex) => ex.id !== exerciseId)
          };
        })
        .filter((session) => session.exercises.some((ex) => ex.sets.some((s) => s.completed)))
    );
    setConfirmDelete(null);
    context?.showToast('已刪除該筆動作紀錄', 'info');
  };

  // 嚴格對齊 6 大核心肌群、僅計入已完成組數、清楚區分主要與次要協同肌群
  const volumeAnalysis = useMemo(() => {
    const now = new Date();
    const start = analysisPeriod === 'week' ? startOfWeek(now, { weekStartsOn: 1 }) : startOfMonth(now);
    const end = analysisPeriod === 'week' ? endOfWeek(now, { weekStartsOn: 1 }) : endOfMonth(now);

    const periodHistory = history.filter(
      (s) => s.startTime >= start.getTime() && s.startTime <= end.getTime()
    );

    const stats: Record<
      CoreMuscleGroup,
      {
        primarySets: number;
        secondarySets: number;
        primaryExercises: Record<string, number>;
        secondaryExercises: Record<string, number>;
      }
    > = {
      chest: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} },
      back: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} },
      shoulders: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} },
      quads: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} },
      arms: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} },
      core: { primarySets: 0, secondarySets: 0, primaryExercises: {}, secondaryExercises: {} }
    };

    periodHistory.forEach((session) => {
      session.exercises.forEach((ex) => {
        // 僅統計真正勾選完成的組數
        const completedCount = ex.sets.filter((s) => s.completed).length;
        if (completedCount === 0) return;

        const { primary, secondary } = getExerciseMuscleAttribution(ex.name, ex.muscleGroup);
        stats[primary].primarySets += completedCount;
        stats[primary].primaryExercises[ex.name] =
          (stats[primary].primaryExercises[ex.name] || 0) + completedCount;

        secondary.forEach((secGroup) => {
          if (secGroup !== primary) {
            stats[secGroup].secondarySets += completedCount;
            stats[secGroup].secondaryExercises[ex.name] =
              (stats[secGroup].secondaryExercises[ex.name] || 0) + completedCount;
          }
        });
      });
    });

    const isMonthly = analysisPeriod === 'month';
    const muscleMapData = {} as Record<CoreMuscleGroup, MuscleLoadInfo>;

    CORE_MUSCLE_GROUPS.forEach(({ key, label, en }) => {
      const totalPrimarySets = stats[key].primarySets;
      const evalSets = isMonthly ? totalPrimarySets / 4 : totalPrimarySets;

      let level: LoadLevel = 'none';
      let levelLabel = '未訓練';

      if (totalPrimarySets === 0) {
        level = 'none';
        levelLabel = '未訓練';
      } else if (evalSets <= 6) {
        level = 'light';
        levelLabel = '輕量';
      } else if (evalSets <= 12) {
        level = 'moderate';
        levelLabel = '適中';
      } else {
        level = 'exhausted';
        levelLabel = '高容量';
      }

      muscleMapData[key] = {
        group: key,
        nameCn: label,
        nameEn: en,
        sets: totalPrimarySets,
        secondarySets: stats[key].secondarySets,
        evalSets,
        level,
        levelLabel,
        color: LEVEL_COLORS[level].fill,
        textColor: level === 'none' ? '#64748B' : '#3F6212'
      };
    });

    return { stats, muscleMapData, isMonthly };
  }, [history, analysisPeriod]);

  return (
    <div className="space-y-5 pb-10">
      {/* 歷史次分頁切換：清楚區分「當日紀錄」與「容量與趨勢分析」 */}
      <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1 border border-black/5">
        <button
          type="button"
          onClick={() => setHistorySubTab('daily')}
          className={`flex-1 min-h-[42px] rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
            historySubTab === 'daily' ? 'bg-black text-white shadow-xs' : 'text-slate-600 hover:text-black'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>當日訓練紀錄</span>
        </button>
        <button
          type="button"
          onClick={() => setHistorySubTab('analysis')}
          className={`flex-1 min-h-[42px] rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
            historySubTab === 'analysis' ? 'bg-black text-white shadow-xs' : 'text-slate-600 hover:text-black'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>肌群與趨勢分析</span>
        </button>
      </div>

      {historySubTab === 'daily' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-black text-slate-900">
              {format(selectedDate, 'MM月dd日')} 訓練紀錄
            </h2>
            <span className="text-xs font-bold text-slate-500">
              共 {daySessions.length} 場完成
            </span>
          </div>

          {daySessions.length === 0 ? (
            <div
              style={{ backgroundColor: lightTheme.card }}
              className="py-12 px-6 flex flex-col items-center justify-center rounded-[28px] border border-black/5 text-center space-y-3"
            >
              <div className="w-14 h-14 rounded-2xl bg-white border border-black/5 flex items-center justify-center text-slate-400">
                <Dumbbell className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-black text-slate-800">這一天沒有完成的訓練紀錄</p>
                <p className="text-xs text-slate-500 mt-1">點選月曆上標記螢光綠的日期，即可查看過去的訓練細節。</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {daySessions.map(({ session, exercisesWithDoneSets, totalCompletedSets, totalVolume, durationMinutes }) => {
                const isExpanded = expandedSessionId === null ? daySessions.length === 1 : expandedSessionId === session.id;
                const isConfirmingSessionDelete =
                  confirmDelete?.sessionId === session.id && !confirmDelete.exerciseId;

                return (
                  <div
                    key={session.id}
                    className="bg-white rounded-[28px] p-5 border border-black/8 shadow-sm space-y-4"
                  >
                    {/* 單場訓練標頭（可點擊展開／收合） */}
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSessionId((prev) =>
                            prev === session.id ? '__none__' : session.id
                          )
                        }
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                          <span>{format(new Date(session.startTime), 'HH:mm')} 開始</span>
                          {durationMinutes > 0 && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-slate-700">
                                <Timer className="w-3.5 h-3.5" /> {durationMinutes} 分鐘
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-lg font-black text-slate-900 mt-1 leading-snug break-words">
                          {session.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-800">
                            {exercisesWithDoneSets.length} 個動作
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-800">
                            {totalCompletedSets} 組完成
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-[#CCFF00]/35 text-xs font-bold text-[#3F6212]">
                            {totalVolume.toLocaleString()} kg
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSessionId((prev) =>
                              (prev === null && daySessions.length === 1) || prev === session.id
                                ? '__none__'
                                : session.id
                            )
                          }
                          className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
                          aria-label={isExpanded ? '收合訓練明細' : '展開訓練明細'}
                        >
                          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ sessionId: session.id })}
                          className="w-10 h-10 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                          aria-label="刪除整場訓練紀錄"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isConfirmingSessionDelete && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-800">確定永久刪除此場訓練？</span>
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold text-slate-700"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => executeDeleteSession(session.id)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                          >
                            刪除
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 動作明細清單（保留與主頁完全一致的 ExerciseSmallGif 縮圖） */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden space-y-3 pt-1"
                        >
                          {exercisesWithDoneSets.map((ex) => (
                            <div
                              key={ex.id}
                              style={{ backgroundColor: lightTheme.card }}
                              className="p-3.5 rounded-2xl border border-black/5 space-y-2.5 relative overflow-hidden"
                            >
                              {confirmDelete?.sessionId === session.id &&
                                confirmDelete?.exerciseId === ex.id && (
                                  <div className="absolute inset-0 z-20 bg-rose-600/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center rounded-2xl">
                                    <p className="text-white font-black text-sm mb-3">確定刪除此動作紀錄？</p>
                                    <div className="flex gap-2 w-full max-w-[240px]">
                                      <button
                                        type="button"
                                        onClick={() => executeDeleteExercise(session.id, ex.id)}
                                        className="flex-1 min-h-[40px] bg-white text-rose-600 rounded-xl font-black text-xs"
                                      >
                                        確認刪除
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDelete(null)}
                                        className="flex-1 min-h-[40px] bg-black/25 text-white rounded-xl font-bold text-xs"
                                      >
                                        取消
                                      </button>
                                    </div>
                                  </div>
                                )}

                              <div className="flex items-center gap-3 pr-9">
                                <div className="w-[54px] h-[54px] rounded-[14px] overflow-hidden bg-white border border-black/5 shrink-0 flex items-center justify-center shadow-xs">
                                  <ExerciseSmallGif name={ex.name} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <span className="text-[15px] font-black text-slate-900 leading-snug block truncate">
                                    {ex.name}
                                  </span>
                                  <span className="text-xs font-semibold text-slate-500 mt-0.5 block">
                                    {getMuscleGroupDisplay(ex.muscleGroup).cn} · {ex.completedSets.length} 組完成
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete({ sessionId: session.id, exerciseId: ex.id })}
                                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center border border-black/5"
                                  aria-label={`刪除 ${ex.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                {ex.completedSets.map((set, sIdx) => (
                                  <div
                                    key={set.id}
                                    className="flex items-center justify-between py-1.5 px-3 bg-white rounded-xl border border-black/5"
                                  >
                                    <div className="flex items-center gap-3">
                                      <span className="text-xs font-bold text-slate-500 w-6">#{sIdx + 1}</span>
                                      <span className="text-sm font-black text-slate-900 tabular-nums">
                                        {set.weight} <span className="text-xs font-bold text-slate-500">kg</span>
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-sm font-black text-slate-900 tabular-nums">
                                        {set.reps} <span className="text-xs font-bold text-slate-500">次</span>
                                      </span>
                                      <div className="w-5 h-5 rounded-md bg-[#CCFF00] text-black flex items-center justify-center">
                                        <Check className="w-3 h-3 stroke-[3]" />
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() => onSaveAsRoutine(session)}
                            className="w-full min-h-[46px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-xs flex items-center justify-center gap-2 border border-black/10 active:scale-[0.98] transition-all"
                          >
                            <Save className="w-4 h-4" /> 將本次訓練存為自訂課表
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ================= 肌群容量分布與每週時數分析 ================= */
        <div className="space-y-5">
          {/* 訓練容量分布卡片 */}
          <div className="bg-white rounded-[28px] p-5 border border-black/8 shadow-sm space-y-5 relative overflow-hidden">
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 border border-black/8 rounded-2xl flex items-center justify-center bg-slate-50 shrink-0">
                  <BarChart3 className="w-5 h-5 text-slate-900" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-black text-slate-900">肌群容量分布</h3>
                    {!entitlement.isPro && (
                      <span className="text-[10px] font-black text-black bg-[#CCFF00] px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Pro
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    僅統計已完成組數 · 6 大核心肌群
                  </p>
                </div>
              </div>

              <div className="bg-slate-100 p-1 rounded-full flex items-center shrink-0">
                {(['week', 'month'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAnalysisPeriod(p)}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold transition-all ${
                      analysisPeriod === p ? 'bg-black text-white' : 'text-slate-500 hover:text-black'
                    }`}
                  >
                    {p === 'week' ? '本週' : '本月'}
                  </button>
                ))}
              </div>
            </div>

            {/* 人體肌群圖：免費用戶也能先預覽自己的人體肌群分佈色塊，點擊細節或展開清單才引導 Pro 價值 */}
            <div className="relative">
              <div className={!entitlement.isPro ? 'opacity-90' : ''}>
                <BodyMuscleMap
                  muscleData={volumeAnalysis.muscleMapData}
                  selectedGroup={entitlement.isPro ? selectedVolumeMuscle : null}
                  onSelectGroup={(g) => {
                    if (!entitlement.isPro) {
                      setShowPaywall(true);
                      return;
                    }
                    setSelectedVolumeMuscle((prev) => (prev === g ? null : g));
                  }}
                  isMonthly={volumeAnalysis.isMonthly}
                />
              </div>

              {!entitlement.isPro && (
                <div className="mt-4 p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#CCFF00]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>IronLog Pro 進階分析</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      點擊各部位查看 6 大肌群主要／次要協同組數明細與週／月負荷平衡。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPaywall(true)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#CCFF00] text-black font-black text-xs shrink-0 active:scale-95 transition-all"
                  >
                    了解 Pro 方案
                  </button>
                </div>
              )}
            </div>

            {/* Pro 解鎖之 6 大肌群明細與主／次要拆解 */}
            {entitlement.isPro && (
              <AnimatePresence mode="wait">
                {selectedVolumeMuscle ? (
                  <motion.div
                    key={`detail-${selectedVolumeMuscle}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="pt-3 border-t border-slate-100 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: volumeAnalysis.muscleMapData[selectedVolumeMuscle].color }}
                        />
                        <h4 className="text-base font-black text-slate-900">
                          {volumeAnalysis.muscleMapData[selectedVolumeMuscle].nameCn}
                        </h4>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-black text-slate-900">
                          主要 {volumeAnalysis.muscleMapData[selectedVolumeMuscle].sets} 組
                        </div>
                        <div className="text-xs font-semibold text-slate-500">
                          {volumeAnalysis.muscleMapData[selectedVolumeMuscle].levelLabel}
                          {volumeAnalysis.stats[selectedVolumeMuscle].secondarySets > 0
                            ? ` · 次要協同 ${volumeAnalysis.stats[selectedVolumeMuscle].secondarySets} 組`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-600">主要動作明細</div>
                      {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle].primaryExercises).length > 0 ? (
                        <div className="divide-y divide-slate-100 bg-slate-50 rounded-2xl px-3.5">
                          {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle].primaryExercises)
                            .sort((a, b) => b[1] - a[1])
                            .map(([exName, count]) => (
                              <div key={exName} className="py-2.5 flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-800">{exName}</span>
                                <span className="text-xs font-black text-slate-900">{count} 組</span>
                              </div>
                            ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 py-2">
                          本{volumeAnalysis.isMonthly ? '月' : '週'}尚無主要動作紀錄
                        </p>
                      )}

                      {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle].secondaryExercises).length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <div className="text-xs font-bold text-slate-500">次要協同刺激（不重複計入主要組數）</div>
                          <div className="divide-y divide-slate-100 bg-slate-50/70 rounded-2xl px-3.5">
                            {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle].secondaryExercises)
                              .sort((a, b) => b[1] - a[1])
                              .map(([exName, count]) => (
                                <div key={exName} className="py-2 flex items-center justify-between">
                                  <span className="text-xs text-slate-600">{exName}</span>
                                  <span className="text-xs font-bold text-slate-500">+{count} 組</span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedVolumeMuscle(null)}
                      className="w-full min-h-[42px] text-xs font-bold text-slate-500 hover:text-black flex items-center justify-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> 返回 6 大肌群總覽
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="grid-overview"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pt-2 border-t border-slate-100"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      {CORE_MUSCLE_GROUPS.map(({ key }) => {
                        const data = volumeAnalysis.muscleMapData[key];
                        return (
                          <button
                            type="button"
                            key={key}
                            onClick={() => setSelectedVolumeMuscle(key)}
                            className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-black/5 transition-all text-left"
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                              style={{ backgroundColor: data.color }}
                            />
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-slate-600 block">{data.nameCn}</span>
                              <span className="text-sm font-black text-slate-900 block mt-0.5 tabular-nums">
                                {data.sets} 組
                                {data.secondarySets && data.secondarySets > 0 ? (
                                  <span className="text-[10px] font-semibold text-slate-500 ml-1">
                                    (+{data.secondarySets})
                                  </span>
                                ) : null}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>

          {/* 每週訓練時數圖表 */}
          <div className="bg-white rounded-[28px] p-5 border border-black/8 shadow-sm space-y-5 overflow-hidden">
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-slate-50 border border-black/8 rounded-2xl flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-slate-900" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black text-slate-900">每週訓練時數</h3>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">
                    {format(chartWeekStart, 'yyyy.MM.dd')} - {format(endOfWeek(chartWeekStart, { weekStartsOn: 1 }), 'MM.dd')}
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setChartWeekOffset((prev) => prev - 1)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                  aria-label="上一週"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setChartWeekOffset(0)}
                  className={`px-3 h-9 rounded-xl text-xs font-bold ${
                    chartWeekOffset === 0 ? 'bg-black text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  本週
                </button>
                <button
                  type="button"
                  onClick={() => setChartWeekOffset((prev) => prev + 1)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                  aria-label="下一週"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyActivityData} margin={{ top: 22, right: 8, left: -8, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#F1F5F9" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    tick={{ fontSize: 13, fontWeight: 800, fill: '#0F172A' }}
                    dy={6}
                  />
                  <YAxis
                    domain={[0, 120]}
                    ticks={[0, 30, 60, 90, 120]}
                    width={40}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#64748B' }}
                  >
                    <Label value="分鐘" position="top" offset={10} fill="#64748B" fontSize={11} fontWeight={700} />
                  </YAxis>
                  <Tooltip
                    cursor={{ fill: 'rgba(0,0,0,0.03)' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-slate-900 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-lg">
                            <p className="text-slate-300">
                              {payload[0].payload.date}（週{payload[0].payload.name}）
                            </p>
                            <p className="text-[#CCFF00] font-black text-sm mt-0.5">{payload[0].value} 分鐘</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="minutes" radius={[6, 6, 6, 6]} barSize={26}>
                    {weeklyActivityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.minutes > 0 ? '#0F172A' : 'transparent'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-7 gap-0 pl-[32px] pr-[8px]">
              {weeklyActivityData.map((day, idx) => (
                <div key={idx} className="text-center">
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      day.minutes > 0 ? 'text-slate-900' : 'text-slate-300'
                    }`}
                  >
                    {day.minutes > 0 ? `${day.minutes}分` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle="肌群容量分析與人體熱力圖"
        featureDescription="升級 IronLog Pro 查看 6 大核心肌群主要與次要協同組數、週／月負荷趨勢與訓練平衡建議。"
      />
    </div>
  );
};