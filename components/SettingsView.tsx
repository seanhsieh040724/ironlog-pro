import React, { useContext, useMemo, useState, useRef, useEffect } from 'react';
import { AppContext } from '../App';
import { StoreKitProduct } from '../types';
import { 
  useEntitlement,
  getProducts,
  purchase,
  restorePurchases,
  isNativeStoreKitAvailable,
  DEFAULT_PRO_PRODUCT_ID
} from '../services/storeKitBridge';
import { 
  User, Camera, Check, Award, Trophy, Crown, Flame, Sparkles, Calendar,
  Globe, Scale, Download, Upload, Trash2, ChevronRight, ChevronLeft, CheckCircle2,
  Lock, X, FileText, HardDrive, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { evaluateAllAchievements } from '../utils/achievements';
import { format } from 'date-fns';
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

export const SettingsView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const context = useContext(AppContext);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  const history = context?.history || [];
  const setHistory = context?.setHistory || (() => {});
  const bodyMetrics = context?.bodyMetrics || [];
  const setBodyMetrics = context?.setBodyMetrics || (() => {});
  const globalGoal = context?.goal || { type: 'maintain' as const, targetWeight: 0, startWeight: 0, activityLevel: 1.55 as const };
  const setGlobalGoal = context?.setGoal || (() => {});
  const customRoutines = context?.customRoutines || [];
  const setCustomRoutines = context?.setCustomRoutines || (() => {});

  // StoreKit 2 & 會員狀態（由 StoreKit Bridge 統一管理）
  const entitlement = useEntitlement();
  const isSubscribed = entitlement.isPro;
  const isNativeAvailable = isNativeStoreKitAvailable();
  const [products, setProducts] = useState<StoreKitProduct[]>([]);
  const [isStoreKitLoading, setIsStoreKitLoading] = useState(false);
  const [storeKitMessage, setStoreKitMessage] = useState<{ text: string; type: 'info' | 'error' | 'success' } | null>(null);

  useEffect(() => {
    getProducts().then(setProducts).catch(console.error);
  }, []);

  // 本機個人檔案（僅存於本機裝置）
  const [profileImage, setProfileImage] = useState<string | null>(() => localStorage.getItem('ironlog_user_avatar'));
  const [userName, setUserName] = useState<string>(() => localStorage.getItem('ironlog_user_name') || '');
  const [userEmail, setUserEmail] = useState<string>(() => localStorage.getItem('ironlog_user_email') || '');
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => localStorage.getItem('ironlog_last_backup_at'));
  const [socialAccount, setSocialAccount] = useState<{ provider: SocialProvider; savedAt: string } | null>(() => {
    try {
      const raw = localStorage.getItem(SOCIAL_ACTIVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // 偏好設定
  const [weightUnit, setWeightUnit] = useState<string>(() => localStorage.getItem('ironlog_weight_unit') || 'kg');
  const [language, setLanguage] = useState<string>(() => localStorage.getItem('ironlog_language') || '繁體中文');

  // Modals
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // 編輯個人資料表單狀態
  const [editNameInput, setEditNameInput] = useState(userName);
  const [editEmailInput, setEditEmailInput] = useState(userEmail);

  // Achievement statistics
  const stats = useMemo(() => {
    let totalSets = 0;
    let totalVolume = 0;
    const activeDays = new Set<string>();
    
    history.forEach(session => {
      const dateKey = new Date(session.startTime).toDateString();
      activeDays.add(dateKey);
      
      session.exercises?.forEach(ex => {
        ex.sets?.forEach(set => {
          if (set.completed) {
            totalSets += 1;
            totalVolume += (set.weight * set.reps);
          }
        });
      });
    });
    
    return {
      totalWorkouts: history.length,
      workoutDays: activeDays.size,
      totalSets,
      totalVolume,
    };
  }, [history]);

  const badges = useMemo(() => [
    {
      id: 'first_workout',
      title: '初試身手',
      desc: '完成 1 次訓練課表',
      requirement: () => stats.totalWorkouts >= 1,
      icon: Award,
      color: 'bg-indigo-500/10 text-indigo-600',
    },
    {
      id: 'streak_3',
      title: '持續不懈',
      desc: '累計訓練打卡達 3 天',
      requirement: () => stats.workoutDays >= 3,
      icon: Calendar,
      color: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      id: 'workouts_5',
      title: '熱血愛好者',
      desc: '累計完成 5 次訓練',
      requirement: () => stats.totalWorkouts >= 5,
      icon: Flame,
      color: 'bg-orange-500/10 text-orange-500',
    },
    {
      id: 'sets_100',
      title: '百煉成鋼',
      desc: '累計完成 100 組動作',
      requirement: () => stats.totalSets >= 100,
      icon: Sparkles,
      color: 'bg-amber-500/10 text-amber-500',
    },
    {
      id: 'volume_10t',
      title: '重力主宰',
      desc: '累計起重重量達 10,000 kg',
      requirement: () => stats.totalVolume >= 10000,
      icon: Trophy,
      color: 'bg-yellow-500/10 text-yellow-600',
    },
    {
      id: 'workouts_15',
      title: '鋼鐵猛獸',
      desc: '累計完成 15 次訓練',
      requirement: () => stats.totalWorkouts >= 15,
      icon: Crown,
      color: 'bg-rose-500/10 text-rose-500',
    },
  ], [stats]);

  const { unlockedList: globalUnlockedList, progressList: globalProgressList } = useMemo(() => {
    return evaluateAllAchievements(history);
  }, [history]);

  const unlockedCount = globalUnlockedList.length;

  // Handlers
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setProfileImage(base64);
        localStorage.setItem('ironlog_user_avatar', base64);
      };
      reader.readAsDataURL(file);
    }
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

  const handleSaveProfile = () => {
    setUserName(editNameInput);
    setUserEmail(editEmailInput);
    localStorage.setItem('ironlog_user_name', editNameInput);
    localStorage.setItem('ironlog_user_email', editEmailInput);
    setShowEditProfileModal(false);
  };

  const handleUnitToggle = (unit: string) => {
    setWeightUnit(unit);
    localStorage.setItem('ironlog_weight_unit', unit);
  };

  const handleSelectLanguage = (lang: string) => {
    setLanguage(lang);
    localStorage.setItem('ironlog_language', lang);
    setShowLanguageModal(false);
  };

  const handlePurchase = async (productId: string = DEFAULT_PRO_PRODUCT_ID) => {
    if (!isNativeAvailable) {
      setStoreKitMessage({
        type: 'info',
        text: '目前處於 Web 預覽環境，尚未連接 iOS App Store 原生 StoreKit 2。請在 iOS 原生 App 中執行購買。'
      });
      return;
    }

    setIsStoreKitLoading(true);
    setStoreKitMessage(null);
    try {
      const res = await purchase(productId);
      if (res.success) {
        setStoreKitMessage({ type: 'success', text: '訂閱成功！耶巴蒂 Pro 已生效。' });
      } else {
        if (!res.userCancelled) {
          setStoreKitMessage({ type: 'error', text: res.error || '購買未能完成' });
        }
      }
    } catch (e: any) {
      setStoreKitMessage({ type: 'error', text: e?.message || '購買失敗' });
    } finally {
      setIsStoreKitLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!isNativeAvailable) {
      setStoreKitMessage({
        type: 'info',
        text: '目前處於 Web 預覽環境，尚未連接 iOS 原生 StoreKit 2。'
      });
      return;
    }

    setIsStoreKitLoading(true);
    setStoreKitMessage(null);
    try {
      const res = await restorePurchases();
      if (res.success) {
        setStoreKitMessage({ type: 'success', text: '已成功恢復您的耶巴蒂 Pro 訂閱！' });
      } else {
        setStoreKitMessage({ type: 'error', text: res.error || '未找到有效購買紀錄' });
      }
    } catch (e: any) {
      setStoreKitMessage({ type: 'error', text: e?.message || '恢復購買失敗' });
    } finally {
      setIsStoreKitLoading(false);
    }
  };

  // 所有用戶免費匯出完整本機備份檔（JSON），避免換機或重裝時遺失紀錄
  const handleExportData = () => {
    try {
      const dietLogs: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (
          key.startsWith('ironlog_food_logs_') ||
          key.startsWith('ironlog_exercise_logs_') ||
          key.startsWith('ironlog_water_') ||
          key === 'ironlog_diet_recorded_dates'
        ) {
          const val = localStorage.getItem(key);
          if (val !== null) dietLogs[key] = val;
        }
      }

      const payload = {
        app: '耶巴蒂',
        version: 1,
        exportedAt: new Date().toISOString(),
        history,
        customRoutines,
        bodyMetrics,
        goal: globalGoal,
        profile: {
          userName,
          userEmail
        },
        dietLogs
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.download = `耶巴蒂_備份_${format(new Date(), 'yyyy-MM-dd')}.json`;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      URL.revokeObjectURL(url);

      const nowStr = format(new Date(), 'yyyy/MM/dd HH:mm');
      localStorage.setItem('ironlog_last_backup_at', nowStr);
      setLastBackupAt(nowStr);
      context?.showToast('已匯出完整備份檔（JSON）', 'success');
    } catch (err) {
      console.error('Export backup failed:', err);
      context?.showToast('備份檔匯出失敗，請重試', 'error');
    }
  };

  // 從 JSON 備份檔還原訓練紀錄、自訂課表、身體數據與飲食紀錄
  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const raw = event.target?.result as string;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('無效的備份格式');
        }

        // 支援新版耶巴蒂備份格式與舊版匯出格式
        const restoredHistory = Array.isArray(parsed.history) ? parsed.history : null;
        const restoredRoutines = Array.isArray(parsed.customRoutines) ? parsed.customRoutines : null;
        const restoredMetrics = Array.isArray(parsed.bodyMetrics)
          ? parsed.bodyMetrics
          : (typeof parsed.metrics === 'string' ? JSON.parse(parsed.metrics) : null);
        const restoredGoal = parsed.goal && typeof parsed.goal === 'object'
          ? parsed.goal
          : (typeof parsed.goal === 'string' ? JSON.parse(parsed.goal) : null);

        if (!restoredHistory && !restoredRoutines && !restoredMetrics && !restoredGoal && !parsed.dietLogs) {
          throw new Error('找不到可還原的訓練或飲食資料');
        }

        if (restoredHistory) {
          setHistory(restoredHistory);
          localStorage.setItem('ironlog_v3_history', JSON.stringify(restoredHistory));
        }
        if (restoredRoutines) {
          setCustomRoutines(restoredRoutines);
          localStorage.setItem('ironlog_v3_routines', JSON.stringify(restoredRoutines));
        }
        if (Array.isArray(restoredMetrics)) {
          setBodyMetrics(restoredMetrics);
          localStorage.setItem('ironlog_v3_metrics', JSON.stringify(restoredMetrics));
        }
        if (restoredGoal && typeof restoredGoal === 'object') {
          setGlobalGoal(restoredGoal);
          localStorage.setItem('ironlog_v3_goal', JSON.stringify(restoredGoal));
        }
        if (parsed.dietLogs && typeof parsed.dietLogs === 'object') {
          Object.entries(parsed.dietLogs).forEach(([k, v]) => {
            if (typeof v === 'string') {
              localStorage.setItem(k, v);
            }
          });
        }
        const nextName = parsed.profile?.userName ?? parsed.userName;
        const nextEmail = parsed.profile?.userEmail ?? parsed.userEmail;
        if (typeof nextName === 'string') {
          setUserName(nextName);
          localStorage.setItem('ironlog_user_name', nextName);
        }
        if (typeof nextEmail === 'string') {
          setUserEmail(nextEmail);
          localStorage.setItem('ironlog_user_email', nextEmail);
        }

        context?.showToast(
          `還原成功！已載入 ${restoredHistory ? restoredHistory.length : history.length} 筆訓練紀錄`,
          'success'
        );
      } catch (err: any) {
        console.error('Import backup failed:', err);
        context?.showToast(err?.message || '備份檔格式不正確，無法還原', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmClearCache = () => {
    localStorage.clear();
    setShowClearConfirm(false);
    window.location.reload();
  };

  return (
    <div className="space-y-6 pb-28 pt-2">
      {/* 頂部標題 */}
      <div className="flex items-center justify-between pb-1">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 -ml-2 rounded-xl flex items-center justify-center text-slate-900 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label="返回"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
          </button>
        ) : (
          <div className="w-11" />
        )}
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">設定</h1>
        <div className="w-11" />
      </div>

      {/* 帳戶卡片 */}
      <div className="bg-white rounded-[28px] p-6 border border-black/5 shadow-sm space-y-4">
        <div 
          onClick={() => {
            setEditNameInput(userName);
            setEditEmailInput(userEmail);
            setShowEditProfileModal(true);
          }}
          className="flex items-center justify-between cursor-pointer group"
        >
          <div className="flex items-center gap-4 min-w-0 pr-2">
            {/* 頭像 */}
            <div className="w-16 h-16 rounded-full bg-[#CCFF00]/15 border border-[#82CC00]/30 flex items-center justify-center text-[#82CC00] shrink-0 overflow-hidden shadow-inner">
              {profileImage ? (
                <img src={profileImage} alt="User Avatar" className="w-full h-full object-cover" />
              ) : (
                <User className="w-8 h-8 fill-current" />
              )}
            </div>

            {/* 本機個人資料與儲存狀態 */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 font-bold">本機檔案</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                  <HardDrive className="w-2.5 h-2.5" />
                  {socialAccount ? `已用 ${SOCIAL_LABEL[socialAccount.provider]} 保存` : '僅存於此裝置'}
                </span>
              </div>
              <h2 className="text-[17px] font-black text-slate-900 leading-snug break-all tracking-tight mt-0.5">
                {userName ? userName : '本機訓練者'}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {userEmail ? userEmail : `已記錄 ${stats.totalWorkouts} 次訓練 · 建議定期匯出備份`}
              </p>
              <span className="text-xs font-bold text-[#3F6212] mt-1 inline-block group-hover:underline">
                點擊編輯暱稱與頭像
              </span>
            </div>
          </div>

          <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
        </div>

        {/* 升級耶巴蒂 Pro 按鈕 */}
        <div>
          <button
            onClick={() => setShowProModal(true)}
            className="bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-sm py-2.5 px-5 rounded-2xl shadow-sm inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-black" />
            <span>{isSubscribed ? '耶巴蒂 Pro（已開通）' : '升級耶巴蒂 Pro'}</span>
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-base font-bold text-slate-700 px-1 mb-2.5 tracking-tight">社群帳號登入</h3>
        <div className="bg-white rounded-[28px] border border-black/5 shadow-sm overflow-hidden divide-y divide-slate-100">
          {([
            { id: 'line' as const, label: '以 LINE 登入', icon: <LineIcon /> },
            { id: 'google' as const, label: '以 Google 登入', icon: <GoogleIcon /> },
            { id: 'apple' as const, label: '以 Apple 登入', icon: <AppleIcon /> }
          ]).map(item => {
            const active = socialAccount?.provider === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => signInWith(item.id)}
                className="w-full p-4 flex items-center gap-3 text-left hover:bg-slate-50/70"
              >
                {item.icon}
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-bold text-slate-900">{item.label}</span>
                  <span className="block text-xs text-slate-400 font-medium mt-0.5">
                    {active
                      ? `已登入 · 紀錄已保存 ${format(new Date(socialAccount.savedAt), 'M/d HH:mm')}`
                      : '登入後保存訓練、課表與飲食紀錄'}
                  </span>
                </span>
                {active && <Check className="w-4 h-4 text-[#3F6212] shrink-0" />}
              </button>
            );
          })}
        </div>
        {socialAccount && (
          <button
            type="button"
            onClick={signOutSocial}
            className="mt-2 px-1 text-xs font-bold text-slate-400"
          >
            登出 {SOCIAL_LABEL[socialAccount.provider]}
          </button>
        )}
      </div>

      {/* 偏好設定標題 */}
      <div>
        <h3 className="text-base font-bold text-slate-700 px-1 mb-2.5 tracking-tight">偏好設定</h3>

        {/* 偏好設定卡片列表 */}
        <div className="bg-white rounded-[28px] border border-black/5 shadow-sm overflow-hidden divide-y divide-slate-100">
          
          {/* 1. 體重單位 */}
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-7 h-7 flex items-center justify-center text-[#82CC00] shrink-0">
                <Scale className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">體重單位</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  {weightUnit.toLowerCase() === 'kg' ? '公斤 (kg)' : '磅 (lb)'}
                </p>
              </div>
            </div>

            {/* kg / lb 膠囊切換鈕 */}
            <div className="border border-slate-200 rounded-full p-0.5 flex items-center bg-slate-50 shrink-0">
              <button
                onClick={() => handleUnitToggle('kg')}
                className={`text-xs font-black py-1.5 px-5 rounded-full transition-all ${
                  weightUnit.toLowerCase() === 'kg'
                    ? 'bg-[#CCFF00] text-black shadow-sm'
                    : 'text-slate-700 bg-transparent hover:text-black'
                }`}
              >
                kg
              </button>
              <button
                onClick={() => handleUnitToggle('lb')}
                className={`text-xs font-black py-1.5 px-5 rounded-full transition-all ${
                  weightUnit.toLowerCase() === 'lb'
                    ? 'bg-[#CCFF00] text-black shadow-sm'
                    : 'text-slate-700 bg-transparent hover:text-black'
                }`}
              >
                lb
              </button>
            </div>
          </div>

          {/* 選擇語言 */}
          <div 
            onClick={() => setShowLanguageModal(true)}
            className="p-5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-7 h-7 flex items-center justify-center text-[#82CC00] shrink-0">
                <Globe className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">選擇語言</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">{language}</p>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

        </div>
      </div>

      {/* 資料安全與本機備份（全體免費開放匯出與還原） */}
      <div className="pt-2">
        <div className="flex items-center justify-between px-1 mb-2.5">
          <h3 className="text-base font-bold text-slate-700 tracking-tight">資料與備份</h3>
          <span className="text-[11px] font-bold text-slate-400">
            {lastBackupAt ? `上次備份：${lastBackupAt}` : '尚未匯出備份'}
          </span>
        </div>

        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3 mb-3 text-xs text-slate-600 leading-relaxed">
          所有訓練紀錄、自訂課表與飲食資料均儲存在<strong className="text-slate-900">本機裝置</strong>（未自動同步至雲端）。更換手機或重裝前，建議先匯出 JSON 備份檔保存。
        </div>

        <div className="bg-white rounded-[28px] border border-black/5 shadow-sm overflow-hidden divide-y divide-slate-100">
          {/* 成就里程碑 */}
          <div 
            onClick={() => {
              if (context?.navigateTab) {
                context.navigateTab('achievements');
              } else {
                setShowAchievementsModal(true);
              }
            }}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-7 h-7 flex items-center justify-center text-amber-500 shrink-0">
                <Trophy className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">訓練成就系統</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">已解鎖 {globalUnlockedList.length} / {globalProgressList.length} 個里程碑</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 免費匯出完整備份 */}
          <div 
            onClick={handleExportData}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-7 h-7 flex items-center justify-center text-[#3F6212] shrink-0">
                <Download className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">匯出完整備份檔（JSON）</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  免費備份全部訓練歷史、自訂課表與飲食紀錄
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 免費還原備份 */}
          <div 
            onClick={() => backupFileInputRef.current?.click()}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-7 h-7 flex items-center justify-center text-slate-700 shrink-0">
                <Upload className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">從備份檔還原資料</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  匯入先前保存的 JSON 備份檔，無縫轉移裝置
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 條款政策 */}
          <div 
            onClick={() => setShowLegalModal('terms')}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-7 h-7 flex items-center justify-center text-slate-500 shrink-0">
                <FileText className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">服務條款與隱私權</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">本機隱私政策與使用規範</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 清除資料 */}
          <div 
            onClick={() => setShowClearConfirm(true)}
            className="p-5 flex items-center justify-between cursor-pointer hover:bg-rose-50/40 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-7 h-7 flex items-center justify-center text-rose-500 shrink-0">
                <Trash2 className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-rose-600 leading-tight">清除本機暫存資料</h4>
                <p className="text-xs text-slate-400 font-medium mt-0.5">重設所有本機訓練與生理紀錄</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-rose-400 shrink-0 transition-colors" />
          </div>
        </div>
      </div>

      {/* 隱藏的頭像上傳 & 備份檔匯入 input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        accept="image/*" 
        onChange={handleAvatarUpload} 
      />
      <input
        type="file"
        ref={backupFileInputRef}
        className="hidden"
        accept="application/json,.json"
        onChange={handleImportData}
      />

      {/* ================= MODALS ================= */}

      {/* 1. 編輯個人資料 Modal */}
      <AnimatePresence>
        {showEditProfileModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-[32px] p-7 max-w-sm w-full shadow-2xl space-y-6 relative"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-900">編輯個人資料</h3>
                <button 
                  onClick={() => setShowEditProfileModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 頭像更換 */}
              <div className="flex flex-col items-center gap-3">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-20 h-20 rounded-full bg-[#CCFF00]/15 flex items-center justify-center text-[#82CC00] cursor-pointer overflow-hidden border-2 border-[#82CC00]/30 group shadow-sm"
                >
                  {profileImage ? (
                    <img src={profileImage} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-10 h-10 fill-current" />
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-6 h-6 text-white" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold text-[#82CC00] hover:underline"
                >
                  更換頭像照片
                </button>
              </div>

              {/* 表單欄位 */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1.5">暱稱 / 顯示名稱</label>
                  <input
                    type="text"
                    value={editNameInput}
                    onChange={(e) => setEditNameInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-black"
                    placeholder="請輸入暱稱"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1.5">帳戶 Email</label>
                  <input
                    type="email"
                    value={editEmailInput}
                    onChange={(e) => setEditEmailInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-black"
                    placeholder="name@example.com"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowEditProfileModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSaveProfile}
                  className="flex-1 py-3 bg-[#CCFF00] text-black rounded-2xl font-black text-sm hover:bg-[#b8e600] transition-colors shadow-md"
                >
                  儲存
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Pro 方案升級 Modal (由 StoreKit 2 接管) */}
      <AnimatePresence>
        {showProModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-[32px] p-7 max-w-sm w-full shadow-2xl space-y-5 relative"
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#CCFF00]/20 flex items-center justify-center text-black">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-black text-slate-900">耶巴蒂 Pro</h3>
                </div>
                <button 
                  onClick={() => {
                    setShowProModal(false);
                    setStoreKitMessage(null);
                  }}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5 py-1">
                {[
                  'AI 食物熱量拍照與三大營養素分析',
                  '專屬 AI 教練（支援港式／台式語氣與一鍵生成課表）',
                  '進階營養素比例自訂與 AI 專屬餐單',
                  '無限組自訂訓練課表與進階容量統計',
                  '無廣告體驗與優先功能更新'
                ].map((perk, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-xs font-semibold text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#82CC00] shrink-0" />
                    <span>{perk}</span>
                  </div>
                ))}
              </div>

              {/* 訂閱方案與價格 (來自 StoreKit 2 商品資訊) */}
              <div className="bg-[#CCFF00]/10 p-4 rounded-2xl text-center border border-[#82CC00]/30 space-y-1.5">
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-2xl font-black text-slate-900">
                    {products[0]?.displayPrice || 'NT$ 100'}
                  </span>
                  <span className="text-xs font-bold text-slate-600">/ 每月 (自動續訂)</span>
                </div>
                <p className="text-[11px] font-bold text-slate-500">
                  {isSubscribed ? '目前方案：耶巴蒂 Pro（已開通）' : '隨時可至 Apple ID 取消 · App Store 自動續訂'}
                </p>

                {/* 環境與原生橋接狀態標籤 */}
                <div className="pt-1">
                  {isNativeAvailable ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      已連接 iOS StoreKit 2 原生付費
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 bg-amber-100/90 px-2.5 py-0.5 rounded-full border border-amber-200">
                      尚未連接 Apple App Store (Web 預覽環境)
                    </span>
                  )}
                </div>
              </div>

              {storeKitMessage && (
                <div className={`p-3 rounded-xl text-xs font-bold leading-relaxed ${
                  storeKitMessage.type === 'error' ? 'bg-rose-50 text-rose-600 border border-rose-200' :
                  storeKitMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                  'bg-slate-100 text-slate-700 border border-slate-200'
                }`}>
                  {storeKitMessage.text}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  onClick={() => {
                    setShowProModal(false);
                    setStoreKitMessage(null);
                  }}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-colors"
                >
                  返回
                </button>
                {isSubscribed ? (
                  <button
                    disabled
                    className="flex-1 py-3 bg-slate-200 text-slate-600 font-black rounded-2xl text-sm cursor-default"
                  >
                    已開通 Pro 會員
                  </button>
                ) : (
                  <button
                    onClick={() => handlePurchase(products[0]?.id || DEFAULT_PRO_PRODUCT_ID)}
                    disabled={isStoreKitLoading}
                    className={`flex-1 py-3 text-black font-black rounded-2xl text-sm shadow-md transition-all flex items-center justify-center gap-1.5 ${
                      isNativeAvailable
                        ? 'bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98]'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {isStoreKitLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isNativeAvailable ? (
                      <span>{products[0]?.displayPrice || 'NT$ 100'} / 月 立即訂閱</span>
                    ) : (
                      <span>App Store 購買 (需原生環境)</span>
                    )}
                  </button>
                )}
              </div>

              {/* 恢復購買 (Restore Purchases) 按鈕 */}
              <div className="text-center pt-0.5">
                <button
                  onClick={handleRestore}
                  disabled={isStoreKitLoading}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors underline"
                >
                  {isStoreKitLoading ? '處理中...' : '恢復已購買的訂閱 (Restore Purchases)'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. 語言選擇 Modal */}
      <AnimatePresence>
        {showLanguageModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-[32px] p-7 max-w-sm w-full shadow-2xl space-y-5 relative"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-900">選擇語言</h3>
                <button 
                  onClick={() => setShowLanguageModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  { label: '繁體中文 (Traditional Chinese)', val: '繁體中文' },
                  { label: 'English (US)', val: 'English' },
                  { label: '日本語 (Japanese)', val: '日本語' }
                ].map((item) => (
                  <button
                    key={item.val}
                    onClick={() => handleSelectLanguage(item.val)}
                    className={`w-full p-4 rounded-2xl text-left font-bold text-sm flex items-center justify-between border transition-all ${
                      language === item.val
                        ? 'border-[#82CC00] bg-[#CCFF00]/15 text-black font-black'
                        : 'border-slate-100 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span>{item.label}</span>
                    {language === item.val && <Check className="w-5 h-5 text-[#82CC00] stroke-[2.5]" />}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. 清除本機資料確認 Modal */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowClearConfirm(false)}
            className="fixed inset-0 bg-black/55 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900">確定清除所有本機資料？</h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  這將永久刪除本裝置上的全部訓練歷史、課表與飲食紀錄，且無法復原。建議先匯出 JSON 備份檔。
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClearCache}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs cursor-pointer"
                >
                  確認清除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. 成就徽章 Modal */}
      <AnimatePresence>
        {showAchievementsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-[32px] p-7 max-w-sm w-full shadow-2xl space-y-5 relative my-auto max-h-[85vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">訓練成就徽章</h3>
                  <p className="text-xs text-slate-400 font-medium">已解鎖: {unlockedCount} / {badges.length}</p>
                </div>
                <button 
                  onClick={() => setShowAchievementsModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {badges.map(badge => {
                  const isUnlocked = badge.requirement();
                  const IconComp = badge.icon;
                  return (
                    <div
                      key={badge.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between h-32 transition-all ${
                        isUnlocked ? 'border-[#82CC00]/40 bg-[#CCFF00]/10' : 'border-slate-100 bg-slate-50/50 opacity-40'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div className={`p-2 rounded-xl ${isUnlocked ? badge.color : 'bg-slate-200 text-slate-400'}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        {isUnlocked ? (
                          <Check className="w-4 h-4 text-[#82CC00] stroke-[3]" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{badge.title}</h4>
                        <p className="text-[10px] text-slate-400 mt-0.5">{badge.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => setShowAchievementsModal(false)}
                className="w-full py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm"
              >
                關閉
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. 法律條款 Modal */}
      <AnimatePresence>
        {showLegalModal && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-6 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-[32px] p-7 max-w-sm w-full max-h-[80vh] overflow-y-auto space-y-5 relative"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-slate-900">
                  {showLegalModal === 'terms' ? '服務條款與隱私權' : '隱私權條款'}
                </h3>
                <button 
                  onClick={() => setShowLegalModal(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="text-xs text-slate-600 leading-relaxed font-medium space-y-3">
                <p className="font-bold text-slate-800">1. 本機隱私設計</p>
                <p>耶巴蒂採用本機優先架構，您的訓練課表、歷史紀錄、身體指標與飲食資料皆直接儲存於您的本機裝置中，不會自動上傳至外部伺服器。</p>

                <p className="font-bold text-slate-800">2. AI 服務聲明</p>
                <p>當您使用「AI 食物拍照分析」或「AI 教練」時，僅該次請求內容會加密送出分析。所有回覆僅供運動營養與訓練參考，非醫療診斷。</p>

                <p className="font-bold text-slate-800">3. 資料備份與主控權</p>
                <p>所有用戶皆可隨時在設定頁免費匯出或還原完整 JSON 備份檔，亦可透過「清除本機暫存資料」徹底移除本機紀錄。</p>
              </div>

              <button 
                onClick={() => setShowLegalModal(null)}
                className="w-full py-3.5 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase"
              >
                我知道了
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
