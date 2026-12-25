import React, { useState, useContext, useMemo, useEffect } from 'react';
import { AppContext } from '../App';
import { RoutineTemplate, MuscleGroup, ExerciseEntry, SetEntry, WorkoutSession } from '../types';
import { ExerciseSmallGif } from './ExerciseSmallGif';
import { ExerciseGifDisplay } from './ExerciseGifDisplay';
import { getMuscleGroup, getMuscleGroupDisplay, getExerciseMethod } from '../utils/fitnessMath';
import { ORGANIZED_EXERCISES, EXERCISE_DATABASE } from './WorkoutView';
import { maleSafe, maleFree, femaleSafe, femaleFree } from '../data/generatedRoutines';
import { 
  LayoutGrid, Trash2, ArrowLeft, Plus, Minus, ChevronRight, X, Search, Edit2, 
  Check, BookOpen, ChevronLeft, Zap, Play, Save, 
  Target, PlusCircle, MinusCircle, Loader2, Timer, PlusSquare,
  PlayCircle, Clock, ChevronUp, ChevronDown, ShieldCheck, Flame, Dumbbell, Lock,
  PauseCircle, RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { lightTheme } from '../themeStyles';
import { useEntitlement } from '../services/storeKitBridge';
import { ProPaywall } from './ProPaywall';
import { triggerHapticSuccess } from '../utils/feedback';
import { formatWorkoutDuration } from './WorkoutView';

interface IntegratedWorkoutViewProps {
  routine: RoutineTemplate;
  sessionExercises: ExerciseEntry[];
  setSessionExercises: React.Dispatch<React.SetStateAction<ExerciseEntry[]>>;
  onClose: () => void;
  onFinish: (finalSession: WorkoutSession) => void;
}

const IntegratedWorkoutView: React.FC<IntegratedWorkoutViewProps> = ({ 
  routine, 
  sessionExercises, 
  setSessionExercises, 
  onClose,
  onFinish 
}) => {
  const context = useContext(AppContext);
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [timerAccumulatedMs, setTimerAccumulatedMs] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [elapsedTime, setElapsedTime] = useState<string>("00:00");
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  useEffect(() => {
    let intervalId: number | undefined;

    const calcCurrentMs = () => {
      if (timerStatus === 'running' && timerStartedAt) {
        return timerAccumulatedMs + Math.max(0, Date.now() - timerStartedAt);
      }
      return timerAccumulatedMs;
    };

    setElapsedTime(formatWorkoutDuration(calcCurrentMs()));

    if (timerStatus === 'running' && timerStartedAt) {
      intervalId = window.setInterval(() => {
        setElapsedTime(formatWorkoutDuration(calcCurrentMs()));
      }, 500);
    }

    return () => {
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [timerStatus, timerStartedAt, timerAccumulatedMs]);

  const startWorkoutTimer = () => {
    if (timerStatus === 'running') return;
    setTimerStartedAt(Date.now());
    setTimerStatus('running');
  };

  const pauseWorkoutTimer = () => {
    if (timerStatus !== 'running') return;
    const now = Date.now();
    const elapsedSinceStart = timerStartedAt ? Math.max(0, now - timerStartedAt) : 0;
    setTimerAccumulatedMs(prev => prev + elapsedSinceStart);
    setTimerStartedAt(null);
    setTimerStatus('paused');
  };

  const resumeWorkoutTimer = () => {
    if (timerStatus !== 'paused') return;
    setTimerStartedAt(Date.now());
    setTimerStatus('running');
  };

  const resetWorkoutTimer = () => {
    setTimerStartedAt(null);
    setTimerAccumulatedMs(0);
    setTimerStatus('idle');
    setElapsedTime("00:00");
  };

  const updateSetData = (exIndex: number, setId: string, updates: Partial<SetEntry>, sIdx: number) => {
    setSessionExercises(prev => {
      const newExs = [...prev];
      const ex = { ...newExs[exIndex] };
      ex.sets = ex.sets.map((s, i) => {
        if (s.id === setId) return { ...s, ...updates };
        if (updates.weight !== undefined && sIdx === 0) return { ...s, weight: updates.weight };
        return s;
      });
      newExs[exIndex] = ex;
      return newExs;
    });
  };

  const addSetToEx = (exIndex: number) => {
    setSessionExercises(prev => {
      const newExs = [...prev];
      const ex = { ...newExs[exIndex] };
      const lastSet = ex.sets[ex.sets.length - 1];
      ex.sets = [...ex.sets, { 
        id: crypto.randomUUID(), 
        weight: lastSet?.weight || 0, 
        reps: lastSet?.reps || 10, 
        completed: false 
      }];
      newExs[exIndex] = ex;
      return newExs;
    });
  };

  const removeSetFromEx = (exIndex: number, setId: string) => {
    setSessionExercises(prev => {
      const newExs = [...prev];
      const ex = { ...newExs[exIndex] };
      ex.sets = ex.sets.filter(s => s.id !== setId);
      newExs[exIndex] = ex;
      return newExs;
    });
  };

  const handleSaveWorkout = () => {
    const completedExercises = sessionExercises.filter(ex => 
      ex.sets.some(set => set.completed)
    );
    if (completedExercises.length === 0) {
      context?.showToast('請至少勾選 1 組完成動作再儲存訓練紀錄', 'info');
      return;
    }
    const finalDuration = timerAccumulatedMs + (timerStartedAt && timerStatus === 'running' ? Date.now() - timerStartedAt : 0);
    const finalStartTime = finalDuration > 0 ? (Date.now() - finalDuration) : (timerStartedAt || Date.now());
    const finalSession: WorkoutSession = {
      id: crypto.randomUUID(),
      startTime: finalStartTime,
      timerStartedAt: timerStartedAt || undefined,
      timerAccumulatedMs: finalDuration,
      timerStatus: 'idle',
      endTime: Date.now(),
      title: routine.name,
      exercises: completedExercises
    };
    onFinish(finalSession);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 pb-48">
      <div className="flex items-center gap-3 px-1 sticky top-0 z-[60] bg-white/95 backdrop-blur-xl py-3 border-b border-black/5">
        <button 
          onClick={() => { if (timerStatus === 'running') { setShowLeaveConfirm(true); return; } onClose(); }} 
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-black active:scale-90 transition-all bg-slate-100 border border-black/5"
          aria-label="返回課表"
        >
          <ArrowLeft className="w-6 h-6 stroke-[3]" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-bold text-slate-500 truncate">{routine.name}</div>
          <div className="text-xl font-black tabular-nums text-black leading-none mt-0.5">運動時間 {elapsedTime}</div>
        </div>
        <button
          type="button"
          onClick={handleSaveWorkout}
          style={{ backgroundColor: '#CCFF00', color: '#000000' }}
          className="h-10 px-4 rounded-xl text-sm font-black border border-black/10 active:scale-95"
        >
          完成
        </button>
      </div>

      <div className="space-y-16">
        {sessionExercises.map((ex, exIdx) => (
          <div key={ex.id} className="space-y-6">
            <div className="flex items-center gap-4 px-1">
               <div style={{ backgroundColor: '#CCFF00' }} className="w-12 h-12 rounded-2xl flex items-center justify-center text-black font-black text-xl border border-black/10 shrink-0 shadow-xs">#{exIdx + 1}</div>
               <div className="flex-1 min-w-0 flex items-center gap-3">
                 <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center border border-black/5">
                   <ExerciseSmallGif name={ex.name} />
                 </div>
                 <h3 style={{ color: lightTheme.text }} className="text-xl font-black uppercase tracking-tight leading-tight py-1">{ex.name}</h3>
               </div>
            </div>

            <div style={{ backgroundColor: lightTheme.card }} className="mx-1 p-5 rounded-[28px] border border-black/5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2.5 text-black">
                <BookOpen className="w-5 h-5" />
                <h3 className="text-[12px] font-black uppercase tracking-widest">動作說明</h3>
              </div>
              <p className="text-sm font-medium text-black leading-relaxed whitespace-pre-line">
                {getExerciseMethod(ex.name)}
              </p>
            </div>

            <div className="space-y-3 px-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-black" />
                  <h3 style={{ color: lightTheme.text }} className="text-xs font-black tracking-wider">訓練組數</h3>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/5 border border-black/10 rounded-lg">
                    <Timer className={`w-3.5 h-3.5 ${timerStatus === 'running' ? 'animate-pulse text-[#82CC00]' : 'text-black'}`} />
                    <span className="text-[11px] font-black font-sans text-black tabular-nums">{elapsedTime}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {timerStatus === 'idle' && (
                    <button onClick={startWorkoutTimer} className="flex items-center gap-1 text-black text-xs font-black active:scale-95 transition-transform">
                      <PlayCircle className="w-4 h-4 fill-current" /> 開始
                    </button>
                  )}
                  {timerStatus === 'running' && (
                    <>
                      <button onClick={pauseWorkoutTimer} className="flex items-center gap-1 text-black text-xs font-black active:scale-95 transition-transform">
                        <PauseCircle className="w-4 h-4 fill-current" /> 暫停
                      </button>
                      <button onClick={resetWorkoutTimer} className="flex items-center gap-1 text-slate-500 hover:text-black text-xs font-bold active:scale-95 transition-transform">
                        <RotateCcw className="w-3.5 h-3.5" /> 重設
                      </button>
                    </>
                  )}
                  {timerStatus === 'paused' && (
                    <>
                      <button onClick={resumeWorkoutTimer} className="flex items-center gap-1 text-black text-xs font-black active:scale-95 transition-transform">
                        <PlayCircle className="w-4 h-4 fill-current" /> 繼續
                      </button>
                      <button onClick={resetWorkoutTimer} className="flex items-center gap-1 text-slate-500 hover:text-black text-xs font-bold active:scale-95 transition-transform">
                        <RotateCcw className="w-3.5 h-3.5" /> 重設
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* 欄位標題（僅表頭標示單位） */}
              <div className="flex items-center gap-1.5 px-2 text-[11px] font-bold text-slate-500 select-none">
                <div className="w-9 shrink-0 text-center">組數</div>
                <div className="flex-[1.15] min-w-0 text-center">重量 (kg) · ±2.5</div>
                <div className="flex-1 min-w-0 text-center">次數 · ±1</div>
                <div className="w-11 shrink-0 text-center">完成</div>
              </div>

              <div className="space-y-2">
                {ex.sets.map((set, sIdx) => (
                  <div key={set.id} className={`flex items-center gap-1.5 p-2 rounded-2xl border transition-all ${set.completed ? 'bg-[#CCFF00] border-black/80 shadow-xs' : 'bg-white border-slate-200 shadow-2xs'}`}>
                    <div className="w-9 shrink-0 flex flex-col items-center justify-center gap-0.5">
                      <span className="text-xs font-black text-slate-900 font-mono tabular-nums leading-none">#{sIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeSetFromEx(exIdx, set.id)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 active:scale-90"
                        aria-label={`刪除第 ${sIdx + 1} 組`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* 重量 ±2.5kg */}
                    <div className={`flex-[1.15] min-w-0 h-11 rounded-xl border flex items-center overflow-hidden ${set.completed ? 'bg-white/95 border-black/25' : 'bg-slate-50 border-slate-300/80'}`}>
                      <button
                        type="button"
                        onClick={() => updateSetData(exIdx, set.id, { weight: Math.max(0, Math.round(((set.weight || 0) - 2.5) * 10) / 10) }, sIdx)}
                        className="w-8 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-r border-black/10 shrink-0"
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
                        onChange={e => updateSetData(exIdx, set.id, { weight: Math.max(0, Number(e.target.value)) }, sIdx)}
                        style={{ color: '#000000' }}
                        className="flex-1 min-w-0 w-full h-full bg-transparent text-center text-base font-black tabular-nums outline-none px-0.5 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => updateSetData(exIdx, set.id, { weight: Math.round(((set.weight || 0) + 2.5) * 10) / 10 }, sIdx)}
                        className="w-8 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-l border-black/10 shrink-0"
                        aria-label="增加 2.5 公斤"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* 次數 ±1 */}
                    <div className={`flex-1 min-w-0 h-11 rounded-xl border flex items-center overflow-hidden ${set.completed ? 'bg-white/95 border-black/25' : 'bg-slate-50 border-slate-300/80'}`}>
                      <button
                        type="button"
                        onClick={() => updateSetData(exIdx, set.id, { reps: Math.max(0, (set.reps || 0) - 1) }, sIdx)}
                        className="w-8 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-r border-black/10 shrink-0"
                        aria-label="減少 1 次"
                      >
                        <Minus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={set.reps || ''}
                        placeholder="0"
                        onChange={e => updateSetData(exIdx, set.id, { reps: Math.max(0, Number(e.target.value)) }, sIdx)}
                        style={{ color: '#000000' }}
                        className="flex-1 min-w-0 w-full h-full bg-transparent text-center text-base font-black tabular-nums outline-none px-0.5 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => updateSetData(exIdx, set.id, { reps: (set.reps || 0) + 1 }, sIdx)}
                        className="w-8 h-full flex items-center justify-center bg-slate-100/90 hover:bg-slate-200 active:bg-slate-300 text-slate-900 border-l border-black/10 shrink-0"
                        aria-label="增加 1 次"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* 完成確認鈕 44x44 */}
                    <button
                      type="button"
                      onClick={() => {
                        const nc = !set.completed;
                        if (nc && context) context.triggerRestTimer();
                        updateSetData(exIdx, set.id, { completed: nc }, sIdx);
                      }}
                      className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-all active:scale-90 border-2 shrink-0 ${
                        set.completed
                          ? 'bg-black border-black text-[#CCFF00] shadow-sm'
                          : 'bg-white border-slate-900/45 text-slate-800 hover:bg-slate-100 shadow-2xs'
                      }`}
                      aria-label={set.completed ? `取消完成第 ${sIdx + 1} 組` : `完成第 ${sIdx + 1} 組`}
                    >
                      <Check className="w-5 h-5 stroke-[3.2]" />
                    </button>
                  </div>
                ))}
              </div>

              {/* 新增一組置於最後一組正下方 */}
              <button
                type="button"
                onClick={() => addSetToEx(exIdx)}
                className="w-full h-11 rounded-2xl border-2 border-dashed border-slate-300 hover:border-black bg-slate-50 hover:bg-slate-100 text-slate-900 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <PlusCircle className="w-4 h-4 stroke-[2.5]" />
                <span>新增一組</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-[105px] left-0 right-0 z-[70] px-6 max-w-md mx-auto">
         <button 
           onClick={handleSaveWorkout} 
           style={{ backgroundColor: '#000000', color: '#FFFFFF' }}
           className="w-full font-black h-14 rounded-2xl uppercase text-base active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3 tracking-tight"
         >
           <Save className="w-5 h-5 stroke-[2.5]" style={{ color: '#CCFF00' }} /> 儲存訓練紀錄
         </button>
      </div>

      <AnimatePresence>
        {showLeaveConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLeaveConfirm(false)}
            className="fixed inset-0 bg-black/55 z-[1100] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <h3 className="text-base font-black text-slate-900">離開進行中的課表訓練？</h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                訓練計時器正在運行，離開將不會儲存目前尚未送出的組數。
              </p>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowLeaveConfirm(false)}
                  className="flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  繼續訓練
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLeaveConfirm(false);
                    onClose();
                  }}
                  className="flex-1 h-11 rounded-xl bg-rose-600 text-white font-black text-xs cursor-pointer"
                >
                  確認離開
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export const RoutineView: React.FC<{ 
  onStartRoutine: (template: RoutineTemplate) => void;
  onWorkoutSaved?: () => void;
}> = ({ onStartRoutine, onWorkoutSaved }) => {
  const context = useContext(AppContext);
  const entitlement = useEntitlement();
  const [showPaywall, setShowPaywall] = useState(false);
  const [previewRoutine, setPreviewRoutine] = useState<RoutineTemplate | null>(null);
  const [integratedRoutine, setIntegratedRoutine] = useState<RoutineTemplate | null>(null);
  const [sessionExercises, setSessionExercises] = useState<ExerciseEntry[]>([]);
  
  const [isCreating, setIsCreating] = useState(false);
  const [isAddingExercise, setIsAddingExercise] = useState(false);
  const [confirmDeleteRoutineId, setConfirmDeleteRoutineId] = useState<string | null>(null);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState('');
  
  const [activeCategory, setActiveCategory] = useState<string>('chest');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExName, setSelectedExName] = useState<string | null>(null);
  
  const [mockSets, setMockSets] = useState<SetEntry[]>([]);
  
  // 參考 IMG_9161.PNG 的狀態：每週天數 (2, 3, 4, 5), 性別 (男/女), 新手安全模式 (開關)
  const [weeklyDays, setWeeklyDays] = useState<number>(2);
  const [selectedGender, setSelectedGender] = useState<'male' | 'female'>('male');
  const [safetyMode, setSafetyMode] = useState<boolean>(true);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [planSearch, setPlanSearch] = useState('');

  const customRoutines = context?.customRoutines || [];
  const setCustomRoutines = context?.setCustomRoutines || (() => {});
  const setHistory = context?.setHistory || (() => {});
  const history = context?.history || [];

  useEffect(() => {
    if (selectedExName) {
      setMockSets(Array.from({ length: 4 }).map(() => ({
        id: crypto.randomUUID(), weight: 0, reps: 10, completed: false
      })));
    }
  }, [selectedExName]);

  const filteredExercises = useMemo(() => {
    if (searchTerm) {
      return EXERCISE_DATABASE.filter(ex => ex.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    return ORGANIZED_EXERCISES[activeCategory] || [];
  }, [searchTerm, activeCategory]);

  const isExactMatch = useMemo(() => {
    return EXERCISE_DATABASE.some(ex => ex.toLowerCase() === searchTerm.trim().toLowerCase());
  }, [searchTerm]);

  const currentWeeklySystem = useMemo(() => {
    const systems = selectedGender === 'male'
      ? (safetyMode ? maleSafe : maleFree)
      : (safetyMode ? femaleSafe : femaleFree);
    return systems[weeklyDays] || systems[2];
  }, [selectedGender, safetyMode, weeklyDays]);

  const activePlanDay = currentWeeklySystem.days[Math.min(selectedDayIndex, currentWeeklySystem.days.length - 1)] || currentWeeklySystem.days[0];
  const planQuery = planSearch.trim().toLowerCase();
  const visiblePlanExercises = activePlanDay
    ? activePlanDay.exercises.filter(ex => (
      !planQuery
      || ex.name.toLowerCase().includes(planQuery)
      || activePlanDay.name.toLowerCase().includes(planQuery)
    ))
    : [];
  const visibleCustomRoutines = customRoutines.filter(routine => (
    !planQuery
    || routine.name.toLowerCase().includes(planQuery)
    || routine.exercises.some(ex => ex.name.toLowerCase().includes(planQuery))
  ));

  const createRoutine = () => {
    if (!newRoutineName.trim()) return;
    if (!entitlement.isPro && customRoutines.length >= 2) {
      setShowPaywall(true);
      return;
    }
    const newRoutine: RoutineTemplate = { id: crypto.randomUUID(), name: newRoutineName, exercises: [] };
    setCustomRoutines([newRoutine, ...customRoutines]);
    setNewRoutineName('');
    setIsCreating(false);
    setPreviewRoutine(newRoutine);
  };

  const deleteRoutine = (id: string) => {
    setConfirmDeleteRoutineId(id);
  };

  const confirmDeleteRoutine = () => {
    if (!confirmDeleteRoutineId) return;
    setCustomRoutines(prev => prev.filter(r => r.id !== confirmDeleteRoutineId));
    setConfirmDeleteRoutineId(null);
    setPreviewRoutine(null);
    context?.showToast('已刪除自訂課表', 'info');
  };

  const renameRoutine = () => {
    if (!previewRoutine || !tempName.trim()) return;
    const updated = { ...previewRoutine, name: tempName };
    setCustomRoutines(prev => prev.map(r => r.id === previewRoutine.id ? updated : r));
    setPreviewRoutine(updated);
    setIsEditingName(false);
  };

  const addExerciseToTemplate = () => {
    if (!previewRoutine || !selectedExName) return;
    const firstSet = mockSets[0];
    const newEntry = {
      id: crypto.randomUUID(),
      name: selectedExName,
      muscleGroup: getMuscleGroup(selectedExName),
      defaultSets: mockSets.length,
      defaultReps: firstSet?.reps || 10,
      defaultWeight: firstSet?.weight || 0
    };
    const updatedRoutine = { ...previewRoutine, exercises: [...previewRoutine.exercises, newEntry] };
    setCustomRoutines(prev => prev.map(r => r.id === previewRoutine.id ? updatedRoutine : r));
    setPreviewRoutine(updatedRoutine);
    setIsAddingExercise(false);
    setSelectedExName(null);
    setSearchTerm('');
  };

  const removeExerciseFromTemplate = (exId: string) => {
    if (!previewRoutine) return;
    const updatedRoutine = { ...previewRoutine, exercises: previewRoutine.exercises.filter(e => e.id !== exId) };
    setCustomRoutines(prev => prev.map(r => r.id === previewRoutine.id ? updatedRoutine : r));
    setPreviewRoutine(updatedRoutine);
  };

  const handleEnterIntegratedMode = (template: RoutineTemplate) => {
    const initialData: ExerciseEntry[] = template.exercises.map(te => ({
      id: crypto.randomUUID(),
      name: te.name,
      muscleGroup: te.muscleGroup,
      sets: Array.from({ length: te.defaultSets || 4 }).map((_, idx) => ({
        id: crypto.randomUUID(),
        weight: idx === 0 ? te.defaultWeight : 0,
        reps: te.defaultReps,
        completed: false
      }))
    }));
    setSessionExercises(initialData);
    setIntegratedRoutine(template);
  };

  const handleFinishIntegratedWorkout = (finalSession: WorkoutSession) => {
    const updated = [finalSession, ...history];
    setHistory(updated);
    try {
      localStorage.setItem('ironlog_v3_history', JSON.stringify(updated));
    } catch (_) {}
    triggerHapticSuccess();
    setIntegratedRoutine(null);
    setPreviewRoutine(null);
    if (onWorkoutSaved) {
      onWorkoutSaved();
    }
  };

  if (integratedRoutine) {
    return (
      <IntegratedWorkoutView 
        routine={integratedRoutine} 
        sessionExercises={sessionExercises}
        setSessionExercises={setSessionExercises}
        onClose={() => {
          setIntegratedRoutine(null);
          setPreviewRoutine(null);
        }}
        onFinish={handleFinishIntegratedWorkout}
      />
    );
  }

  if (previewRoutine) {
    const isCustom = customRoutines.some(r => r.id === previewRoutine.id);
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6 pb-44">
        <div className="flex items-center gap-4 px-1">
          <button 
            onClick={() => setPreviewRoutine(null)} 
            style={{ backgroundColor: '#CCFF00' }} 
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-black active:scale-90 transition-all shadow-sm border border-black/10"
          >
            <ArrowLeft className="w-6 h-6 stroke-[3]" />
          </button>
          <div className="flex-1 overflow-hidden">
            {isEditingName ? (
              <div className="flex gap-2">
                <input autoFocus value={tempName} onChange={e => setTempName(e.target.value)} onBlur={renameRoutine} className="bg-transparent border-b border-black text-xl font-black text-black outline-none w-full uppercase" />
                <button onClick={renameRoutine} className="p-2 text-black"><Check className="w-6 h-6" /></button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <h2 style={{ color: lightTheme.text }} className="text-xl font-black tracking-tight uppercase leading-tight py-1">{previewRoutine.name}</h2>
                {isCustom && <button onClick={() => { setTempName(previewRoutine.name); setIsEditingName(true); }} className="p-2 bg-slate-100 rounded-lg text-black"><Edit2 className="w-4 h-4" /></button>}
              </div>
            )}
          </div>
          {isCustom && <button onClick={() => deleteRoutine(previewRoutine.id)} className="w-11 h-11 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center border border-red-100 active:scale-90 transition-all"><Trash2 className="w-5 h-5" /></button>}
        </div>
        
        <div className="space-y-3.5">
          {previewRoutine.exercises.map((ex, idx) => (
            <div key={ex.id} style={{ backgroundColor: lightTheme.card }} className="rounded-[28px] p-4 border border-black/5 flex items-center justify-between group shadow-sm">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-black text-[#CCFF00] font-black text-xs flex items-center justify-center shrink-0">{idx + 1}</span>
                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center border border-black/5">
                  <ExerciseSmallGif name={ex.name} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 style={{ color: lightTheme.text }} className="font-black text-base uppercase tracking-tight pr-2 leading-tight py-0.5">{ex.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] font-black text-black uppercase tracking-wider">{getMuscleGroupDisplay(ex.muscleGroup).cn}</span>
                    <div className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="text-[11px] font-bold text-stone-500 uppercase">{ex.defaultSets} 組 x {ex.defaultReps} 次</span>
                  </div>
                </div>
              </div>
              {isCustom && (
                <button onClick={() => removeExerciseFromTemplate(ex.id)} style={{ backgroundColor: lightTheme.bg }} className="w-10 h-10 rounded-xl flex items-center justify-center text-black active:text-red-500 border border-black/5 shadow-inner ml-2"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
          ))}
        </div>

        {isCustom && (
          <button 
            onClick={() => { setIsAddingExercise(true); setSearchTerm(''); }} 
            style={{ backgroundColor: '#CCFF00' }} 
            className="w-full py-4 border border-black/10 rounded-2xl text-[13px] font-black uppercase text-black flex items-center justify-center gap-2.5 active:scale-95 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[3]" /> 新增動作項目
          </button>
        )}
        
        <div className="fixed bottom-[105px] left-0 right-0 z-50 flex flex-col gap-3 px-6 max-w-md mx-auto">
          <button 
            onClick={() => handleEnterIntegratedMode(previewRoutine)} 
            style={{ backgroundColor: '#CCFF00', color: '#000000' }}
            className="w-full font-black h-14 rounded-2xl uppercase tracking-tight text-base shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all border border-black/10"
          >
            套用並開始訓練 <ChevronRight className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        <AnimatePresence>
          {isAddingExercise && (
            <div className="fixed inset-0 z-[100] flex items-end justify-center">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => { setIsAddingExercise(false); setSelectedExName(null); }} />
              <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="relative w-full max-w-md bg-white rounded-t-[40px] p-6 pb-12 border-t border-black/5 shadow-2xl safe-bottom max-h-[90vh] overflow-hidden flex flex-col">
                <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-6 shrink-0" />
                <div className="flex justify-between items-center mb-5 shrink-0">
                  <div className="flex items-center gap-2 overflow-hidden flex-1">
                    {selectedExName ? (
                      <>
                        <button onClick={() => setSelectedExName(null)} className="p-2 -ml-2 active:scale-90 transition-all shrink-0">
                          <ChevronLeft className="w-7 h-7 text-black stroke-[3.5]" />
                        </button>
                        <h2 style={{ color: lightTheme.text }} className="text-xl font-black uppercase leading-tight py-1">
                          {selectedExName}
                        </h2>
                      </>
                    ) : (
                      <h3 style={{ color: lightTheme.text }} className="text-xl font-black uppercase pr-2">選取項目</h3>
                    )}
                  </div>
                  <button onClick={() => { setIsAddingExercise(false); setSelectedExName(null); }} style={{ backgroundColor: lightTheme.card }} className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-black border border-black/5 active:scale-90"><X className="w-6 h-6" /></button>
                </div>

                <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
                  {!selectedExName ? (
                    <>
                      <div style={{ backgroundColor: lightTheme.card }} className="flex items-center gap-3 border border-black/5 rounded-2xl px-4 py-3 shadow-inner shrink-0">
                        <Search className="w-5 h-5 text-black" />
                        <input 
                          placeholder="搜尋動作庫..." 
                          value={searchTerm} 
                          onChange={e => setSearchTerm(e.target.value)} 
                          className="bg-transparent w-full text-base font-black outline-none placeholder:text-stone-400" 
                          style={{ color: lightTheme.text }}
                        />
                      </div>

                      {!searchTerm && (
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 shrink-0">
                          {Object.keys(ORGANIZED_EXERCISES).map(cat => (
                            <button 
                              key={cat} 
                              onClick={() => setActiveCategory(cat)} 
                              className={`shrink-0 px-4 py-2 rounded-xl text-[12px] font-black uppercase tracking-wider transition-all border ${activeCategory === cat ? 'bg-[#CCFF00] text-black border-black shadow-xs' : 'bg-slate-50 text-stone-600 border-black/5'}`}
                            >
                              {getMuscleGroupDisplay(cat as MuscleGroup).cn}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pb-12">
                        <div className="grid grid-cols-1 gap-2.5">
                          {searchTerm.trim() && !isExactMatch && (
                            <motion.button 
                              whileTap={{ scale: 0.95 }} 
                              onClick={() => setSelectedExName(searchTerm.trim())} 
                              style={{ backgroundColor: lightTheme.card }}
                              className="p-4 rounded-[22px] border border-black/5 flex items-center justify-between group shadow-sm"
                            >
                              <div className="flex items-center gap-3">
                                <div style={{ backgroundColor: '#CCFF00' }} className="w-10 h-10 rounded-xl flex items-center justify-center text-black shadow-xs">
                                  <PlusSquare className="w-5 h-5" />
                                </div>
                                <div className="text-left overflow-hidden">
                                  <div className="text-[11px] font-black uppercase tracking-wider text-stone-500">建立自訂動作</div>
                                  <div style={{ color: lightTheme.text }} className="text-base font-black uppercase leading-tight mt-0.5">{searchTerm}</div>
                                </div>
                              </div>
                              <ChevronRight className="w-5 h-5 text-black stroke-[3]" />
                            </motion.button>
                          )}

                          {filteredExercises.map(exName => (
                            <button 
                              key={exName} 
                              onClick={() => setSelectedExName(exName)} 
                              style={{ backgroundColor: lightTheme.card }} 
                              className="p-3 rounded-[22px] text-left border border-black/5 flex items-center gap-3.5 active:border-black/20 group transition-all shadow-sm"
                            >
                              <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center border border-black/5">
                                <ExerciseSmallGif name={exName} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div style={{ color: lightTheme.text }} className="text-base font-black uppercase leading-tight">{exName}</div>
                                <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mt-1 flex items-center justify-between">
                                  {getMuscleGroupDisplay(getMuscleGroup(exName)).cn}
                                  <Plus className="w-4 h-4 text-black stroke-[3] opacity-0 group-active:opacity-100 transition-opacity" />
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 pb-28">
                      <div className="w-full relative px-1">
                        <ExerciseGifDisplay name={selectedExName} />
                      </div>

                      <div style={{ backgroundColor: lightTheme.card }} className="mx-1 p-5 rounded-[24px] border border-black/5 space-y-2.5 shadow-sm">
                        <div className="flex items-center gap-2 text-black">
                          <BookOpen className="w-4 h-4" />
                          <h3 className="text-[11px] font-black uppercase tracking-wider">動作說明</h3>
                        </div>
                        <p className="text-sm font-medium text-black leading-relaxed whitespace-pre-line">
                          {getExerciseMethod(selectedExName)}
                        </p>
                      </div>

                      <div className="space-y-3 px-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-black">
                            <Target className="w-4 h-4" />
                            <h3 style={{ color: lightTheme.text }} className="text-xs font-black uppercase tracking-wider">設定組數</h3>
                          </div>
                          <span className="text-[11px] font-bold text-slate-500">共 {mockSets.length} 組</span>
                        </div>

                        <div className="grid grid-cols-[40px_1fr_1fr_44px] gap-1.5 items-center px-2 pt-1 text-[11px] font-black text-slate-500">
                          <span className="text-center">組數</span>
                          <span className="text-center">重量 (kg) · ±2.5</span>
                          <span className="text-center">次數 · ±1</span>
                          <span className="text-center">完成</span>
                        </div>

                        <div className="space-y-2.5">
                          {mockSets.map((set, index) => (
                            <div key={set.id} className={`relative grid grid-cols-[40px_1fr_1fr_44px] gap-1.5 items-center p-2 pt-3 rounded-2xl border transition-all ${set.completed ? 'bg-[#CCFF00]/25 border-black shadow-xs' : 'bg-white border-black/10 shadow-sm'}`}>
                              <button
                                type="button"
                                onClick={() => setMockSets(mockSets.filter(s => s.id !== set.id))}
                                className="absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 active:text-black"
                                aria-label={`刪除此組 ${index + 1}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <div className="flex items-center justify-center pl-3">
                                <span className="text-sm font-black text-black tabular-nums leading-none">#{index + 1}</span>
                              </div>

                              <div className="flex items-center bg-slate-100 rounded-xl border border-black/10 overflow-hidden h-11">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nw = Math.max(0, Math.round(((set.weight || 0) - 2.5) * 10) / 10);
                                    setMockSets(mockSets.map(s => (s.id === set.id || index === 0) ? { ...s, weight: nw } : s));
                                  }}
                                  className="w-8 h-full shrink-0 flex items-center justify-center text-black hover:bg-slate-200 active:bg-slate-300 transition-colors"
                                  aria-label="減 2.5 公斤"
                                >
                                  <Minus className="w-3.5 h-3.5 stroke-[3]" />
                                </button>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  value={set.weight || ''}
                                  placeholder="0"
                                  onChange={e => {
                                    const nw = Math.max(0, Number(e.target.value));
                                    setMockSets(mockSets.map(s => (s.id === set.id || index === 0) ? { ...s, weight: nw } : s));
                                  }}
                                  style={{ color: '#000000' }}
                                  className="w-full min-w-0 bg-transparent text-center text-[16px] font-black tabular-nums outline-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none px-0.5"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nw = Math.round(((set.weight || 0) + 2.5) * 10) / 10;
                                    setMockSets(mockSets.map(s => (s.id === set.id || index === 0) ? { ...s, weight: nw } : s));
                                  }}
                                  className="w-8 h-full shrink-0 flex items-center justify-center text-black hover:bg-slate-200 active:bg-slate-300 transition-colors"
                                  aria-label="加 2.5 公斤"
                                >
                                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                                </button>
                              </div>

                              <div className="flex items-center bg-slate-100 rounded-xl border border-black/10 overflow-hidden h-11">
                                <button
                                  type="button"
                                  onClick={() => setMockSets(mockSets.map(s => s.id === set.id ? { ...s, reps: Math.max(0, (s.reps || 0) - 1) } : s))}
                                  className="w-8 h-full shrink-0 flex items-center justify-center text-black hover:bg-slate-200 active:bg-slate-300 transition-colors"
                                  aria-label="減 1 次"
                                >
                                  <Minus className="w-3.5 h-3.5 stroke-[3]" />
                                </button>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  value={set.reps || ''}
                                  placeholder="0"
                                  onChange={e => setMockSets(mockSets.map(s => s.id === set.id ? { ...s, reps: Math.max(0, Number(e.target.value)) } : s))}
                                  style={{ color: '#000000' }}
                                  className="w-full min-w-0 bg-transparent text-center text-[16px] font-black tabular-nums outline-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield] appearance-none px-0.5"
                                />
                                <button
                                  type="button"
                                  onClick={() => setMockSets(mockSets.map(s => s.id === set.id ? { ...s, reps: (s.reps || 0) + 1 } : s))}
                                  className="w-8 h-full shrink-0 flex items-center justify-center text-black hover:bg-slate-200 active:bg-slate-300 transition-colors"
                                  aria-label="加 1 次"
                                >
                                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => setMockSets(mockSets.map(s => s.id === set.id ? { ...s, completed: !s.completed } : s))}
                                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all active:scale-90 border-2 ${set.completed ? 'bg-black border-black text-[#CCFF00] shadow-md' : 'bg-white border-slate-900/45 text-slate-900/75 hover:border-black'}`}
                                aria-label={set.completed ? '取消勾選' : '勾選此組'}
                              >
                                <Check className="w-5 h-5 stroke-[3.5]" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setMockSets([...mockSets, { id: crypto.randomUUID(), weight: mockSets[mockSets.length-1]?.weight || 0, reps: mockSets[mockSets.length-1]?.reps || 10, completed: false }])}
                          className="w-full h-11 rounded-2xl border-2 border-dashed border-black/20 hover:border-black/40 bg-slate-50/70 active:scale-[0.99] flex items-center justify-center gap-2 text-xs font-black text-black transition-all"
                        >
                          <PlusCircle className="w-4 h-4" /> 新增一組
                        </button>
                      </div>

                      <div className="fixed bottom-8 left-0 right-0 z-50 px-6 max-w-md mx-auto">
                        <button onClick={addExerciseToTemplate} style={{ backgroundColor: '#CCFF00', color: '#000000' }} className="w-full font-black h-14 rounded-2xl uppercase text-base active:scale-95 shadow-xl flex items-center justify-center gap-3 transition-all border border-black/10">
                          <Check className="w-5 h-5 stroke-[3]" /> 確認並加入課表
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {confirmDeleteRoutineId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDeleteRoutineId(null)}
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
                <h3 className="text-base font-black text-slate-900">刪除這個自訂課表？</h3>
                <p className="text-xs text-slate-500 font-medium">刪除後無法復原，但不會影響過去已儲存的訓練歷史。</p>
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRoutineId(null)}
                    className="flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteRoutine}
                    className="flex-1 h-11 rounded-xl bg-rose-600 text-white font-black text-xs cursor-pointer"
                  >
                    確認刪除
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }


  return (
    <div className="space-y-6 pb-40 px-1">
      {/* 頂部標題區 - 依據 IMG_9161.PNG 設計 */}
      <div className="pt-2 space-y-3">
        <h1 className="text-[28px] sm:text-3xl font-black tracking-tight text-black">探索課表</h1>
        <p className="text-sm font-bold text-stone-500">依每週天數挑選分化，或建立自己的訓練。</p>
        <div className="flex items-center gap-3 bg-[#F5F5F7] rounded-2xl px-4 h-12">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            value={planSearch}
            onChange={event => setPlanSearch(event.target.value)}
            placeholder="搜尋課表或動作"
            className="bg-transparent w-full text-sm font-bold outline-none placeholder:text-stone-400"
          />
        </div>
      </div>

      {/* 每週訓練日數選擇器卡片 */}
      <div className="space-y-3">
        <h2 className="text-[17px] font-black text-black">
          每週訓練日數
        </h2>
        
        {/* 2日 / 3日 / 4日 / 5日 按鈕群組 */}
        <div className="grid grid-cols-4 gap-2.5">
          {[2, 3, 4, 5].map(days => {
            const isSelected = weeklyDays === days;
            return (
              <button
                key={days}
                onClick={() => setWeeklyDays(days)}
                className={`py-3.5 rounded-[18px] text-[16px] font-black transition-all border flex items-center justify-center ${
                  isSelected 
                    ? 'bg-[#CCFF00] text-black border-black shadow-xs scale-[1.02]' 
                    : 'bg-white text-stone-800 border-black/5 hover:border-black/20 shadow-xs'
                }`}
              >
                {days}日
              </button>
            );
          })}
        </div>
      </div>

      {/* 分化說明與性別切換列 */}
      <div className="flex items-center justify-between pt-1">
        <div className="text-[15px] font-black text-black">
          {weeklyDays} 日分化 · {currentWeeklySystem.days.length} 個訓練日
        </div>

        {/* 男 / 女 標籤切換 */}
        <div className="bg-white border border-black/5 p-1 rounded-2xl flex items-center gap-1 shadow-xs">
          <button
            onClick={() => setSelectedGender('male')}
            className={`px-3 py-1.5 rounded-xl text-[13px] font-black transition-all ${
              selectedGender === 'male' 
                ? 'bg-[#007AFF] text-white' 
                : 'text-stone-400'
            }`}
          >
            男
          </button>
          <button
            onClick={() => setSelectedGender('female')}
            className={`px-3 py-1.5 rounded-xl text-[13px] font-black transition-all ${
              selectedGender === 'female' 
                ? 'bg-[#FF2D55] text-white' 
                : 'text-stone-400'
            }`}
          >
            女
          </button>
        </div>
      </div>

      {/* 新手安全模式切換卡片 */}
      <div className="bg-white rounded-[24px] p-4 border border-black/5 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-lg">🛡️</span>
          <span className="text-[15px] font-black text-black">
            新手安全模式 (器械為主)
          </span>
        </div>

        {/* 綠色開關 Toggle (嚴格維持 #CCFF00，不使用其他綠色) */}
        <button
          type="button"
          onClick={() => setSafetyMode(!safetyMode)}
          className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors border ${
            safetyMode ? 'bg-[#CCFF00] border-black/20 justify-end' : 'bg-stone-200 border-black/5 justify-start'
          }`}
          aria-label="切換新手安全模式"
        >
          <motion.div 
            layout 
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className="bg-white w-6 h-6 rounded-full shadow-md border border-black/10" 
          />
        </button>
      </div>

      {/* 一次只看一天：上方選日，下面是該日動作，底部一顆開始 */}
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {currentWeeklySystem.days.map((routineDay, dIdx) => {
            const selected = activePlanDay?.id === routineDay.id;
            return (
              <button
                key={routineDay.id}
                type="button"
                onClick={() => setSelectedDayIndex(dIdx)}
                className={`shrink-0 h-11 px-4 rounded-2xl text-sm font-black border transition-all ${
                  selected
                    ? 'bg-[#CCFF00] text-black border-black'
                    : 'bg-white text-stone-700 border-black/10'
                }`}
              >
                第{dIdx + 1}天
              </button>
            );
          })}
        </div>

        {activePlanDay && (
          <div className="bg-white rounded-[28px] p-4 border border-black/5 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-3 px-1">
              <div className="min-w-0">
                <h3 className="text-[17px] font-black text-black leading-snug">{activePlanDay.name}</h3>
                <p className="text-[12px] font-bold text-stone-500 mt-0.5">
                  {activePlanDay.subTitle || '今天的訓練'} · 約 {activePlanDay.durationMinutes || 45} 分鐘
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRoutine(activePlanDay)}
                className="text-xs font-black text-stone-500 shrink-0"
              >
                詳情
              </button>
            </div>

            <div className="divide-y divide-black/[0.04]">
              {visiblePlanExercises.length === 0 && (
                <p className="py-4 text-sm font-bold text-stone-400">找不到符合的動作</p>
              )}
              {visiblePlanExercises.map((ex) => (
                <div key={ex.id} className="py-3 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-50 border border-black/5 shrink-0 flex items-center justify-center">
                    <ExerciseSmallGif name={ex.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-[16px] font-black text-black leading-snug truncate">{ex.name}</h4>
                    <p className="text-[13px] font-bold text-stone-500 mt-0.5">
                      {ex.defaultSets} 組
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleEnterIntegratedMode(activePlanDay)}
              style={{ backgroundColor: '#CCFF00', color: '#000000' }}
              className="w-full h-12 font-black rounded-2xl text-[15px] active:scale-[0.98] transition-all border border-black/10 flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              開始第{currentWeeklySystem.days.findIndex(day => day.id === activePlanDay.id) + 1}天
            </button>
          </div>
        )}
      </div>

      {/* 自訂課表專區 */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-black text-black">
              我的自訂課表
            </h3>
            {!entitlement.isPro && (
              <span className="text-[10px] font-black text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                免費版上限 2 組
              </span>
            )}
          </div>
          <span className="text-[11px] font-black text-stone-400 uppercase tracking-wider">
            {customRoutines.length} {entitlement.isPro ? '個課表' : '/ 2 個課表'}
          </span>
        </div>
        
        <button 
          onClick={() => {
            if (!entitlement.isPro && customRoutines.length >= 2) {
              setShowPaywall(true);
              return;
            }
            setIsCreating(true);
          }} 
          style={{ backgroundColor: '#CCFF00', color: '#000000' }}
          className="w-full py-4 text-black text-[15px] font-black rounded-2xl uppercase active:scale-95 transition-all shadow-sm flex items-center justify-center gap-2.5 border border-black/10"
        >
          {!entitlement.isPro && customRoutines.length >= 2 ? (
            <>
              <Lock className="w-5 h-5 stroke-[2.5]" />
              <span>建立課表 (已達上限 2 組 · 升級 Pro 解鎖無限組)</span>
            </>
          ) : (
            <>
              <Plus className="w-5 h-5 stroke-[3]" />
              <span>建立我的專屬課表</span>
            </>
          )}
        </button>

        <AnimatePresence>
          {isCreating && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ backgroundColor: lightTheme.card }} className="rounded-[28px] p-6 border border-black/5 shadow-sm space-y-5 overflow-hidden">
              <input autoFocus placeholder="課表名稱..." value={newRoutineName} onChange={e => setNewRoutineName(e.target.value)} style={{ color: '#000000' }} className="w-full bg-transparent border-b-2 border-black/10 py-3 text-2xl font-black uppercase outline-none focus:border-black" />
              <div className="flex gap-3">
                <button onClick={createRoutine} style={{ backgroundColor: '#CCFF00', color: '#000000' }} className="flex-1 text-black font-black py-4 rounded-xl uppercase text-sm active:scale-95 shadow-xs border border-black/10">確認建立</button>
                <button onClick={() => setIsCreating(false)} className="px-6 bg-white text-black font-bold py-4 rounded-xl uppercase text-xs active:scale-90 border border-black/5 shadow-xs">取消</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {visibleCustomRoutines.length > 0 && (
          <div className="space-y-3">
            {visibleCustomRoutines.map(r => (
              <button key={r.id} onClick={() => setPreviewRoutine(r)} style={{ backgroundColor: lightTheme.card }} className="w-full rounded-[24px] p-5 border border-black/5 active:scale-[0.98] transition-all flex justify-between items-center text-left group shadow-xs">
                <div>
                  <h4 style={{ color: lightTheme.text }} className="text-[17px] font-black uppercase tracking-tight leading-tight py-0.5">{r.name}</h4>
                  <div className="flex items-center gap-2.5 mt-1.5">
                    <span className="text-[11px] font-black text-black uppercase tracking-wider">{r.exercises.length} 個動作</span>
                    <div className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="text-[11px] font-bold text-stone-500 uppercase">自訂</span>
                  </div>
                </div>
                <div style={{ backgroundColor: '#CCFF00' }} className="w-10 h-10 text-black rounded-xl flex items-center justify-center group-active:scale-90 transition-all shadow-xs border border-black/10">
                  <ChevronRight className="w-5 h-5 stroke-[3]" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pro Paywall Modal */}
      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle="自訂課表數量上限"
        featureDescription="免費版最多可建立 2 組自訂課表。升級耶巴蒂 Pro 即可建立無限組專屬課表。"
      />
    </div>
  );
};
