import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Timer, X, RotateCcw, Zap, Play, Pause, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHapticSelection, triggerHapticSuccess } from '../utils/feedback';

interface RestTimerProps {
  active: boolean;
  seconds: number;
  onClose: () => void;
}

const ITEM_HEIGHT = 40;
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
    <div className="relative flex-1 h-[120px] overflow-hidden select-none">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        style={{
          scrollSnapType: 'y mandatory',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)'
        }}
        className="h-full overflow-y-auto no-scrollbar touch-pan-y py-[40px]"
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
                  ? 'text-black font-black text-xl scale-105'
                  : 'text-black/30 font-bold text-base scale-90 hover:text-black/60'
              }`}
            >
              <span className="tabular-nums">{num.toString().padStart(2, '0')}</span>
              <span className={`text-[10px] font-bold ml-1 ${isSelected ? 'text-black/70' : 'text-black/20'}`}>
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
  const [showPicker, setShowPicker] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [selectedMinutes, setSelectedMinutes] = useState(() => Math.floor(initialSeconds / 60));
  const [selectedSeconds, setSelectedSeconds] = useState(() => initialSeconds % 60);

  const targetTimeRef = useRef<number | null>(null);
  const notificationSentRef = useRef<boolean>(false);

  const scheduleNativeNotification = useCallback((seconds: number) => {
    if (window.webkit?.messageHandlers?.notificationHandler) {
      window.webkit.messageHandlers.notificationHandler.postMessage({
        action: 'schedule',
        seconds,
        delay: seconds,
        title: 'IronLog Pro',
        body: '組間休息結束！準備開始下一組！'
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
      setShowPicker(false);
      setIsExpanded(false);
      targetTimeRef.current = Date.now() + initialSeconds * 1000;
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
        navigator.vibrate([400, 120, 400]);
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

    if (isPaused) return;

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

  const handleQuickSelect = (s: number) => {
    setSelectedMinutes(Math.floor(s / 60));
    setSelectedSeconds(s % 60);
    setConfigSeconds(s);
    setTimeLeft(s);
    setIsPaused(false);
    targetTimeRef.current = Date.now() + s * 1000;
    notificationSentRef.current = false;
    cancelNativeNotification();
    scheduleNativeNotification(s);
    triggerHapticSuccess();
  };

  const handleApplyWheel = () => {
    if (currentWheelTotalSeconds <= 0) return;
    handleQuickSelect(currentWheelTotalSeconds);
    setShowPicker(false);
  };

  const handleTogglePause = () => {
    if (isPaused) {
      targetTimeRef.current = Date.now() + timeLeft * 1000;
      scheduleNativeNotification(timeLeft);
      setIsPaused(false);
    } else {
      cancelNativeNotification();
      setIsPaused(true);
    }
    triggerHapticSelection();
  };

  const handleRestart = () => {
    setTimeLeft(configSeconds);
    targetTimeRef.current = Date.now() + configSeconds * 1000;
    notificationSentRef.current = false;
    setIsPaused(false);
    cancelNativeNotification();
    scheduleNativeNotification(configSeconds);
    triggerHapticSelection();
  };

  const handleReady = () => {
    cancelNativeNotification();
    onClose();
    triggerHapticSuccess();
  };

  return (
    <AnimatePresence>
      {active && (
        <div
          className="fixed left-0 right-0 z-[180] pointer-events-none flex justify-center px-3"
          style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="pointer-events-auto w-full max-w-md bg-white/95 backdrop-blur-xl rounded-[28px] border border-black/10 shadow-[0_14px_40px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            {/* 頂部倒數進度細條 */}
            <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  timeLeft === 0 ? 'bg-emerald-500' : 'bg-[#CCFF00]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="p-4 space-y-3">
              {/* 主列：計時狀態、大數字倒數、展開設定、關閉 */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1"
                  aria-label="展開或收合休息時間選項"
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      timeLeft === 0
                        ? 'bg-[#CCFF00] border-black/15 text-black'
                        : 'bg-slate-900 border-black text-[#CCFF00]'
                    }`}
                  >
                    <Timer className={`w-5 h-5 ${!isPaused && timeLeft > 0 ? 'animate-pulse' : ''}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-slate-900 tabular-nums tracking-tight leading-none">
                        {formatTime(timeLeft)}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          timeLeft === 0
                            ? 'bg-[#CCFF00] text-black'
                            : isPaused
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {timeLeft === 0 ? '休息完成' : isPaused ? '已暫停' : '組間休息'}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
                      點擊調整秒數 · 不遮擋上方組數
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsExpanded((prev) => !prev);
                      if (!isExpanded) setShowPicker(false);
                    }}
                    className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
                    aria-label="調整休息秒數"
                  >
                    {isExpanded ? <ChevronDown className="w-5 h-5" /> : <SlidersHorizontal className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cancelNativeNotification();
                      onClose();
                    }}
                    className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95 transition-all"
                    aria-label="關閉休息計時器"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              {/* 展開區：快速秒數與自訂滾輪 */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden space-y-2.5 pt-1"
                  >
                    <div className="grid grid-cols-5 gap-1.5">
                      {PRESET_OPTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            handleQuickSelect(s);
                            setShowPicker(false);
                          }}
                          className={`min-h-[40px] rounded-xl text-xs font-bold border transition-all ${
                            configSeconds === s && !showPicker
                              ? 'bg-black text-white border-black'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {s}秒
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowPicker((prev) => !prev)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold border transition-all ${
                          showPicker
                            ? 'bg-[#CCFF00] text-black border-black/20'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        自訂
                      </button>
                    </div>

                    {showPicker && (
                      <div className="space-y-2">
                        <div className="relative w-full h-[120px] flex items-center justify-center bg-slate-50 rounded-2xl border border-black/5 overflow-hidden px-3">
                          <div className="absolute left-2 right-2 top-[40px] h-[40px] bg-black/5 rounded-xl pointer-events-none" />
                          <WheelColumn
                            items={Array.from({ length: 15 }, (_, i) => i)}
                            selectedValue={Math.min(14, selectedMinutes)}
                            onValueChange={setSelectedMinutes}
                            label="分"
                          />
                          <div className="z-10 text-xl font-black text-black px-1 select-none">:</div>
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
                          disabled={currentWheelTotalSeconds <= 0}
                          className="w-full min-h-[44px] rounded-xl bg-black text-[#CCFF00] font-bold text-xs disabled:opacity-40"
                        >
                          套用自訂時間（{formatTime(currentWheelTotalSeconds)}）
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 底部清晰操作按鈕列：主次分明，皆含文字標籤 */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all shrink-0"
                  aria-label={isPaused ? '繼續休息倒數' : '暫停休息倒數'}
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
                  <span>{isPaused ? '繼續' : '暫停'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[44px] px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all shrink-0"
                  aria-label="重新開始休息倒數"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重設</span>
                </button>

                <button
                  type="button"
                  onClick={handleReady}
                  className="flex-1 min-h-[44px] px-3 rounded-2xl bg-[#CCFF00] hover:bg-[#b8e600] text-black font-black text-xs flex items-center justify-center gap-1.5 border border-black/10 shadow-xs active:scale-95 transition-all"
                >
                  <Zap className="w-4 h-4 fill-current shrink-0" />
                  <span>我準備好了</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
