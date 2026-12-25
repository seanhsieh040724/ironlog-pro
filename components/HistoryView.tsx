import React, { useState, useMemo, useCallback, useEffect, useContext } from 'react';
import { WorkoutSession, MuscleGroup, ExerciseEntry, SetEntry } from '../types';
import { getMuscleGroupDisplay, getMuscleGroup, CORE_MUSCLE_GROUPS, CoreMuscleGroup, normalizeMuscleGroupToCore } from '../utils/fitnessMath';
import { Activity, BarChart3, Trash2, CalendarDays, Timer, Save, ChevronLeft, ChevronRight, Clock, ArrowLeft, X, Loader2, Dumbbell, Trophy, Lock } from 'lucide-react';
import { AppContext } from '../App';
import { isSameDay, format, startOfWeek, endOfWeek, eachDayOfInterval, subWeeks, addWeeks, startOfMonth, endOfMonth, startOfYear } from 'date-fns';
import { BodyMuscleMap, MuscleLoadInfo, LoadLevel, LEVEL_COLORS } from './BodyMuscleMap';
import { motion, AnimatePresence } from 'framer-motion';
import { lightTheme } from '../themeStyles';
import { useEntitlement } from '../services/storeKitBridge';
import { ProPaywall } from './ProPaywall';
import { ExerciseSmallGif } from './ExerciseSmallGif';
import { Share2 } from 'lucide-react';
import { shareWorkout } from '../utils/shareWorkout';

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
  const [openPanel, setOpenPanel] = useState<'report' | null>(null);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);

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
      let daySets = 0;
      daySessions.forEach(s => {
        const beginTime = s.timerStartedAt || s.startTime;
        const doneTime = s.endTime || s.startTime;
        dayMinutes += Math.max(0, Math.round((doneTime - beginTime) / 60000));
        s.exercises.forEach(ex => {
          ex.sets.forEach(set => {
            if (set.completed) {
              dayVolume += (set.weight || 0) * (set.reps || 0);
              daySets += 1;
            }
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
        sets: daySets,
        sessions: daySessions.length,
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
  const weekMinutes = weeklyActivityData.reduce((sum, day) => sum + day.minutes, 0);
  const weekSets = weeklyActivityData.reduce((sum, day) => sum + day.sets, 0);
  const weekSessions = weeklyActivityData.reduce((sum, day) => sum + day.sessions, 0);
  const previousWeekStart = startOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 });
  const previousWeekEnd = endOfWeek(previousWeekStart, { weekStartsOn: 1 });
  const previousWeekVolume = history
    .filter(session => {
      const time = session.startTime;
      return time >= previousWeekStart.getTime() && time <= previousWeekEnd.getTime();
    })
    .reduce((sum, session) => sum + session.exercises.reduce((exSum, ex) => exSum + ex.sets.reduce((setSum, set) => setSum + (set.completed ? (set.weight || 0) * (set.reps || 0) : 0), 0), 0), 0);
  const topMuscle = muscleGroupsList
    .map(muscle => ({ name: volumeAnalysis.muscleMapData[muscle]?.nameCn || muscle, sets: volumeAnalysis.muscleMapData[muscle]?.sets || 0 }))
    .sort((a, b) => b.sets - a.sets)[0];
  const volumeDelta = Math.round(weekVolumeTotal - previousWeekVolume);

  return (
    <div className="space-y-5">
      <div id="daily-average-volume" className="bg-white rounded-[16px] border border-black/5 overflow-hidden scroll-mt-4">
        <button
          type="button"
          onClick={() => {
            if (!entitlement.isPro) {
              setShowPaywall(true);
              return;
            }
            setOpenPanel('report');
          }}
          className="w-full px-4 h-14 flex items-center justify-between"
        >
          <span className="text-[17px] font-semibold text-slate-900">本週報告</span>
          <span className="flex items-center gap-1 text-[13px] text-slate-400">
            {!entitlement.isPro && <span>Pro</span>}
            <ChevronRight className="w-5 h-5" />
          </span>
        </button>
      </div>

      {openPanel && (
        <div className="fixed inset-0 z-[1600] bg-[#F2F2F7] flex justify-center">
          <div className="w-full max-w-md h-[100dvh] flex flex-col">
            <div className="shrink-0 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-2 flex items-center gap-2 bg-[#F2F2F7]">
              <button type="button" onClick={() => setOpenPanel(null)} className="w-10 h-10 flex items-center justify-center" aria-label="返回">
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h2 className="text-[17px] font-semibold text-slate-900">本週報告</h2>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-10 space-y-3">
              {openPanel === 'report' ? (
                <>
                  <div className="bg-white rounded-[16px] px-4 py-4">
                    <div className="text-[13px] text-slate-500">本週訓練量</div>
                    <div className="text-[28px] font-semibold tracking-tight text-slate-900 tabular-nums mt-1">{Math.round(weekVolumeTotal).toLocaleString()} kg</div>
                    <p className="text-[13px] text-slate-600 mt-2 leading-relaxed">
                      {weekSessions === 0
                        ? '這週還沒有訓練紀錄。'
                        : `${weekSessions} 次 · ${weekSets} 組 · ${weekMinutes} 分鐘${topMuscle && topMuscle.sets > 0 ? ` · 最多 ${topMuscle.name}` : ''}`}
                    </p>
                    {previousWeekVolume > 0 && (
                      <p className="text-[13px] text-slate-500 mt-1">比上週{volumeDelta >= 0 ? '多' : '少'} {Math.abs(volumeDelta).toLocaleString()} kg</p>
                    )}
                  </div>
                  <div className="bg-white rounded-[16px] overflow-hidden">
                    {weeklyActivityData.map(day => (
                      <div key={day.date + day.name} className="px-4 h-12 flex items-center justify-between border-b border-black/5 last:border-0">
                        <span className="text-[15px] font-semibold text-slate-900">{day.name}</span>
                        <span className="text-[13px] text-slate-500 tabular-nums">{day.minutes} 分鐘 · {Math.round(day.volume).toLocaleString()} kg</span>
                      </div>
                    ))}
                  </div>
                  <div className="px-1 text-[13px] text-slate-500">每日平均 {averageVolume.toLocaleString()} kg</div>
                </>
              ) : (
                <div className="bg-white rounded-[16px] p-4 space-y-4">
                  <BodyMuscleMap
                    muscleData={volumeAnalysis.muscleMapData}
                    selectedGroup={selectedVolumeMuscle}
                    onSelectGroup={(g) => setSelectedVolumeMuscle(prev => prev === g ? null : g)}
                    isMonthly={volumeAnalysis.isMonthly}
                  />
                  <div className="divide-y divide-black/5">
                    {muscleGroupsList.map(muscle => {
                      const data = volumeAnalysis.muscleMapData[muscle];
                      return (
                        <div key={muscle} className="py-3 flex items-center justify-between">
                          <span className="text-[15px] text-slate-900">{data.nameCn}</span>
                          <span className="text-[15px] font-semibold tabular-nums">{data.sets} 組</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3 text-slate-400">
             <CalendarDays className="w-5 h-5 text-black" />
             <h2 style={{ color: lightTheme.text }} className="text-[17px] font-semibold tracking-tight pr-2">
               訓練日報 <span className="text-slate-500 font-normal">/ {format(selectedDate, 'MM.dd')}</span>
             </h2>
          </div>
          <button
            onClick={() => context?.navigateTab && context.navigateTab('achievements')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2F2F7] text-slate-800 active:scale-95 text-[13px] transition-all"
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
              className="py-12 flex flex-col items-center justify-center rounded-[22px] border border-black/5 shadow-sm"
            >
              <div style={{ backgroundColor: lightTheme.bg }} className="w-12 h-12 rounded-full flex items-center justify-center mb-3 text-slate-100 shadow-inner">
                <Activity className="w-6 h-6" />
              </div>
              <p className="text-[13px] text-slate-500">這天沒有訓練紀錄</p>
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
                    className="rounded-[22px] p-4 border border-black/8 space-y-3 shadow-sm relative overflow-hidden"
                  >
                    {/* 單次訓練標頭 */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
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
                        <h4 style={{ color: lightTheme.text }} className="text-[17px] font-semibold leading-tight truncate">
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await shareWorkout(session);
                            if (result === 'copied') context?.showToast('已複製訓練紀錄，可以貼給朋友', 'success');
                            if (result === 'failed') context?.showToast('這個裝置現在無法分享', 'error');
                          }}
                          className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors active:scale-95"
                          title="分享這次訓練"
                          aria-label="分享這次訓練"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session.id)}
                          className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors active:scale-95"
                          title="刪除此訓練紀錄"
                          aria-label="刪除此訓練紀錄"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* 一列最多四個動作，超過就換行 */}
                    <div className="grid grid-cols-4 gap-2">
                      {session.exercises.map(ex => {
                        const doneSets = ex.sets.filter(set => set.completed);
                        const topSet = doneSets[0] || ex.sets[0];
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => setExpandedExerciseId(prev => prev === ex.id ? null : ex.id)}
                            className={`rounded-[14px] bg-[#F5F5F7] p-1.5 text-left ${expandedExerciseId === ex.id ? 'ring-2 ring-black/20' : ''}`}
                          >
                            <div className="w-full aspect-square rounded-[10px] overflow-hidden bg-white">
                              <ExerciseSmallGif name={ex.name} />
                            </div>
                            <div className="mt-1 text-[11px] leading-tight text-slate-900 line-clamp-2">{ex.name}</div>
                            <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                              {doneSets.length || ex.sets.length} 組
                              {topSet ? ` · ${topSet.weight}kg` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {session.exercises.filter(ex => ex.id === expandedExerciseId).map(ex => (
                      <div key={ex.id} className="rounded-[14px] bg-[#F5F5F7] p-3 space-y-2 relative">
                        {confirmDelete?.exerciseId === ex.id ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] text-slate-700">刪除這個動作？</span>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => executeDeleteExercise(session.id, ex.id)} className="text-[13px] text-red-600">確認</button>
                              <button type="button" onClick={() => setConfirmDelete(null)} className="text-[13px] text-slate-500">取消</button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between">
                              <div className="text-[14px] font-semibold text-slate-900">{ex.name}</div>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete({ sessionId: session.id, exerciseId: ex.id })}
                                className="text-red-500"
                                aria-label="刪除此動作"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            {ex.sets.map((set, sIdx) => (
                              <div key={set.id} className="flex items-center justify-between text-[13px] tabular-nums">
                                <span className="text-slate-500">#{sIdx + 1}</span>
                                <span>{set.weight} kg · {set.reps} 次</span>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => onSaveAsRoutine(session)}
                      style={{ backgroundColor: lightTheme.accent }}
                      className="w-full h-11 text-black font-semibold rounded-[12px] text-[15px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-sm"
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

      <div className="bg-white rounded-[22px] p-4 border border-slate-100 shadow-sm space-y-4 overflow-hidden relative">
        {!entitlement.isPro && (
          <button
            type="button"
            onClick={() => setShowPaywall(true)}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center bg-white/10"
          >
            <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center mb-2">
              <Lock className="w-5 h-5" />
            </div>
            <div className="text-[15px] font-semibold text-slate-900">肌群訓練容量分佈</div>
            <div className="text-[13px] text-slate-600 mt-1">升級 Pro 後可查看完整熱力圖</div>
          </button>
        )}
        <div className={!entitlement.isPro ? 'space-y-5 filter blur-[5px] pointer-events-none select-none' : 'space-y-5'}>
        {/* Header */}
        <div className="flex justify-between items-center">
           <div className="flex items-center gap-3 sm:gap-3.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11 border border-slate-200/80 rounded-2xl flex items-center justify-center bg-white shadow-xs">
                <BarChart3 className="w-5 h-5 text-slate-900" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-[17px] font-semibold text-slate-900 tracking-tight">肌群訓練容量分佈</h3>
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
              <div className="divide-y divide-slate-100">
                {muscleGroupsList.map(muscle => {
                  const data = volumeAnalysis.muscleMapData[muscle];
                  return (
                    <button
                      key={muscle}
                      onClick={() => setSelectedVolumeMuscle(muscle)}
                      className="w-full flex items-center justify-between gap-3 py-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: data.color }}
                        />
                        <span className="text-[15px] font-bold text-slate-900 truncate">
                          {data.nameCn}
                        </span>
                      </span>
                      <span className="text-[15px] font-black text-slate-900 tabular-nums shrink-0">
                        {data.sets} 組
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
        featureTitle="本週報告與肌群訓練容量分佈"
        featureDescription="升級耶巴蒂 Pro 後，可查看本週報告和肌群訓練容量分佈。"
      />
    </div>
  );
};