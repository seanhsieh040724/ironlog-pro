import React, { useContext, useMemo, useState, useEffect, useRef } from 'react';
import { AppContext } from '../App';
import { BodyMetric, UserGoal } from '../types';
import { getBMIAnalysis, calculateSuggestedCalories, calculateMacros, calculateWaterIntake } from '../utils/fitnessMath';
import {
  User, Trash2, Camera, Sparkles, Loader2, Settings, ChevronRight, ChevronDown, X,
  Image as ImageIcon
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { generateDietarySuggestions } from '../services/aiService';
import Markdown from 'react-markdown';
import { eachDayOfInterval, endOfWeek, isSameDay, startOfWeek } from 'date-fns';
import { AppleIcon, GoogleIcon, LineIcon } from './SocialIcons';
import { SOCIAL_LABEL, SocialProvider, launchSocialSignIn } from '../utils/socialSignIn';

const SOCIAL_ACTIVE_KEY = 'ironlog_social_active';
const SOCIAL_VAULT_KEY = 'ironlog_social_vault';

const readSocialVault = (): Partial<Record<SocialProvider, { savedAt: string; records: Record<string, string> }>> => {
  try {
    const raw = localStorage.getItem(SOCIAL_VAULT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

type ProgressPhotos = {
  before?: string;
  now?: string;
  beforeDate?: number;
  nowDate?: number;
};

const readPhotos = (): ProgressPhotos => {
  try {
    const saved = localStorage.getItem('ironlog_progress_photos');
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
};

const formatDay = (time?: number) => {
  if (!time) return '';
  const d = new Date(time);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
};

export const ProfileView: React.FC<{ onBack?: () => void }> = () => {
  const context = useContext(AppContext);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const beforePhotoRef = useRef<HTMLInputElement>(null);
  const nowPhotoRef = useRef<HTMLInputElement>(null);

  const [profileImage, setProfileImage] = useState<string | null>(localStorage.getItem('ironlog_user_avatar'));
  const [userName, setUserName] = useState<string>(localStorage.getItem('ironlog_user_name') || '');
  const [isEditingName, setIsEditingName] = useState(false);
  const [photos, setPhotos] = useState<ProgressPhotos>(readPhotos);
  const [editingBody, setEditingBody] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showGoal, setShowGoal] = useState(false);
  const [socialAccount, setSocialAccount] = useState<{ provider: SocialProvider; savedAt: string } | null>(() => {
    try {
      const raw = localStorage.getItem(SOCIAL_ACTIVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const bodyMetrics = context?.bodyMetrics || [];
  const globalGoal: UserGoal = context?.goal || { type: 'maintain', targetWeight: 0, startWeight: 0, activityLevel: 1.55 };
  const setGlobalGoal = context?.setGoal || (() => {});
  const setBodyMetrics = context?.setBodyMetrics || (() => {});
  const history = context?.history || [];

  const stats = useMemo(() => {
    let totalSets = 0;
    let totalVolume = 0;
    const activeDays = new Set<string>();
    history.forEach(session => {
      activeDays.add(new Date(session.startTime).toDateString());
      session.exercises?.forEach(ex => {
        ex.sets?.forEach(set => {
          if (set.completed) {
            totalSets += 1;
            totalVolume += (set.weight * set.reps);
          }
        });
      });
    });
    return { totalWorkouts: history.length, workoutDays: activeDays.size, totalSets, totalVolume };
  }, [history]);

  const latest: BodyMetric = useMemo(() => {
    const first = bodyMetrics[0];
    if (first) return first;
    return { id: '', date: Date.now(), weight: 0, height: 0, age: 0, gender: 'male' };
  }, [bodyMetrics]);

  const [tempMetrics, setTempMetrics] = useState<BodyMetric>(latest);
  const [tempGoal, setTempGoal] = useState<UserGoal>(globalGoal);
  const [isMetricsSaved, setIsMetricsSaved] = useState(false);
  const [isGoalSaved, setIsGoalSaved] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showAiPlan, setShowAiPlan] = useState(false);

  useEffect(() => {
    setTempMetrics(latest);
    setTempGoal(globalGoal);
  }, [latest, globalGoal]);

  const bmi = useMemo(() => {
    if (tempMetrics.height === 0 || tempMetrics.weight === 0) return 0;
    const h = tempMetrics.height / 100;
    return Number((tempMetrics.weight / (h * h)).toFixed(1));
  }, [tempMetrics.weight, tempMetrics.height]);

  const bmiAnalysis = useMemo(() => getBMIAnalysis(bmi), [bmi]);

  const suggestedCalories = useMemo(() => {
    if (tempMetrics.weight === 0 || tempMetrics.height === 0 || tempMetrics.age === 0) return 0;
    return calculateSuggestedCalories(tempMetrics.weight, tempMetrics.height, tempMetrics.age, tempMetrics.gender, tempGoal.type, tempGoal.activityLevel);
  }, [tempMetrics, tempGoal]);

  const macros = useMemo(() => {
    return calculateMacros(suggestedCalories, tempMetrics.weight, tempGoal.type, {
      protein: tempGoal.proteinRatio,
      carbs: tempGoal.carbRatio,
      fats: tempGoal.fatRatio
    });
  }, [suggestedCalories, tempMetrics.weight, tempGoal.type, tempGoal.proteinRatio, tempGoal.carbRatio, tempGoal.fatRatio]);

  const waterIntake = useMemo(() => calculateWaterIntake(tempMetrics.weight), [tempMetrics.weight]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(start, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end }).map(day => {
      const sessions = history.filter(session => isSameDay(new Date(session.startTime), day));
      const minutes = sessions.reduce((sum, session) => {
        const begin = session.timerStartedAt || session.startTime;
        const done = session.endTime || session.startTime;
        return sum + Math.max(0, Math.round((done - begin) / 60000));
      }, 0);
      return { label: ['日', '一', '二', '三', '四', '五', '六'][day.getDay()], minutes, trained: sessions.length > 0 };
    });
  }, [history]);

  const weekMinutes = weekDays.reduce((sum, day) => sum + day.minutes, 0);

  const handleSaveMetrics = () => {
    if (!(tempMetrics.weight > 0) || !(tempMetrics.height > 0) || !(tempMetrics.age > 0)) {
      context?.showToast('請填寫身高、體重和年齡', 'error');
      return false;
    }
    const newMetric = { ...tempMetrics, id: crypto.randomUUID(), date: Date.now() };
    const updatedMetrics = [newMetric, ...bodyMetrics.filter(m => m.id !== tempMetrics.id)];
    setBodyMetrics(updatedMetrics);
    localStorage.setItem('ironlog_v3_metrics', JSON.stringify(updatedMetrics));
    setIsMetricsSaved(true);
    setTimeout(() => setIsMetricsSaved(false), 2000);
    return true;
  };

  const handleSaveGoal = () => {
    setGlobalGoal(tempGoal);
    localStorage.setItem('ironlog_v3_goal', JSON.stringify(tempGoal));
    setIsGoalSaved(true);
    setTimeout(() => setIsGoalSaved(false), 2000);
  };

  const handleAiAnalysis = async () => {
    if (isAiLoading) return;
    setIsAiLoading(true);
    setShowAiPlan(true);
    const plan = await generateDietarySuggestions(tempMetrics, tempGoal);
    const updatedGoal = { ...tempGoal, dietaryPlan: plan };
    setTempGoal(updatedGoal);
    setGlobalGoal(updatedGoal);
    localStorage.setItem('ironlog_v3_goal', JSON.stringify(updatedGoal));
    setIsAiLoading(false);
  };

  const collectLocalRecords = () => {
    const records: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key === SOCIAL_ACTIVE_KEY || key === SOCIAL_VAULT_KEY) continue;
      if (!key.startsWith('ironlog_')) continue;
      const value = localStorage.getItem(key);
      if (value !== null) records[key] = value;
    }
    return records;
  };

  const signInWith = (provider: SocialProvider) => {
    const vault = readSocialVault();
    const historyRaw = localStorage.getItem('ironlog_v3_history');
    const historyEmpty = !historyRaw || historyRaw === '[]';
    const previous = vault[provider];
    const canRestore = historyEmpty && previous?.records?.ironlog_v3_history && previous.records.ironlog_v3_history !== '[]';
    if (canRestore && previous) {
      Object.entries(previous.records).forEach(([key, value]) => {
        localStorage.setItem(key, value);
      });
    }
    const savedAt = new Date().toISOString();
    vault[provider] = { savedAt, records: collectLocalRecords() };
    localStorage.setItem(SOCIAL_VAULT_KEY, JSON.stringify(vault));
    const active = { provider, savedAt };
    localStorage.setItem(SOCIAL_ACTIVE_KEY, JSON.stringify(active));
    setSocialAccount(active);
    launchSocialSignIn(provider);
    context?.showToast(
      canRestore
        ? `正在開啟 ${SOCIAL_LABEL[provider]}，並找回先前保存的紀錄`
        : `正在開啟 ${SOCIAL_LABEL[provider]}，紀錄已保存`,
      'info'
    );
    if (canRestore) {
      window.setTimeout(() => window.location.reload(), 400);
    }
  };

  const signOutSocial = () => {
    localStorage.removeItem(SOCIAL_ACTIVE_KEY);
    setSocialAccount(null);
    context?.showToast('已登出，這台裝置上的訓練紀錄仍會留著', 'info');
  };

  const savePhoto = (slot: 'before' | 'now', file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const next = {
        ...photos,
        [slot]: reader.result as string,
        [slot === 'before' ? 'beforeDate' : 'nowDate']: Date.now()
      };
      setPhotos(next);
      localStorage.setItem('ironlog_progress_photos', JSON.stringify(next));
    };
    reader.readAsDataURL(file);
  };

  if (!context) return null;

  return (
    <div className="space-y-3 pb-28">
      <div className="flex items-end justify-between px-1 pt-1">
        <h1 className="text-[28px] font-bold tracking-tight text-slate-900">個人資料</h1>
        <button
          type="button"
          onClick={() => context.navigateTab?.('settings')}
          className="w-9 h-9 rounded-full bg-[#E5E5EA] flex items-center justify-center text-slate-800"
          aria-label="設定"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      <div className="bg-white rounded-[16px] border border-black/5 px-4 py-4 flex items-center gap-3">
        <button type="button" onClick={() => fileInputRef.current?.click()} className="relative shrink-0" aria-label="更換頭像">
          <div className="w-16 h-16 rounded-full bg-[#E5E5EA] overflow-hidden flex items-center justify-center">
            {profileImage ? <img src={profileImage} alt="" className="w-full h-full object-cover" /> : <User className="w-8 h-8 text-slate-500" />}
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white border border-black/5 flex items-center justify-center">
            <Camera className="w-3.5 h-3.5 text-slate-700" />
          </span>
        </button>
        <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onloadend = () => {
            const b64 = reader.result as string;
            setProfileImage(b64);
            localStorage.setItem('ironlog_user_avatar', b64);
          };
          reader.readAsDataURL(file);
        }} />
        <div className="min-w-0 flex-1">
          {isEditingName ? (
            <input
              autoFocus
              value={userName}
              placeholder="輸入名稱"
              onChange={(e) => { setUserName(e.target.value); localStorage.setItem('ironlog_user_name', e.target.value); }}
              onBlur={() => setIsEditingName(false)}
              className="w-full bg-transparent text-[20px] font-semibold text-slate-900 outline-none"
            />
          ) : (
            <button type="button" onClick={() => setIsEditingName(true)} className="text-left">
              <div className="text-[20px] font-semibold text-slate-900 truncate">{userName || '輸入名稱'}</div>
            </button>
          )}
          <div className="text-[13px] text-slate-500 mt-0.5">
            {stats.totalWorkouts} 次訓練 · {stats.workoutDays} 天 · {Math.round(stats.totalVolume).toLocaleString()} kg
          </div>
        </div>
      </div>

      <section className="bg-white rounded-[16px] border border-black/5 overflow-hidden">
        <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
          <span className="text-[17px] font-semibold text-slate-900">登入</span>
          {socialAccount && (
            <button type="button" onClick={signOutSocial} className="text-[13px] text-slate-400">
              登出 {SOCIAL_LABEL[socialAccount.provider]}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 px-3 pb-3">
          {([
            { id: 'line' as const, label: 'LINE', icon: <LineIcon className="w-5 h-5" /> },
            { id: 'google' as const, label: 'Google', icon: <GoogleIcon className="w-5 h-5" /> },
            { id: 'apple' as const, label: 'Apple', icon: <AppleIcon className="w-5 h-5" /> }
          ]).map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => signInWith(item.id)}
              className={`h-16 rounded-[12px] flex flex-col items-center justify-center gap-1 ${socialAccount?.provider === item.id ? 'bg-[#F2F2F7] ring-1 ring-black/10' : 'bg-[#F2F2F7]'}`}
            >
              {item.icon}
              <span className="text-[12px] text-slate-700">{socialAccount?.provider === item.id ? '已登入' : item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={() => setEditingBody(true)}
        className="w-full bg-white rounded-[16px] border border-black/5 px-3 py-3.5"
      >
        <div className="flex items-center justify-between px-1 mb-2">
          <span className="text-[17px] font-semibold text-slate-900">身體資料</span>
          <ChevronRight className="w-5 h-5 text-slate-300" />
        </div>
        <div className="grid grid-cols-3 divide-x divide-black/5">
          <MetricCell label="體重" value={latest.weight > 0 ? `${latest.weight}` : '--'} unit="kg" />
          <MetricCell label="體脂率" value={latest.bodyFat && latest.bodyFat > 0 ? `${latest.bodyFat}` : '--'} unit="%" />
          <MetricCell label="骨骼肌量" value={latest.muscleMass && latest.muscleMass > 0 ? `${latest.muscleMass}` : '--'} unit="kg" />
        </div>
      </button>

      <section className="bg-white rounded-[16px] border border-black/5 overflow-hidden">
        <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-700" />
            <span className="text-[17px] font-semibold text-slate-900">進度照片</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 px-3 pb-3">
          {([
            { slot: 'before' as const, label: '之前', src: photos.before, date: photos.beforeDate, ref: beforePhotoRef },
            { slot: 'now' as const, label: '現在', src: photos.now, date: photos.nowDate, ref: nowPhotoRef }
          ]).map(item => (
            <button key={item.slot} type="button" onClick={() => item.ref.current?.click()} className="text-left">
              <div className="aspect-[3/4] rounded-[12px] bg-[#F2F2F7] overflow-hidden flex items-center justify-center">
                {item.src ? <img src={item.src} alt={item.label} className="w-full h-full object-cover" /> : <span className="text-[13px] text-slate-400">新增照片</span>}
              </div>
              <div className="mt-1.5 text-[13px] font-semibold text-slate-900">{item.label}</div>
              <div className="text-[12px] text-slate-400">{item.date ? formatDay(item.date) : '尚未上傳'}</div>
              <input ref={item.ref} type="file" accept="image/*" className="hidden" onChange={(e) => savePhoto(item.slot, e.target.files?.[0])} />
            </button>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-[16px] border border-black/5 px-4 py-3.5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[17px] font-semibold text-slate-900">本週訓練</span>
          <span className="text-[13px] text-slate-500 tabular-nums">{weekMinutes} 分鐘</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map(day => (
            <div key={day.label} className="text-center">
              <div className="text-[12px] text-slate-500">{day.label}</div>
              <div className={`mt-1 h-8 rounded-[8px] flex items-center justify-center text-[11px] tabular-nums ${day.trained ? 'bg-[#CCFF00] text-black' : 'bg-[#F2F2F7] text-slate-400'}`}>
                {day.minutes}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-[16px] border border-black/5 overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-black/5">
          <button type="button" onClick={() => context.navigateTab?.('routines')} className="py-3.5 text-center">
            <div className="text-[15px] text-slate-900">課表</div>
          </button>
          <button type="button" onClick={() => context.navigateTab?.('workout')} className="py-3.5 text-center">
            <div className="text-[15px] text-slate-900">動作庫</div>
          </button>
          <button type="button" onClick={() => context.navigateTab?.('achievements')} className="py-3.5 text-center">
            <div className="text-[15px] text-slate-900">成就</div>
          </button>
        </div>
      </section>

      <section className="bg-white rounded-[16px] border border-black/5 overflow-hidden">
        <button type="button" onClick={() => setShowGoal(prev => !prev)} className="w-full px-4 h-12 flex items-center justify-between">
          <span className="text-[17px] font-semibold text-slate-900">目標</span>
          <span className="flex items-center gap-1 text-[13px] text-slate-500">
            {tempGoal.type === 'cut' ? '減脂' : tempGoal.type === 'bulk' ? '增肌' : '維持'}
            {showGoal ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </span>
        </button>
        {showGoal && (
          <div className="px-4 pb-3.5 space-y-3 border-t border-black/5 pt-3">
            <div className="grid grid-cols-3 gap-2">
              {(['cut', 'maintain', 'bulk'] as const).map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTempGoal({ ...tempGoal, type })}
                  className={`h-10 rounded-[10px] text-[15px] ${tempGoal.type === type ? 'bg-[#CCFF00] text-black' : 'bg-[#F2F2F7] text-slate-700'}`}
                >
                  {type === 'cut' ? '減脂' : type === 'bulk' ? '增肌' : '維持'}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between h-11">
              <span className="text-[15px] text-slate-900">目標體重</span>
              <span className="flex items-baseline gap-1">
                <input
                  type="number"
                  value={tempGoal.targetWeight || ''}
                  onChange={(e) => setTempGoal({ ...tempGoal, targetWeight: Number(e.target.value) })}
                  className="w-16 bg-transparent text-right text-[15px] outline-none"
                  placeholder="--"
                />
                <span className="text-[13px] text-slate-400">kg</span>
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <MiniStat label="建議熱量" value={suggestedCalories ? `${suggestedCalories}` : '--'} unit="kcal" />
              <MiniStat label="蛋白質" value={macros.protein ? `${macros.protein}` : '--'} unit="g" />
              <MiniStat label="飲水" value={waterIntake ? `${waterIntake}` : '--'} unit="ml" />
            </div>
            <div className="text-[13px] text-slate-500">
              BMI {bmi > 0 ? `${bmi} · ${bmiAnalysis.label}` : '尚未設定'}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleSaveGoal} className="flex-1 h-11 rounded-[12px] bg-[#F2F2F7] text-[15px]">
                {isGoalSaved ? '已儲存' : '儲存目標'}
              </button>
              <button
                type="button"
                onClick={handleAiAnalysis}
                disabled={isAiLoading}
                className="flex-1 h-11 rounded-[12px] bg-black text-white text-[15px] flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#CCFF00]" />}
                {isAiLoading ? '分析中' : '飲食建議'}
              </button>
            </div>
            <AnimatePresence>
              {(showAiPlan || tempGoal.dietaryPlan) && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-[13px] text-slate-700 leading-relaxed">
                  {isAiLoading ? '正在整理建議...' : <Markdown>{tempGoal.dietaryPlan || ''}</Markdown>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      {bodyMetrics.length > 0 && (
        <section className="bg-white rounded-[16px] border border-black/5 overflow-hidden">
          <button type="button" onClick={() => setShowHistory(prev => !prev)} className="w-full px-4 h-12 flex items-center justify-between">
            <span className="text-[17px] font-semibold text-slate-900">身體紀錄</span>
            {showHistory ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          {showHistory && bodyMetrics.map(metric => (
            <div key={metric.id || metric.date} className="px-4 h-12 flex items-center justify-between border-t border-black/5">
              <span className="text-[13px] text-slate-500">{formatDay(metric.date)}</span>
              <span className="flex items-center gap-3">
                <span className="text-[15px] tabular-nums text-slate-900">
                  {metric.weight} kg
                  {metric.bodyFat ? ` · ${metric.bodyFat}%` : ''}
                  {metric.muscleMass ? ` · ${metric.muscleMass} kg` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const updated = bodyMetrics.filter(item => item.id !== metric.id);
                    setBodyMetrics(updated);
                    localStorage.setItem('ironlog_v3_metrics', JSON.stringify(updated));
                  }}
                  className="text-slate-400"
                  aria-label="刪除紀錄"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}

      {editingBody && (
        <div className="fixed inset-0 z-[1600] bg-black/30 flex items-end justify-center">
          <div className="w-full max-w-md bg-white rounded-t-[20px] px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[17px] font-semibold">身體數據</h2>
              <button type="button" onClick={() => setEditingBody(false)} className="w-8 h-8 rounded-full bg-[#F2F2F7] flex items-center justify-center" aria-label="關閉">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-black/5">
              <Field label="身高" unit="cm" value={tempMetrics.height} onChange={(value) => setTempMetrics({ ...tempMetrics, height: value })} />
              <Field label="體重" unit="kg" value={tempMetrics.weight} onChange={(value) => setTempMetrics({ ...tempMetrics, weight: value })} />
              <Field label="體脂率" unit="%" value={tempMetrics.bodyFat || 0} onChange={(value) => setTempMetrics({ ...tempMetrics, bodyFat: value || undefined })} />
              <Field label="骨骼肌量" unit="kg" value={tempMetrics.muscleMass || 0} onChange={(value) => setTempMetrics({ ...tempMetrics, muscleMass: value || undefined })} />
              <Field label="年齡" unit="歲" value={tempMetrics.age} onChange={(value) => setTempMetrics({ ...tempMetrics, age: value })} />
              <div className="h-12 flex items-center justify-between">
                <span className="text-[15px]">性別</span>
                <div className="flex gap-2">
                  {(['male', 'female'] as const).map(gender => (
                    <button
                      key={gender}
                      type="button"
                      onClick={() => setTempMetrics({ ...tempMetrics, gender })}
                      className={`h-8 px-3 rounded-full text-[13px] ${tempMetrics.gender === gender ? 'bg-[#CCFF00] text-black' : 'bg-[#F2F2F7] text-slate-600'}`}
                    >
                      {gender === 'male' ? '男' : '女'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { if (handleSaveMetrics()) setEditingBody(false); }}
              className="mt-4 w-full h-12 rounded-[12px] bg-[#CCFF00] text-black text-[16px] font-semibold"
            >
              {isMetricsSaved ? '已儲存' : '儲存'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const MetricCell = ({ label, value, unit }: { label: string; value: string; unit: string }) => (
  <div className="px-2 text-center">
    <div className="text-[12px] text-slate-500">{label}</div>
    <div className="text-[20px] font-semibold text-slate-900 tabular-nums mt-1 leading-none">
      {value}
      <span className="text-[12px] font-normal text-slate-400 ml-0.5">{unit}</span>
    </div>
  </div>
);

const MiniStat = ({ label, value, unit }: { label: string; value: string; unit: string }) => (
  <div className="bg-[#F2F2F7] rounded-[12px] px-2 py-2 text-center">
    <div className="text-[11px] text-slate-500">{label}</div>
    <div className="text-[15px] font-semibold text-slate-900 tabular-nums mt-0.5">{value}<span className="text-[11px] font-normal text-slate-400 ml-0.5">{unit}</span></div>
  </div>
);

const Field = ({ label, unit, value, onChange }: { label: string; unit: string; value: number; onChange: (value: number) => void }) => (
  <label className="h-12 flex items-center justify-between">
    <span className="text-[15px] text-slate-900">{label}</span>
    <span className="flex items-baseline gap-1">
      <input
        type="number"
        value={value || ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-20 bg-transparent text-right text-[15px] outline-none"
        placeholder="--"
      />
      <span className="text-[13px] text-slate-400 w-6">{unit}</span>
    </span>
  </label>
);
