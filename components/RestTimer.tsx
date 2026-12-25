import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Play, Pause } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { triggerHapticSuccess } from '../utils/feedback';

interface RestTimerProps {
  active: boolean;
  seconds: number;
  onClose: () => void;
}

const PRESET_OPTIONS = [60, 90, 120, 180];

export const RestTimer: React.FC<RestTimerProps> = ({ active, seconds: initialSeconds, onClose }) => {
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [configSeconds, setConfigSeconds] = useState(initialSeconds);
  const [isPaused, setIsPaused] = useState(false);
  const [finished, setFinished] = useState(false);

  const targetTimeRef = useRef<number | null>(null);
  const notificationSentRef = useRef(false);
  const finishedRef = useRef(false);

  const scheduleNativeNotification = useCallback((seconds: number) => {
    if (localStorage.getItem('ironlog_notifications_enabled') === '0') return;
    if (window.webkit?.messageHandlers?.notificationHandler) {
      window.webkit.messageHandlers.notificationHandler.postMessage({
        action: 'schedule',
        seconds,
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

  const notifyTimerFinished = useCallback(() => {
    if (notificationSentRef.current) return;
    notificationSentRef.current = true;
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate([400, 120, 400, 120, 400]);
      }
    } catch {
      // 部分瀏覽器不允許震動
    }
    const notificationsEnabled = localStorage.getItem('ironlog_notifications_enabled') !== '0';
    if (notificationsEnabled && !window.webkit?.messageHandlers?.notificationHandler && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('耶巴蒂', { body: '組間休息結束！該開始下一組了！' });
      } catch {
        // 通知被系統拒絕時，頁面本身仍會停在結束狀態
      }
    }
  }, []);

  useEffect(() => {
    if (!active) {
      if (!finishedRef.current) cancelNativeNotification();
      targetTimeRef.current = null;
      notificationSentRef.current = false;
      finishedRef.current = false;
      return;
    }
    setTimeLeft(initialSeconds);
    setConfigSeconds(initialSeconds);
    setIsPaused(false);
    setFinished(false);
    finishedRef.current = false;
    targetTimeRef.current = Date.now() + initialSeconds * 1000;
    notificationSentRef.current = false;
    cancelNativeNotification();
    scheduleNativeNotification(initialSeconds);
  }, [active, initialSeconds, cancelNativeNotification, scheduleNativeNotification]);

  useEffect(() => {
    if (!active || isPaused || finished) return;

    const updateTimer = () => {
      if (!targetTimeRef.current) return;
      const diff = Math.max(0, Math.ceil((targetTimeRef.current - Date.now()) / 1000));
      setTimeLeft(diff);
      if (diff <= 0) {
        finishedRef.current = true;
        setFinished(true);
        notifyTimerFinished();
      }
    };

    const interval = window.setInterval(updateTimer, 200);
    updateTimer();
    return () => window.clearInterval(interval);
  }, [active, isPaused, finished, notifyTimerFinished]);

  const formatTime = (total: number) => {
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const startCountdown = (seconds: number) => {
    const next = Math.max(1, seconds);
    setConfigSeconds(next);
    setTimeLeft(next);
    setFinished(false);
    finishedRef.current = false;
    setIsPaused(false);
    targetTimeRef.current = Date.now() + next * 1000;
    notificationSentRef.current = false;
    cancelNativeNotification();
    scheduleNativeNotification(next);
  };

  const handleTogglePause = () => {
    if (finished) return;
    if (isPaused) {
      targetTimeRef.current = Date.now() + timeLeft * 1000;
      scheduleNativeNotification(timeLeft);
      setIsPaused(false);
    } else {
      cancelNativeNotification();
      setIsPaused(true);
    }
    triggerHapticSuccess();
  };

  const handleDismiss = () => {
    if (!finished) cancelNativeNotification();
    onClose();
    triggerHapticSuccess();
  };

  const radius = 118;
  const circumference = 2 * Math.PI * radius;
  const progress = configSeconds > 0 ? Math.max(0, Math.min(1, timeLeft / configSeconds)) : 0;
  const dashOffset = circumference * (1 - progress);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="rest-timer-page"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[200] bg-white flex flex-col"
          style={{
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)'
          }}
        >
          <div className="px-4 pt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={handleDismiss}
              className="h-10 px-2 text-[17px] text-slate-800"
            >
              關閉
            </button>
            <div className="text-[17px] font-semibold text-black">計時器</div>
            <div className="w-12" />
          </div>

          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <div className="text-[15px] text-slate-500 mb-5">
              {finished ? '休息結束' : isPaused ? '已暫停' : '組間休息'}
            </div>
            <div className="relative w-[260px] h-[260px]">
              <svg viewBox="0 0 280 280" className="w-full h-full -rotate-90">
                <circle cx="140" cy="140" r={radius} fill="none" stroke="#E5E5EA" strokeWidth="8" />
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="none"
                  stroke="#1D1D1F"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-[64px] leading-none font-light text-black tabular-nums tracking-tight">
                  {formatTime(timeLeft)}
                </div>
                <div className="text-[13px] text-slate-400 mt-3">
                  {finished ? '時間到' : '剩餘時間'}
                </div>
              </div>
            </div>

            {!finished && (
              <div className="flex items-center justify-center gap-2 mt-8">
                {PRESET_OPTIONS.map(seconds => (
                  <button
                    key={seconds}
                    type="button"
                    onClick={() => startCountdown(seconds)}
                    className={`h-9 px-3 rounded-full text-[13px] ${
                      configSeconds === seconds
                        ? 'bg-black text-white'
                        : 'bg-[#F2F2F7] text-slate-700'
                    }`}
                  >
                    {seconds}秒
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="px-6 pb-10">
            {finished ? (
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full h-12 rounded-[12px] bg-black text-white text-[17px] active:opacity-80"
              >
                完成
              </button>
            ) : (
              <div className="flex items-center justify-center gap-16">
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-[72px] h-[72px] rounded-full bg-[#F2F2F7] text-slate-800 flex items-center justify-center">
                    <X className="w-6 h-6" />
                  </span>
                  <span className="text-[13px] text-slate-600">取消</span>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-[72px] h-[72px] rounded-full bg-black text-white flex items-center justify-center">
                    {isPaused ? <Play className="w-6 h-6 fill-current" /> : <Pause className="w-6 h-6 fill-current" />}
                  </span>
                  <span className="text-[13px] text-slate-600">{isPaused ? '繼續' : '暫停'}</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
