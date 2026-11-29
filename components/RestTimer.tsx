import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Timer, X, RotateCcw, Play, Pause, SlidersHorizontal, ChevronDown, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHapticSelection, triggerHapticSuccess } from '../utils/feedback';

interface RestTimerProps {
  active: boolean;
  seconds: number;
  onClose: () => void;
}

const ITEM_HEIGHT = 44; // 滾輪每個選項的高度（px）
const PRESET_OPTIONS = [60, 90, 120, 180];

interface WheelColumnProps {
  items: number[];
  selectedValue: number;
  onValueChange: (val: number) => void;
  label: string;
}

const WheelColumn: React.FC<WheelColumnProps> = ({ items, selectedValue, onValueChange, label }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const targetScrollTop = selectedValue * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetScrollTop) > 2) {
      isProgrammaticScrollRef.current = true;
      el.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
      if (scrollTimeoutRef.current) window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 350);
    }
  }, [selectedValue]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = selectedValue * ITEM_HEIGHT;
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isProgrammaticScrollRef.current) return;
    const scrollTop = e.currentTarget.scrollTop;
    const index = Math.round(scrollTop / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    if (clamped !== selectedValue) {
      triggerHapticSelection();
      onValueChange(clamped);
    }
  };

  const handleItemClick = (index: number) => {
    if (containerRef.current) {
      isProgrammaticScrollRef.current = true;
      containerRef.current.scrollTo({ top: index * ITEM_HEIGHT, behavior: 'smooth' });
      triggerHapticSelection();
      onValueChange(index);
      if (scrollTimeoutRef.current) window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 350);
    }
  };

  return (
    <div className="relative flex-1 h-[132px] overflow-hidden select-none">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        style={{
          scrollSnapType: 'y mandatory',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)'
        }}
        className="h-full overflow-y-auto no-scrollbar touch-pan-y py-[44px]"
      >
        {items.map((num) => {
          const isSelected = num === selectedValue;
          return (
            <div
              key={num}
              onClick={() => handleItemClick(num)}
              style={{
                height: `${ITEM_HEIGHT}px`,
                scrollSnapAlign: 'center',
                scrollSnapStop: 'always'
              }}
              className={`flex items-center justify-center cursor-pointer transition-all duration-150 ${
                isSelected
                  ? 'text-black font-black text-2xl scale-110'
                  : 'text-black/30 font-bold text-lg scale-90 hover:text-black/60'
              }`}
            >
              <span className="tabular-nums">{num.toString().padStart(2, '0')}</span>
              <span className={`text-[10px] font-black ml-1 transition-opacity ${isSelected ? 'text-black/70' : 'text-black/20'}`}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const RestTimer: React.FC<RestTimerProps> = ({ active, seconds: initialSeconds, onClose }) => {
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [configSeconds, setConfigSeconds] = useState(initialSeconds);
  const [isPaused, setIsPaused] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [selectedMinutes, setSelectedMinutes] = useState(() => Math.floor(initialSeconds / 60));
  const [selectedSeconds, setSelectedSeconds] = useState(() => initialSeconds % 60);

  const targetTimeRef = useRef<number | null>(null);
  const notificationSentRef = useRef<boolean>(false);

  const scheduleNativeNotification = useCallback((seconds: number) => {
    if (window.webkit?.messageHandlers?.notificationHandler) {
      window.webkit.messageHandlers.notificationHandler.postMessage({
        action: 'schedule',
        seconds: seconds,
        delay: seconds,
        title: '耶巴蒂',
        body: '組間休息結束！該開始下一組了！'
      });
    }
  }, []);

  const cancelNativeNotification = useCallback(() => {
    if (window.webkit?.messageHandlers?.notificationHandler) {
      window.webkit.messageHandlers.notificationHandler.postMessage({
        action: 'cancel'
      });
    }
  }, []);

  useEffect(() => {
    if (active) {
      setTimeLeft(initialSeconds);
      setConfigSeconds(initialSeconds);
      setSelectedMinutes(Math.floor(initialSeconds / 60));
      setSelectedSeconds(initialSeconds % 60);
      setIsPaused(false);
      setIsExpanded(false);
      targetTimeRef.current = Date.now() + (initialSeconds * 1000);
      notificationSentRef.current = false;
      cancelNativeNotification();
      scheduleNativeNotification(initialSeconds);
    }
  }, [active, initialSeconds, cancelNativeNotification, scheduleNativeNotification]);

  const handleTimerEnd = useCallback(() => {
    if (notificationSentRef.current) return;
    notificationSentRef.current = true;
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate([500, 150, 500, 150, 300]);
      }
    } catch (e) {
      console.debug('Vibrate error', e);
    }
  }, []);

  useEffect(() => {
    if (!active) {
      targetTimeRef.current = null;
      notificationSentRef.current = false;
      cancelNativeNotification();
      return;
    }

    if (isPaused) {
      return;
    }

    const updateTimer = () => {
      if (!targetTimeRef.current || isPaused) return;
      const now = Date.now();
      const diff = Math.max(0, Math.ceil((targetTimeRef.current - now) / 1000));
      setTimeLeft(diff);
      if (diff <= 0) {
        handleTimerEnd();
      }
    };

    const interval = setInterval(updateTimer, 500);
    updateTimer();
    return () => clearInterval(interval);
  }, [active, isPaused, handleTimerEnd, cancelNativeNotification]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const rs = s % 60;
    return `${m.toString().padStart(2, '0')}:${rs.toString().padStart(2, '0')}`;
  };

  const currentWheelTotalSeconds = selectedMinutes * 60 + selectedSeconds;
  const progressPct = configSeconds > 0 ? Math.max(0, Math.min(100, (timeLeft / configSeconds) * 100)) : 0;

  const adjustTimeByDelta = (delta: number) => {
    const next = Math.max(5, timeLeft + delta);
    const nextConfig = Math.max(configSeconds, next);
    setTimeLeft(next);
    setConfigSeconds(nextConfig);
    setSelectedMinutes(Math.floor(next / 60));
    setSelectedSeconds(next % 60);
    if (!isPaused) {
      targetTimeRef.current = Date.now() + next * 1000;
      notificationSentRef.current = false;
      cancelNativeNotification();
      scheduleNativeNotification(next);
    }
    triggerHapticSelection();
  };

  const handleQuickSelect = (s: number) => {
    setSelectedMinutes(Math.floor(s / 60));
    setSelectedSeconds(s % 60);
    setConfigSeconds(s);
    setTimeLeft(s);
    setIsPaused(false);
    targetTimeRef.current = Date.now() + (s * 1000);
    notificationSentRef.current = false;
    cancelNativeNotification();
    scheduleNativeNotification(s);
    triggerHapticSuccess();
  };

  const handleApplyWheel = () => {
    if (currentWheelTotalSeconds <= 0) return;
    handleQuickSelect(currentWheelTotalSeconds);
    setIsExpanded(false);
  };

  const handleTogglePause = () => {
    if (isPaused) {
      targetTimeRef.current = Date.now() + (timeLeft * 1000);
      scheduleNativeNotification(timeLeft);
      setIsPaused(false);
    } else {
      cancelNativeNotification();
      setIsPaused(true);
    }
    triggerHapticSuccess();
  };

  const handleRestart = () => {
    setTimeLeft(configSeconds);
    targetTimeRef.current = Date.now() + (configSeconds * 1000);
    notificationSentRef.current = false;
    setIsPaused(false);
    cancelNativeNotification();
    scheduleNativeNotification(configSeconds);
    triggerHapticSuccess();
  };

  const handleClose = () => {
    cancelNativeNotification();
    setIsExpanded(false);
    onClose();
    triggerHapticSuccess();
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="rest-timer-bar"
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)' }}
          className="fixed left-0 right-0 max-w-md mx-auto px-3 z-[80] pointer-events-none"
        >
          <div className="pointer-events-auto bg-white rounded-[24px] border border-black/15 shadow-[0_12px_36px_rgba(0,0,0,0.16)] overflow-hidden">
            {/* 頂部剩餘進度條 */}
            <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${timeLeft === 0 ? 'bg-[#82CC00]' : 'bg-[#CCFF00]'}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* 可展開的自訂時間面板（不遮擋主畫面上半部） */}
            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-b border-black/8 bg-slate-50/70"
                >
                  <div className="p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">調整組間休息時間</span>
                      <button
                        type="button"
                        onClick={() => setIsExpanded(false)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-black/10 text-xs font-black text-slate-700 active:scale-95"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>收合</span>
                      </button>
                    </div>

                    {/* 快速預設選項 */}
                    <div className="grid grid-cols-4 gap-2">
                      {PRESET_OPTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            handleQuickSelect(s);
                            setIsExpanded(false);
                          }}
                          className={`h-10 rounded-xl text-xs font-black transition-all border ${
                            configSeconds === s
                              ? 'bg-black text-[#CCFF00] border-black'
                              : 'bg-white text-slate-700 border-black/10 hover:border-black/30'
                          }`}
                        >
                          {s} 秒
                        </button>
                      ))}
                    </div>

                    {/* iOS 滾輪微調 */}
                    <div className="relative w-full h-[132px] flex items-center justify-center bg-white rounded-2xl border border-black/10 overflow-hidden px-3">
                      <div className="absolute left-2 right-2 top-[44px] h-[44px] bg-black/5 rounded-xl border border-black/5 pointer-events-none" />
                      <WheelColumn
                        items={Array.from({ length: 60 }, (_, i) => i)}
                        selectedValue={selectedMinutes}
                        onValueChange={setSelectedMinutes}
                        label="分"
                      />
                      <div className="z-10 text-xl font-black text-black px-1 pb-1 select-none pointer-events-none">:</div>
                      <WheelColumn
                        items={Array.from({ length: 60 }, (_, i) => i)}
                        selectedValue={selectedSeconds}
                        onValueChange={setSelectedSeconds}
                        label="秒"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyWheel}
                      className="w-full h-11 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>套用並開始倒數（{formatTime(currentWheelTotalSeconds)}）</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 常駐不擋畫面的底部計時條 */}
            <div className="px-3 py-2.5 flex items-center justify-between gap-2">
              {/* 左側：倒數時間 + ±15秒微調 */}
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsExpanded((v) => !v);
                    triggerHapticSelection();
                  }}
                  className="flex items-center gap-2 px-1.5 py-1 rounded-xl hover:bg-slate-100 active:scale-95 transition-all min-h-[44px]"
                  title="點擊調整休息秒數"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${timeLeft === 0 ? 'bg-[#CCFF00] text-black' : 'bg-slate-100 text-slate-900'}`}>
                    <Timer className={`w-4 h-4 ${!isPaused && timeLeft > 0 ? 'animate-pulse' : ''}`} />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] font-bold text-slate-500 leading-none flex items-center gap-1">
                      <span>{timeLeft === 0 ? '休息結束' : isPaused ? '已暫停' : '組間休息'}</span>
                      <SlidersHorizontal className="w-2.5 h-2.5 text-slate-400" />
                    </div>
                    <div className="text-xl font-black text-slate-900 tabular-nums leading-tight mt-0.5">
                      {formatTime(timeLeft)}
                    </div>
                  </div>
                </button>
              </div>

              {/* 右側：明確標示文字的控制鈕（暫停/繼續為主、重設為次、關閉清楚可點） */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* 主要控制：暫停 / 繼續 */}
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="h-11 px-3 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-xs"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>繼續</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>暫停</span>
                    </>
                  )}
                </button>

                {/* 次要控制：重設 */}
                <button
                  type="button"
                  onClick={handleRestart}
                  className="h-11 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/10 text-slate-800 text-xs font-black flex items-center justify-center gap-1 active:scale-95 transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重設</span>
                </button>

                {/* 關閉／跳過休息（清楚對比、44px 熱區） */}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="結束休息"
                  title="結束休息"
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 border border-black/10 text-slate-900 flex items-center justify-center active:scale-95 transition-all"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* 快捷微調列（±15 秒 & 自訂秒數） */}
            <div className="flex items-center justify-between gap-1.5 px-3 pb-2.5 pt-0">
              <button
                type="button"
                onClick={() => adjustTimeByDelta(-15)}
                className="flex-1 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-700 flex items-center justify-center gap-0.5 active:scale-95 transition-all"
              >
                <Minus className="w-3.5 h-3.5" /> 15秒
              </button>
              <button
                type="button"
                onClick={() => adjustTimeByDelta(15)}
                className="flex-1 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-700 flex items-center justify-center gap-0.5 active:scale-95 transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> 15秒
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                className={`flex-1 h-9 rounded-xl text-xs font-black flex items-center justify-center gap-1 active:scale-95 transition-all ${
                  isExpanded ? 'bg-black text-[#CCFF00]' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> {isExpanded ? '收合設定' : '調整秒數'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
