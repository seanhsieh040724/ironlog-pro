import React, { useState, useMemo, useCallback, useEffect, useContext } from 'react';
import { WorkoutSession, MuscleGroup, ExerciseEntry, SetEntry } from '../types';
import { getMuscleGroupDisplay, getMuscleGroup, CORE_MUSCLE_GROUPS, CoreMuscleGroup, normalizeMuscleGroupToCore } from '../utils/fitnessMath';
import { Activity, BarChart3, Trash2, CalendarDays, Timer, Save, Check, ChevronLeft, ChevronRight, Clock, ArrowLeft, X, Loader2, Dumbbell, Lock, Sparkles, Trophy } from 'lucide-react';
import { AppContext } from '../App';
import { isSameDay, format, startOfWeek, endOfWeek, eachDayOfInterval, subWeeks, addWeeks, startOfMonth, endOfMonth, startOfYear } from 'date-fns';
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

export const HistoryView: React.FC<HistoryViewProps> = ({ history, selectedDate, onUpdateHistory, onSaveAsRoutine }) => {
  const context = useContext(AppContext);
  const entitlement = useEntitlement();
  const [showPaywall, setShowPaywall] = useState(false);
  const [analysisPeriod, setAnalysisPeriod] = useState<'week' | 'month'>('week');
  const [selectedVolumeMuscle, setSelectedVolumeMuscle] = useState<CoreMuscleGroup | null>(null);
  const [chartWeekOffset, setChartWeekOffset] = useState(0);

  const chartWeekStart = useMemo(() => {
    return startOfWeek(addWeeks(new Date(), chartWeekOffset), { weekStartsOn: 1 });
  }, [chartWeekOffset]);

  const weeklyActivityData = useMemo(() => {
    const start = chartWeekStart;
    const end = endOfWeek(start, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const daySessions = history.filter(s => isSameDay(new Date(s.startTime), day));
      let dayMinutes = 0;
      let dayVolume = 0;
      daySessions.forEach(s => {
        const beginTime = s.timerStartedAt || s.startTime;
        const doneTime = s.endTime || s.startTime;
        dayMinutes += Math.max(0, Math.round((doneTime - beginTime) / 60000));
        s.exercises.forEach(ex => {
          ex.sets.forEach(set => {
            if (set.completed) dayVolume += (set.weight || 0) * (set.reps || 0);
          });
        });
      });

      const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
      const dayIndex = day.getDay();

      return {
        name: dayNames[dayIndex],
        date: format(day, 'MM/dd'),
        minutes: dayMinutes,
        volume: dayVolume,
        isCurrent: isSameDay(day, new Date()),
        isToday: isSameDay(day, selectedDate)
      };
    });
  }, [history, chartWeekStart, selectedDate]);

  const filteredHistory = useMemo(() => 
    history.filter(s => isSameDay(new Date(s.startTime), selectedDate)),
  [history, selectedDate]);

  const dailyStats = useMemo(() => {
    if (filteredHistory.length === 0) return null;
    
    let totalMinutes = 0;
    let totalExercises: ExerciseEntry[] = [];
    
    filteredHistory.forEach(s => {
      const beginTime = s.timerStartedAt || s.startTime;
      const doneTime = s.endTime || s.startTime;
      totalMinutes += Math.max(0, Math.round((doneTime - beginTime) / 60000));
      totalExercises = [...totalExercises, ...s.exercises];
    });

    return {
      totalMinutes,
      totalExercises,
      sessionCount: filteredHistory.length
    };
  }, [filteredHistory]);

  const [confirmDelete, setConfirmDelete] = useState<{ sessionId: string, exerciseId: string } | null>(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);

  const handleDeleteSession = (sessionId: string) => {
    setConfirmDeleteSessionId(sessionId);
  };

  const executeDeleteSession = (sessionId: string) => {
    onUpdateHistory(prev => prev.filter(s => s.id !== sessionId));
    setConfirmDeleteSessionId(null);
  };

  const executeDeleteExercise = (sessionId: string, exerciseId: string) => {
    onUpdateHistory(prev => {
      return prev.map(session => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          exercises: session.exercises.filter(ex => ex.id !== exerciseId)
        };
      }).filter(session => session.exercises.length > 0);
    });
    setConfirmDelete(null);
  };

  // 與訓練頁面完全一致的 6 大肌群（胸部、背部、肩部、腿部、手臂、核心）
  const muscleGroupsList: CoreMuscleGroup[] = CORE_MUSCLE_GROUPS.map(g => g.key);

  const volumeAnalysis = useMemo(() => {
    const now = new Date();
    let start: Date;
    let end: Date;
    if (analysisPeriod === 'week') {
      start = startOfWeek(now, { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
    } else {
      start = startOfMonth(now);
      end = endOfMonth(now);
    }

    const startMs = start.getTime();
    const endMs = end.getTime();

    const periodHistory = history.filter(s => s.startTime >= startMs && s.startTime <= endMs);

    const stats: Record<CoreMuscleGroup, {
      sets: number;
      exercises: Record<string, number>;
    }> = {
      chest: { sets: 0, exercises: {} },
      back: { sets: 0, exercises: {} },
      shoulders: { sets: 0, exercises: {} },
      quads: { sets: 0, exercises: {} },
      arms: { sets: 0, exercises: {} },
      core: { sets: 0, exercises: {} }
    };

    periodHistory.forEach(session => {
      session.exercises.forEach(ex => {
        const coreGroup = normalizeMuscleGroupToCore(ex.muscleGroup || getMuscleGroup(ex.name), ex.name);
        const completedCount = ex.sets.filter(s => s.completed).length;
        const count = completedCount > 0 ? completedCount : ex.sets.length;
        stats[coreGroup].sets += count;
        stats[coreGroup].exercises[ex.name] = (stats[coreGroup].exercises[ex.name] || 0) + count;
      });
    });

    const isMonthly = analysisPeriod === 'month';
    const muscleMapData = {} as Record<CoreMuscleGroup, MuscleLoadInfo>;

    CORE_MUSCLE_GROUPS.forEach(({ key: g }) => {
      const totalSets = stats[g].sets;
      // 月度判定標準：月總組數 ÷ 4 = 平均每週組數
      const evalSets = isMonthly ? totalSets / 4 : totalSets;
      let level: LoadLevel = 'none';

      if (totalSets === 0) {
        level = 'none';
      } else if (evalSets <= 6) {
        level = 'light';
      } else if (evalSets <= 12) {
        level = 'moderate';
      } else {
        level = 'exhausted';
      }

      const palette = LEVEL_COLORS[level];
      const d = getMuscleGroupDisplay(g);

      muscleMapData[g] = {
        group: g,
        nameCn: d.cn,
        nameEn: d.en,
        sets: totalSets,
        evalSets,
        level,
        levelLabel: palette.label,
        color: palette.fill,
        textColor: palette.textHex
      };
    });

    return {
      stats,
      muscleMapData,
      isMonthly
    };
  }, [history, analysisPeriod]);

  const weekVolumeTotal = weeklyActivityData.reduce((sum, day) => sum + day.volume, 0);
  const trainedDays = weeklyActivityData.filter(day => day.volume > 0).length;
  const averageVolume = trainedDays > 0 ? Math.round(weekVolumeTotal / 7) : 0;
  const volumeMax = Math.max(1, ...weeklyActivityData.map(day => day.volume));

  return (
    <div className="space-y-10">
      <div id="daily-average-volume" className="bg-[#F5F5F7] rounded-[28px] p-5 space-y-4 scroll-mt-4">
        <div>
          <div className="text-sm font-bold text-stone-500">每日平均訓練量</div>
          <div className="text-[40px] font-black tracking-tight text-black leading-none mt-2 tabular-nums">{averageVolume.toLocaleString()}<span className="text-lg ml-1">kg</span></div>
          <div className="text-xs text-stone-500 mt-2">
            {format(chartWeekStart, 'yyyy年M月d日')} – {format(endOfWeek(chartWeekStart, { weekStartsOn: 1 }), 'M月d日')}
          </div>
        </div>
        <div className="h-28 flex items-end gap-2">
          {weeklyActivityData.map(day => (
            <div key={day.date + day.name} className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full">
              <div
                className={`w-full rounded-md ${day.volume > 0 ? 'bg-black/80' : 'bg-black/10'}`}
                style={{ height: `${Math.max(day.volume > 0 ? 10 : 6, (day.volume / volumeMax) * 84)}px` }}
              />
              <span className="text-[11px] font-bold text-stone-400">{day.name}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-black/5">
          <span className="text-sm font-bold text-stone-600">總訓練量</span>
          <span className="text-sm font-black text-black tabular-nums">{Math.round(weekVolumeTotal).toLocaleString()} kg</span>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3 text-slate-400">
             <CalendarDays className="w-5 h-5 text-black" />
             <h2 style={{ color: lightTheme.text }} className="text-xl font-black tracking-tighter uppercase pr-2">
               訓練日報 <span className="text-black">/ {format(selectedDate, 'MM.dd')}</span>
             </h2>
          </div>
          <button
            onClick={() => context?.navigateTab && context.navigateTab('achievements')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-black text-[#CCFF00] hover:bg-black/90 active:scale-95 text-xs font-black transition-all shadow-xs"
            title="查看鋼鐵成就系統"
          >
            <Trophy className="w-3.5 h-3.5 fill-[#CCFF00]" />
            <span>成就系統</span>
          </button>
        </div>

        <AnimatePresence mode="popLayout">
          {!dailyStats ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              style={{ backgroundColor: lightTheme.card }}
              className="py-16 flex flex-col items-center justify-center rounded-[40px] border border-black/5 shadow-sm"
            >
              <div style={{ backgroundColor: lightTheme.bg }} className="w-16 h-16 rounded-full flex items-center justify-center mb-5 text-slate-100 shadow-inner">
                <Activity className="w-8 h-8" />
              </div>
              <p className="text-[12px] font-black uppercase tracking-[0.3em] text-black">這天沒有訓練紀錄</p>
            </motion.div>
          ) : (
            <div className="space-y-4">
              {filteredHistory.length > 1 && (
                <div className="px-3 flex items-center justify-between text-xs text-slate-500">
                  <span>當日共 {filteredHistory.length} 次訓練</span>
                  <span className="tabular-nums">
                    總計 {dailyStats.totalMinutes} 分鐘 · {dailyStats.totalExercises.length} 項動作
                  </span>
                </div>
              )}

              {filteredHistory.map((session, sessIdx) => {
                const beginTime = session.timerStartedAt || session.startTime;
                const doneTime = session.endTime || session.startTime;
                const sessionMins = Math.max(0, Math.round((doneTime - beginTime) / 60000));
                const completedSetsCount = session.exercises.reduce(
                  (acc, ex) => acc + ex.sets.filter(s => s.completed).length,
                  0
                );
                const sessionVolume = Math.round(
                  session.exercises.reduce(
                    (acc, ex) => acc + ex.sets.reduce((sAcc, s) => sAcc + (s.completed ? (s.weight || 0) * (s.reps || 0) : 0), 0),
                    0
                  )
                );

                return (
                  <motion.div
                    key={session.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{ backgroundColor: lightTheme.bg }}
                    className="rounded-[32px] p-5 sm:p-6 border border-black/8 space-y-5 shadow-md relative overflow-hidden"
                  >
                    {/* 單次訓練標頭 */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                          <span className="tabular-nums">
                            {format(new Date(session.startTime), 'HH:mm')}
                            {session.endTime && session.endTime > session.startTime
                              ? ` – ${format(new Date(session.endTime), 'HH:mm')}`
                              : ''}
                          </span>
                          {filteredHistory.length > 1 && (
                            <>
                              <span>·</span>
                              <span>第 {filteredHistory.length - sessIdx} 次訓練</span>
                            </>
                          )}
                        </div>
                        <h4 style={{ color: lightTheme.text }} className="text-lg sm:text-xl font-black leading-tight truncate">
                          {session.title || `${format(new Date(session.startTime), 'MM/dd')} 訓練`}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-0.5 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Timer className="w-3.5 h-3.5 text-slate-800" />
                            {sessionMins} 分鐘
                          </span>
                          <span>·</span>
                          <span>{session.exercises.length} 項動作</span>
                          <span>·</span>
                          <span>{completedSetsCount} 組</span>
                          {sessionVolume > 0 && (
                            <>
                              <span>·</span>
                              <span>{sessionVolume.toLocaleString()} kg</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(session.id)}
                        className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors active:scale-95 shrink-0"
                        title="刪除此訓練紀錄"
                        aria-label="刪除此訓練紀錄"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 本次訓練的動作清單 */}
                    <div className="space-y-3">
                      {session.exercises.map(ex => (
                        <div key={ex.id} style={{ backgroundColor: lightTheme.card }} className="p-3.5 sm:p-4 rounded-[22px] border border-black/5 shadow-xs space-y-3 relative overflow-hidden group">
                          {/* 刪除確認遮罩 */}
                          <AnimatePresence>
                            {confirmDelete?.exerciseId === ex.id && (
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 z-[110] bg-red-600/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center rounded-[22px]"
                              >
                                <p className="text-white font-black text-base sm:text-lg mb-3 tracking-tight">確定要刪除此動作？</p>
                                <div className="flex gap-2.5 w-full max-w-[280px]">
                                  <button
                                    onClick={() => executeDeleteExercise(session.id, ex.id)}
                                    className="flex-1 bg-white text-red-600 py-2.5 rounded-xl font-black text-xs sm:text-sm active:scale-95 transition-all shadow-sm"
                                  >
                                    確認刪除
                                  </button>
                                  <button
                                    onClick={() => setConfirmDelete(null)}
                                    className="flex-1 bg-black/30 text-white py-2.5 rounded-xl font-black text-xs sm:text-sm active:scale-95 transition-all"
                                  >
                                    取消
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* 動作卡片右上角刪除鈕 */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setConfirmDelete({ sessionId: session.id, exerciseId: ex.id });
                            }}
                            className="absolute top-2.5 right-2.5 w-9 h-9 flex items-center justify-center text-red-600 hover:text-red-700 active:scale-90 transition-all z-[100] cursor-pointer bg-red-50 hover:bg-red-100 rounded-xl border border-red-200/80"
                            title="刪除此動作"
                          >
                            <Trash2 className="w-4 h-4 stroke-[2.3]" />
                          </button>

                          {/* 動作名稱與縮圖 */}
                          <div className="flex items-center gap-3.5 pr-10">
                            <div
                              style={{
                                width: '52px',
                                height: '52px',
                                minWidth: '52px',
                                minHeight: '52px',
                                maxWidth: '52px',
                                maxHeight: '52px',
                                flexShrink: 0,
                                borderRadius: '14px',
                                overflow: 'hidden'
                              }}
                              className="bg-slate-100 border border-black/5 shrink-0 flex items-center justify-center shadow-xs"
                            >
                              <ExerciseSmallGif name={ex.name} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span style={{ color: lightTheme.text }} className="text-[16px] font-black tracking-tight leading-snug py-0.5 block truncate">
                                {ex.name}
                              </span>
                              <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                                {getMuscleGroupDisplay(ex.muscleGroup).cn} · {ex.sets.length} 組
                              </div>
                            </div>
                          </div>

                          {/* 各組數據列表（統一使用 kg 與 次） */}
                          <div className="grid grid-cols-1 gap-1.5">
                            {ex.sets.map((set, sIdx) => (
                              <div key={set.id} className="flex items-center justify-between py-2 px-3 bg-white/75 rounded-xl border border-black/[0.04] tabular-nums">
                                <div className="flex items-center gap-2.5">
                                  <span className="text-xs font-black text-slate-500 w-6 shrink-0">#{sIdx + 1}</span>
                                  <div className="flex items-baseline gap-1">
                                    <span style={{ color: lightTheme.text }} className="text-base font-black">{set.weight}</span>
                                    <span className="text-[11px] text-slate-500">kg</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="flex items-baseline gap-1">
                                    <span style={{ color: lightTheme.text }} className="text-base font-black">{set.reps}</span>
                                    <span className="text-[11px] text-slate-500">次</span>
                                  </div>
                                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${set.completed ? 'bg-[#CCFF00] text-black' : 'bg-slate-100 text-slate-300'}`}>
                                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSaveAsRoutine(session)}
                      style={{ backgroundColor: lightTheme.accent }}
                      className="w-full h-12 text-black font-black rounded-2xl text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-sm"
                    >
                      <Save className="w-4 h-4" /> 將本次訓練存為課表
                    </button>
                  </motion.div>
                );
              })}
            </div>
          )}
        </AnimatePresence>
      </div>

      <div className="bg-white rounded-[32px] sm:rounded-[36px] p-5 sm:p-7 border border-slate-100 shadow-sm space-y-5 overflow-hidden relative">
        {/* Pro 鎖定遮罩 (未訂閱者顯示) */}
        {!entitlement.isPro && (
          <div 
            onClick={() => setShowPaywall(true)}
            className="absolute inset-0 z-30 bg-white/80 backdrop-blur-[3px] flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all hover:bg-white/75 group"
          >
            <div className="w-14 h-14 rounded-2xl bg-black text-[#CCFF00] flex items-center justify-center mb-3 shadow-lg group-hover:scale-105 transition-transform">
              <Lock className="w-7 h-7 stroke-[2.5]" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFF00] text-black text-xs font-black shadow-xs mb-2">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>耶巴蒂 Pro 專屬功能</span>
            </div>
            <h4 className="text-base font-black text-slate-900 mb-1">
              訓練容量分布與肌群熱力圖
            </h4>
            <p className="text-xs text-slate-600 font-medium max-w-xs mb-4">
              升級耶巴蒂 Pro 解鎖 6 大肌群容量分佈與進階訓練分析
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowPaywall(true);
              }}
              className="py-2.5 px-5 bg-black hover:bg-slate-800 text-[#CCFF00] rounded-xl font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>升級耶巴蒂 Pro 解鎖</span>
            </button>
          </div>
        )}

        <div className={!entitlement.isPro ? 'filter blur-xs pointer-events-none select-none opacity-50 space-y-5' : 'space-y-5'}>
        {/* Header */}
        <div className="flex justify-between items-center">
           <div className="flex items-center gap-3 sm:gap-3.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11 border border-slate-200/80 rounded-2xl flex items-center justify-center bg-white shadow-xs">
                <BarChart3 className="w-5 h-5 text-slate-900" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">訓練容量分布</h3>
                  {!entitlement.isPro && (
                    <span className="text-[10px] font-black text-black bg-[#CCFF00] px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> Pro
                    </span>
                  )}
                </div>
                <p className="text-xs text-black font-semibold mt-0.5">累積負荷分析 • 依組數統計各肌群訓練量</p>
              </div>
           </div>
           {/* Week / Month Toggle */}
           <div className="bg-slate-100 p-1 rounded-full flex items-center">
              {(['week', 'month'] as const).map(p => (
                <button 
                  key={p} 
                  onClick={() => {
                    setAnalysisPeriod(p);
                  }} 
                  className={`px-3.5 py-1 sm:py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    analysisPeriod === p ? 'bg-black text-white shadow-xs' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {p === 'week' ? '週' : '月'}
                </button>
              ))}
           </div>
        </div>

        {/* Interactive Body Muscle Map (Front + Back) with Legend */}
        <BodyMuscleMap
          muscleData={volumeAnalysis.muscleMapData}
          selectedGroup={selectedVolumeMuscle}
          onSelectGroup={(g) => setSelectedVolumeMuscle(prev => prev === g ? null : g)}
          isMonthly={volumeAnalysis.isMonthly}
        />

        {/* Selected Muscle Detail View OR Muscle Group Grid */}
        <AnimatePresence mode="wait">
          {selectedVolumeMuscle ? (
            <motion.div
              key={`detail-${selectedVolumeMuscle}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="pt-2 border-t border-slate-100 space-y-4"
            >
              {/* Top Row: Muscle Name & Load Level */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: volumeAnalysis.muscleMapData[selectedVolumeMuscle].color }}
                  />
                  <h4 className="text-base font-bold text-slate-900">
                    {volumeAnalysis.muscleMapData[selectedVolumeMuscle].nameCn}
                  </h4>
                </div>
                <div className="text-right">
                  <div className="text-base font-black text-slate-900 leading-tight">
                    {volumeAnalysis.muscleMapData[selectedVolumeMuscle].sets} 組
                  </div>
                  <div 
                    className="text-xs font-bold leading-tight mt-0.5"
                    style={{ color: volumeAnalysis.muscleMapData[selectedVolumeMuscle].textColor }}
                  >
                    {volumeAnalysis.muscleMapData[selectedVolumeMuscle].levelLabel}
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2.5 sm:h-3 bg-slate-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ 
                    width: `${Math.min(100, Math.max(volumeAnalysis.muscleMapData[selectedVolumeMuscle].sets > 0 ? 8 : 0, (volumeAnalysis.muscleMapData[selectedVolumeMuscle].sets / (volumeAnalysis.isMonthly ? 64 : 16)) * 100))}%` 
                  }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  style={{ backgroundColor: volumeAnalysis.muscleMapData[selectedVolumeMuscle].color }}
                  className="h-full rounded-full shadow-xs"
                />
              </div>

              {/* Major Exercises Breakdown */}
              <div className="space-y-2 pt-1">
                <div className="text-sm font-bold text-slate-900 mb-2">
                  主要動作
                </div>
                {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle]?.exercises || {}).length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {Object.entries(volumeAnalysis.stats[selectedVolumeMuscle].exercises)
                      .sort((a, b) => b[1] - a[1])
                      .map(([exName, count]) => (
                        <div key={exName} className="py-2.5 flex items-center justify-between">
                          <span className="text-[13px] font-medium text-slate-700">{exName}</span>
                          <span className="text-[13px] font-bold text-slate-900">
                            {count} 組
                          </span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    本{volumeAnalysis.isMonthly ? '月' : '週'}尚無此肌群的訓練動作紀錄
                  </p>
                )}
              </div>

              {/* Return to Overview Button */}
              <button
                onClick={() => setSelectedVolumeMuscle(null)}
                className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-slate-700 transition-colors flex items-center justify-center gap-1 cursor-pointer pt-1"
              >
                <X className="w-3.5 h-3.5" /> 返回肌群列表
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
              <div className="grid grid-cols-2 gap-3">
                {muscleGroupsList.map(muscle => {
                  const data = volumeAnalysis.muscleMapData[muscle];
                  return (
                    <button
                      key={muscle}
                      onClick={() => setSelectedVolumeMuscle(muscle)}
                      className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-100 shadow-xs transition-all active:scale-98 text-left cursor-pointer group"
                    >
                      <span 
                        className="w-4 h-4 rounded-full shrink-0 shadow-xs" 
                        style={{ backgroundColor: data.color }} 
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] font-bold text-slate-800 leading-none truncate">
                          {data.nameCn}
                        </span>
                        <span className="text-[14px] font-black text-slate-900 mt-1.5 leading-none">
                          {data.sets} 組
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </div>

      {/* 每週運動時間圖表 */}
      <div style={{ backgroundColor: lightTheme.bg }} className="rounded-[44px] p-8 border border-black/5 space-y-9 shadow-xl overflow-hidden mt-6">
        <div className="flex justify-between items-center">
           <div className="flex items-center gap-4">
              <div style={{ backgroundColor: lightTheme.card }} className="w-10 h-10 border border-black/5 rounded-xl flex items-center justify-center shadow-inner">
                <Clock className="w-5 h-5 text-black" />
              </div>
              <div>
                <h3 className="text-base font-black uppercase tracking-tighter text-black">每週訓練時數</h3>
                <p className="text-[10px] font-black text-black uppercase tracking-widest mt-0.5">
                  {format(chartWeekStart, 'yyyy.MM.dd')} - {format(endOfWeek(chartWeekStart, { weekStartsOn: 1 }), 'MM.dd')}
                </p>
              </div>
           </div>
           <div className="flex gap-2">
              <button 
                onClick={() => setChartWeekOffset(prev => prev - 1)}
                className="w-10 h-10 rounded-xl bg-slate-50 border border-black/5 flex items-center justify-center text-slate-400 active:scale-95 transition-all shadow-sm"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setChartWeekOffset(0)}
                className={`px-3 h-10 rounded-xl border border-black/5 text-[10px] font-black uppercase tracking-widest transition-all shadow-sm ${chartWeekOffset === 0 ? 'bg-black text-white' : 'bg-white text-slate-400'}`}
              >
                本週
              </button>
              <button 
                onClick={() => setChartWeekOffset(prev => prev + 1)}
                className="w-10 h-10 rounded-xl bg-slate-50 border border-black/5 flex items-center justify-center text-slate-400 active:scale-95 transition-all shadow-sm"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
           </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart 
              data={weeklyActivityData} 
              margin={{ top: 25, right: 12, left: -4, bottom: 10 }}
              barGap={0}
            >
              <CartesianGrid vertical={false} stroke="#F1F5F9" strokeDasharray="3 3" />
              <XAxis 
                dataKey="name" 
                axisLine={{ stroke: '#E2E8F0', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fontSize: 16, fontWeight: 900, fill: '#000000' }}
                dy={8}
              />
              <YAxis 
                domain={[0, 180]}
                ticks={[0, 30, 60, 90, 120, 150, 180]}
                width={42}
                axisLine={{ stroke: '#E2E8F0', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fontSize: 11, fontWeight: 900, fill: '#000000' }}
                dx={-4}
              >
                <Label 
                  value="分鐘" 
                  position="top" 
                  offset={10} 
                  fill="#000000" 
                  fontSize={11} 
                  fontWeight={900} 
                />
              </YAxis>
              <Tooltip 
                cursor={{ fill: 'rgba(0,0,0,0.03)' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-black text-white px-3.5 py-2.5 rounded-xl text-xs font-black shadow-xl border border-white/10">
                        <p className="text-slate-300">{payload[0].payload.date}（週{payload[0].payload.name}）</p>
                        <p className="text-white font-extrabold text-sm mt-0.5">{payload[0].value} 分鐘</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar 
                dataKey="minutes" 
                radius={[6, 6, 6, 6]}
                barSize={32}
              >
                {weeklyActivityData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.minutes > 0 ? '#000000' : 'transparent'} 
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-7 gap-0 pl-[38px] pr-[12px]">
           {weeklyActivityData.map((day, idx) => (
             <div key={idx} className="flex flex-col items-center">
               <div 
                 className={`text-[13px] sm:text-[14px] font-black tracking-tight ${
                   day.minutes > 0 
                     ? 'text-black' 
                     : day.isToday 
                       ? 'text-slate-800' 
                       : 'text-slate-300'
                 }`}
               >
                 {day.minutes}m
               </div>
             </div>
           ))}
        </div>
      </div>

      {/* 刪除整筆訓練紀錄的應用內確認彈窗 */}
      <AnimatePresence>
        {confirmDeleteSessionId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
            onClick={() => setConfirmDeleteSessionId(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900">刪除這次訓練紀錄？</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  此動作無法復原，將會永久移除這筆訓練紀錄。
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSessionId(null)}
                  className="flex-1 h-11 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteSession(confirmDeleteSessionId)}
                  className="flex-1 h-11 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-sm cursor-pointer"
                >
                  確認刪除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 耶巴蒂 Pro Paywall Modal */}
      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle="訓練容量分布與肌群熱力圖"
        featureDescription="升級耶巴蒂 Pro 解鎖 6 大肌群容量分佈與進階訓練分析。"
      />
    </div>
  );
};