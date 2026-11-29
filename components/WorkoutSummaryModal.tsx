import React, { useState, useMemo, useContext, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy, Clock, Flame, Copy, Check, X, Sparkles, ListCollapse, Edit3, CheckCircle2, ArrowLeft
} from 'lucide-react';
import { WorkoutSession } from '../types';
import { AppContext } from '../App';

interface WorkoutSummaryModalProps {
  session: WorkoutSession | null;
  mode?: 'confirm' | 'summary';
  onConfirmSave?: (editedTitle: string) => void;
  onContinueWorkout?: () => void;
  onClose: () => void;
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  session,
  mode = 'confirm',
  onConfirmSave,
  onContinueWorkout,
  onClose
}) => {
  const context = useContext(AppContext);
  const [copied, setCopied] = useState(false);
  const [showTextPreview, setShowTextPreview] = useState(false);
  const [editedTitle, setEditedTitle] = useState(session?.title || '');

  useEffect(() => {
    if (session) {
      setEditedTitle(session.title || '今日訓練');
    }
  }, [session]);

  if (!session) return null;

  const stats = useMemo(() => {
    let totalVolume = 0;
    let totalCompletedSets = 0;
    let totalUncompletedSets = 0;

    const completedExercises = session.exercises
      .map((ex) => ({
        ...ex,
        completedSets: ex.sets.filter((s) => s.completed)
      }))
      .filter((ex) => ex.completedSets.length > 0);

    session.exercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        if (set.completed) {
          totalVolume += set.weight * set.reps;
          totalCompletedSets += 1;
        } else {
          totalUncompletedSets += 1;
        }
      });
    });

    const now = session.endTime || Date.now();
    const accumulated = session.timerAccumulatedMs || 0;
    const runningExtra =
      session.timerStatus === 'running' && session.timerStartedAt
        ? Math.max(0, now - session.timerStartedAt)
        : 0;
    let durationMs = accumulated + runningExtra;

    if (durationMs <= 0 && session.startTime) {
      durationMs = Math.max(0, now - session.startTime);
    }

    const totalMinutes = durationMs >= 60000 ? Math.round(durationMs / 60000) : Math.max(1, Math.ceil(durationMs / 60000));

    return {
      totalVolume,
      totalSets: totalCompletedSets,
      uncompletedSets: totalUncompletedSets,
      completedExercises,
      completedExCount: completedExercises.length,
      totalMinutes
    };
  }, [session]);

  const displayTitle = editedTitle.trim() || session.title || '今日訓練';

  const journalText = useMemo(() => {
    const dateStr = new Date(session.endTime || Date.now()).toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });

    let text = `🏋️‍♂️ 【IronLog Pro 訓練紀錄】 ${displayTitle}\n`;
    text += `📅 日期：${dateStr}\n`;
    text += `⏱️ 訓練時間：${stats.totalMinutes} 分鐘\n`;
    text += `💪 總訓練量：${stats.totalVolume.toLocaleString()} kg | 完成組數：${stats.totalSets} 組\n\n`;
    text += `📋 動作明細：\n`;

    stats.completedExercises.forEach((ex, idx) => {
      text += `${idx + 1}. ${ex.name} (${ex.completedSets.length} 組)\n`;
      ex.completedSets.forEach((set, sIdx) => {
        text += `   [第 ${sIdx + 1} 組] ${set.weight} kg × ${set.reps} 次\n`;
      });
    });

    return text;
  }, [session, stats, displayTitle]);

  const fallbackCopy = (text: string, cb: () => void) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.top = '0';
      textArea.style.left = '0';
      textArea.style.position = 'fixed';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      if (successful) cb();
    } catch (err) {
      console.error('Fallback copy failed', err);
    }
  };

  const handleCopy = () => {
    const success = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(journalText).then(success).catch(() => fallbackCopy(journalText, success));
    } else {
      fallbackCopy(journalText, success);
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 24 }}
        transition={{ type: 'spring', damping: 26, stiffness: 340 }}
        className="w-full max-w-md bg-white rounded-t-[36px] sm:rounded-[36px] border border-black/10 overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-black/5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#CCFF00] text-black rounded-2xl flex items-center justify-center border border-black/10 shadow-xs">
              <Trophy className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight text-black">
                {mode === 'confirm' ? '確認結束並儲存訓練' : '訓練已完成！'}
              </h3>
              <p className="text-[11px] font-semibold text-slate-500">
                {mode === 'confirm' ? '只會儲存已勾選完成的組數' : '本次訓練已寫入歷史紀錄'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={mode === 'confirm' && onContinueWorkout ? onContinueWorkout : onClose}
            className="w-11 h-11 hover:bg-slate-100 active:scale-90 rounded-full transition-all text-slate-500 flex items-center justify-center"
            aria-label="關閉訓練摘要"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-5 overflow-y-auto no-scrollbar flex-1">
          {/* 訓練名稱編輯（確認模式） */}
          {mode === 'confirm' && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5" /> 訓練標題
              </label>
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                placeholder="例如：胸推與手臂訓練"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:border-black"
              />
            </div>
          )}

          {/* 核心數據摘要卡 */}
          <div className="bg-[#111111] text-white rounded-[28px] p-5 relative overflow-hidden shadow-lg border border-white/5">
            <div className="absolute -right-10 -top-10 w-28 h-28 bg-[#CCFF00]/10 rounded-full blur-2xl" />
            <div className="flex justify-between items-start mb-4 relative">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-bold tracking-wider bg-[#CCFF00] text-black px-2.5 py-0.5 rounded-full block w-fit mb-2">
                  本次訓練摘要
                </span>
                <h4 className="text-xl font-black tracking-tight leading-snug break-words">
                  {displayTitle}
                </h4>
              </div>
              <Sparkles className="w-5 h-5 text-[#CCFF00] shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4 relative">
              <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10 text-center">
                <div className="flex items-center justify-center gap-1.5 text-slate-400 mb-1">
                  <Flame className="w-3.5 h-3.5 text-orange-400 fill-current" />
                  <span className="text-[11px] font-bold">總訓練量</span>
                </div>
                <span className="text-2xl font-black text-[#CCFF00] tabular-nums">
                  {stats.totalVolume.toLocaleString()} <span className="text-xs text-white font-bold">kg</span>
                </span>
              </div>

              <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10 text-center">
                <div className="flex items-center justify-center gap-1.5 text-slate-400 mb-1">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  <span className="text-[11px] font-bold">訓練時長</span>
                </div>
                <span className="text-2xl font-black text-white tabular-nums">
                  {stats.totalMinutes} <span className="text-xs text-slate-400 font-bold">分鐘</span>
                </span>
              </div>
            </div>

            <div className="bg-white/[0.04] rounded-2xl p-3.5 border border-white/10 flex justify-around items-center text-center">
              <div>
                <p className="text-[10px] text-slate-400 font-bold mb-0.5">完成動作</p>
                <p className="text-base font-black text-white">{stats.completedExCount} 個</p>
              </div>
              <div className="w-[1px] h-7 bg-white/10" />
              <div>
                <p className="text-[10px] text-slate-400 font-bold mb-0.5">已完成組數</p>
                <p className="text-base font-black text-[#CCFF00]">{stats.totalSets} 組</p>
              </div>
            </div>
          </div>

          {stats.uncompletedSets > 0 && mode === 'confirm' && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-800 font-medium leading-relaxed">
              尚有 <strong>{stats.uncompletedSets} 組</strong>未勾選完成，儲存時將自動略過未完成組數，不計入歷史與肌群統計。
            </div>
          )}

          {/* 動作完成清單 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-600 px-1">完成動作明細</h4>
            <div className="space-y-2">
              {stats.completedExercises.map((ex) => {
                const maxWeight = Math.max(...ex.completedSets.map((s) => s.weight));
                return (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 border border-black/5"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-sm font-bold text-slate-900 truncate">{ex.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {ex.completedSets.length} 組完成 · 最高 {maxWeight} kg
                      </div>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-[#3F6212] shrink-0" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* 分享日誌預覽（可展開） */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowTextPreview(!showTextPreview)}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 bg-slate-50 border border-black/5 hover:bg-slate-100 transition-all rounded-2xl"
            >
              <div className="flex items-center gap-2">
                <ListCollapse className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-bold text-slate-800">預覽文字訓練日誌</span>
              </div>
              <span className="text-xs font-bold text-[#3F6212]">
                {showTextPreview ? '收合' : '展開'}
              </span>
            </button>

            <AnimatePresence>
              {showTextPreview && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-slate-50 border border-black/5 rounded-2xl p-4 font-mono text-[11px] text-slate-600 whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto">
                    {journalText}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 pt-4 border-t border-black/5 bg-slate-50/60 flex flex-col gap-2.5 shrink-0 safe-bottom-sheet">
          {mode === 'confirm' && onConfirmSave ? (
            <>
              <button
                type="button"
                onClick={() => onConfirmSave(displayTitle)}
                className="w-full min-h-[52px] rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-sm flex items-center justify-center gap-2 shadow-sm border border-black/10 transition-all"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                <span>確認儲存本次訓練</span>
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={onContinueWorkout || onClose}
                  className="flex-1 min-h-[46px] bg-white border border-black/10 text-slate-800 hover:bg-slate-100 active:scale-[0.98] rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>繼續訓練</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 min-h-[46px] bg-slate-900 text-white hover:bg-black active:scale-[0.98] rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  {copied ? <Check className="w-4 h-4 text-[#CCFF00]" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? '已複製日誌' : '複製日誌'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className={`w-full font-black min-h-[48px] rounded-2xl text-sm transition-all flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] ${
                  copied ? 'bg-emerald-600 text-white' : 'bg-[#CCFF00] text-black hover:bg-[#b8e600]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-5 h-5 stroke-[3]" /> 已複製到剪貼簿
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" /> 複製今日訓練日誌
                  </>
                )}
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    context?.navigateTab?.('achievements');
                  }}
                  className="flex-1 font-bold min-h-[46px] bg-black text-[#CCFF00] hover:bg-black/90 active:scale-[0.98] rounded-2xl text-xs transition-all flex items-center justify-center gap-1.5"
                >
                  <Trophy className="w-4 h-4 fill-[#CCFF00]" /> 查看成就
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 font-bold min-h-[46px] bg-slate-200 text-slate-800 hover:bg-slate-300 active:scale-[0.98] rounded-2xl text-xs transition-all flex items-center justify-center"
                >
                  前往歷史紀錄
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
