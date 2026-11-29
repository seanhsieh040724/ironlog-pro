import React, { useContext, useMemo, useState, useRef } from 'react';
import { AppContext } from '../App';
import { BodyMetric, UserGoal } from '../types';
import {
  calculateSuggestedCalories,
  calculateMacros,
  calculateMacroPercentages
} from '../utils/fitnessMath';
import { useEntitlement } from '../services/storeKitBridge';
import {
  User,
  Camera,
  Edit3,
  Check,
  Trophy,
  Sparkles,
  Globe,
  Scale,
  Download,
  Trash2,
  ChevronRight,
  Lock,
  X,
  UserCheck,
  Utensils,
  Calculator,
  FileText,
  MessageSquare,
  HardDrive,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProPaywall } from './ProPaywall';
import { calculateUserLevel, evaluateAllAchievements } from '../utils/achievements';

export const SettingsView: React.FC = () => {
  const context = useContext(AppContext);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const history = context?.history || [];
  const bodyMetrics = context?.bodyMetrics || [];
  const globalGoal: UserGoal = context?.goal || {
    type: 'maintain',
    targetWeight: 0,
    startWeight: 0,
    activityLevel: 1.55
  };

  // StoreKit 2 會員狀態
  const entitlement = useEntitlement();
  const isSubscribed = entitlement.isPro;

  const latestMetric: BodyMetric = useMemo(() => {
    const first = bodyMetrics[0];
    if (first && first.weight > 0) return first;
    return { id: '', date: Date.now(), weight: 75, height: 178, age: 26, gender: 'male' };
  }, [bodyMetrics]);

  // 本機個人檔案 State
  const [profileImage, setProfileImage] = useState<string | null>(() =>
    localStorage.getItem('ironlog_user_avatar')
  );
  const [userName, setUserName] = useState<string>(
    () => localStorage.getItem('ironlog_user_name') || ''
  );
  const [userEmail, setUserEmail] = useState<string>(
    () => localStorage.getItem('ironlog_user_email') || ''
  );

  // 偏好設定 State
  const [weightUnit, setWeightUnit] = useState<string>(
    () => localStorage.getItem('ironlog_weight_unit') || 'kg'
  );
  const [coachTone, setCoachTone] = useState<string>(
    () => localStorage.getItem('ironlog_coach_tone') || '台式教練'
  );
  const [language, setLanguage] = useState<string>(
    () => localStorage.getItem('ironlog_language') || '繁體中文'
  );

  // Modals
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallFeature, setPaywallFeature] = useState<{ title?: string; desc?: string }>({});
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState<boolean>(false);
  const [clearConfirmStep, setClearConfirmStep] = useState<0 | 1 | 2>(0);

  const [editNameInput, setEditNameInput] = useState(userName);
  const [editEmailInput, setEditEmailInput] = useState(userEmail);

  // 統一與 DietView / NutritionGoalModal 完全一致的 TDEE 與營養素計算
  const calculatedCalories = useMemo(() => {
    const w = latestMetric.weight || 75;
    const h = latestMetric.height || 178;
    const a = latestMetric.age || 26;
    const g = latestMetric.gender || 'male';
    const goalType = globalGoal.type || 'maintain';
    const act = globalGoal.activityLevel || 1.55;
    const cal = calculateSuggestedCalories(
      w,
      h,
      a,
      g,
      goalType,
      act,
      globalGoal.targetWeight,
      globalGoal.targetWeeks
    );
    return cal > 0 ? cal : 2000;
  }, [latestMetric, globalGoal]);

  const currentMacros = useMemo(() => {
    return calculateMacros(
      calculatedCalories,
      latestMetric.weight || 75,
      globalGoal.type || 'maintain',
      {
        protein: globalGoal.proteinRatio,
        carbs: globalGoal.carbRatio,
        fats: globalGoal.fatRatio
      }
    );
  }, [calculatedCalories, latestMetric.weight, globalGoal]);

  const currentMacroPct = useMemo(
    () =>
      calculateMacroPercentages(
        currentMacros.protein,
        currentMacros.carbs,
        currentMacros.fats
      ),
    [currentMacros]
  );

  // 等級與成就統計
  const { unlockedList: globalUnlockedList, progressList: globalProgressList } = useMemo(() => {
    return evaluateAllAchievements(history);
  }, [history]);

  const levelInfo = useMemo(() => {
    return calculateUserLevel(history, globalUnlockedList);
  }, [history, globalUnlockedList]);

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

  const handleSaveProfile = () => {
    setUserName(editNameInput.trim());
    setUserEmail(editEmailInput.trim());
    localStorage.setItem('ironlog_user_name', editNameInput.trim());
    localStorage.setItem('ironlog_user_email', editEmailInput.trim());
    setShowEditProfileModal(false);
    context?.showToast('已更新本機個人檔案', 'success');
  };

  const handleUnitToggle = (unit: string) => {
    setWeightUnit(unit);
    localStorage.setItem('ironlog_weight_unit', unit);
    context?.showToast(`重量顯示單位已設為 ${unit}`, 'info');
  };

  const handleToneToggle = (tone: string) => {
    setCoachTone(tone);
    localStorage.setItem('ironlog_coach_tone', tone);
    context?.showToast(`IronLog 教練語氣已切換為${tone}`, 'info');
  };

  const handleSelectLanguage = (lang: string) => {
    setLanguage(lang);
    localStorage.setItem('ironlog_language', lang);
    setShowLanguageModal(false);
  };

  const handleExportData = () => {
    if (!entitlement.isPro) {
      setPaywallFeature({
        title: '資料備份與匯出',
        desc: '升級 IronLog Pro 即可隨時將訓練課表、歷史紀錄與營養目標匯出為 JSON 備份檔。'
      });
      setShowPaywall(true);
      return;
    }

    const foodLogs: Record<string, string | null> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('ironlog_food_logs_')) {
        foodLogs[key] = localStorage.getItem(key);
      }
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'IronLog Pro',
      history,
      metrics: bodyMetrics,
      goal: globalGoal,
      routines: context?.customRoutines || [],
      foodLogs,
      profile: { userName, userEmail }
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `IronLog_Backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    context?.showToast('已下載 JSON 備份檔', 'success');
  };

  const handleConfirmClearCache = () => {
    localStorage.clear();
    window.location.reload();
  };

  return (
    <div className="space-y-5 pb-28 pt-2">
      {/* 頂部標題 */}
      <div className="text-center pb-0.5">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">我的</h1>
      </div>

      {/* 本機個人檔案卡片 */}
      <div className="bg-white rounded-[28px] p-5 border border-black/5 shadow-sm space-y-4">
        <div
          onClick={() => {
            setEditNameInput(userName);
            setEditEmailInput(userEmail);
            setShowEditProfileModal(true);
          }}
          className="flex items-center justify-between cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0 pr-2">
            <div className="w-15 h-15 rounded-full bg-[#CCFF00]/25 border border-[#3F6212]/20 flex items-center justify-center text-[#3F6212] shrink-0 overflow-hidden">
              {profileImage ? (
                <img src={profileImage} alt="個人頭像" className="w-full h-full object-cover" />
              ) : (
                <User className="w-7 h-7" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">本機個人檔案</span>
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                  <HardDrive className="w-2.5 h-2.5" />
                  本機儲存
                </span>
              </div>
              <h2 className="text-[17px] font-bold text-slate-900 leading-snug break-all tracking-tight mt-0.5">
                {userName || '訓練者'}
              </h2>
              <p className="text-[11px] font-medium text-slate-400 mt-0.5 truncate">
                {userEmail || '資料儲存於此裝置（目前未啟用雲端同步）'}
              </p>
            </div>
          </div>

          <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-600 shrink-0 transition-colors" />
        </div>

        {/* IronLog Pro 狀態按鈕 */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setPaywallFeature({});
              setShowPaywall(true);
            }}
            className="bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-xs py-2.5 px-4 rounded-2xl shadow-2xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-black" />
            <span>{isSubscribed ? 'IronLog Pro（使用中）' : '升級 IronLog Pro'}</span>
          </button>

          <span className="text-[11px] font-semibold text-slate-500">
            {levelInfo.levelFormatted} · {levelInfo.title}
          </span>
        </div>
      </div>

      {/* 快捷功能入口：IronLog 教練 & 等級與成就殿堂 */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => context?.navigateTab('coach')}
          className="bg-white rounded-[24px] p-4 border border-black/5 shadow-sm hover:border-slate-300 active:scale-[0.98] transition-all text-left space-y-2.5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-[#CCFF00] text-black flex items-center justify-center shadow-2xs">
              <MessageSquare className="w-5 h-5 stroke-[2.2]" />
            </div>
            {!isSubscribed && (
              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full inline-flex items-center gap-0.5">
                <Lock className="w-2.5 h-2.5" /> Pro
              </span>
            )}
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">IronLog 教練</h3>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5 leading-snug">
              AI 課表生成與指導（{coachTone === '港式教練' ? '港式' : '台式'}）
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => context?.navigateTab('achievements')}
          className="bg-white rounded-[24px] p-4 border border-black/5 shadow-sm hover:border-slate-300 active:scale-[0.98] transition-all text-left space-y-2.5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Trophy className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-[10px] font-black text-[#3F6212] bg-[#CCFF00]/40 px-2 py-0.5 rounded-full">
              {levelInfo.levelFormatted}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">等級與成就</h3>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5 leading-snug">
              已解鎖 {globalUnlockedList.length} / {globalProgressList.length} 項里程碑
            </p>
          </div>
        </button>
      </div>

      {/* 營養與偏好設定 */}
      <div>
        <h3 className="text-sm font-bold text-slate-600 px-1 mb-2 tracking-tight">訓練與營養設定</h3>

        <div className="bg-white rounded-[28px] border border-black/5 shadow-sm overflow-hidden divide-y divide-slate-100">
          {/* 1. 每日營養目標與 TDEE（統一入口） */}
          <div
            onClick={() => context?.openNutritionModal()}
            className="p-4.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-xl bg-[#CCFF00]/25 flex items-center justify-center text-[#3F6212] shrink-0">
                <Utensils className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">
                  每日營養與熱量目標
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5 leading-snug">
                  {calculatedCalories} 千卡 · 蛋白 {currentMacros.protein}g ({currentMacroPct.protein}%) · 碳水 {currentMacros.carbs}g ({currentMacroPct.carbs}%) · 脂肪 {currentMacros.fats}g ({currentMacroPct.fats}%)
                </p>
              </div>
            </div>

            <Edit3 className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0 transition-colors" />
          </div>

          {/* 2. 身體數據與 TDEE 試算（同一個統一設定表單） */}
          <div
            onClick={() => context?.openNutritionModal()}
            className="p-4.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#CCFF00]/25 flex items-center justify-center text-[#3F6212] shrink-0">
                <Calculator className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">
                  更新體重與 TDEE 參數
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  目前 {latestMetric.weight || 75} kg · 目標 {globalGoal.targetWeight || latestMetric.weight || 75} kg
                </p>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 3. 重量單位 */}
          <div className="p-4.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                <Scale className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">重量單位</h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {weightUnit.toLowerCase() === 'kg' ? '公斤 (kg)' : '磅 (lb)'}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-full p-0.5 flex items-center bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => handleUnitToggle('kg')}
                className={`text-xs font-black py-1.5 px-4 rounded-full transition-all cursor-pointer ${
                  weightUnit.toLowerCase() === 'kg'
                    ? 'bg-[#CCFF00] text-black shadow-2xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                kg
              </button>
              <button
                type="button"
                onClick={() => handleUnitToggle('lb')}
                className={`text-xs font-black py-1.5 px-4 rounded-full transition-all cursor-pointer ${
                  weightUnit.toLowerCase() === 'lb'
                    ? 'bg-[#CCFF00] text-black shadow-2xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                lb
              </button>
            </div>
          </div>

          {/* 4. IronLog 教練語氣 */}
          <div className="p-4.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                <UserCheck className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">教練對話語氣</h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">{coachTone}</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-full p-0.5 flex items-center bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => handleToneToggle('港式教練')}
                className={`text-xs font-black py-1.5 px-3 rounded-full transition-all cursor-pointer ${
                  coachTone === '港式教練'
                    ? 'bg-[#CCFF00] text-black shadow-2xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                港式
              </button>
              <button
                type="button"
                onClick={() => handleToneToggle('台式教練')}
                className={`text-xs font-black py-1.5 px-3 rounded-full transition-all cursor-pointer ${
                  coachTone === '台式教練'
                    ? 'bg-[#CCFF00] text-black shadow-2xs'
                    : 'text-slate-600 hover:text-black'
                }`}
              >
                台式
              </button>
            </div>
          </div>

          {/* 5. 介面語言 */}
          <div
            onClick={() => setShowLanguageModal(true)}
            className="p-4.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                <Globe className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">顯示語言</h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">{language}</p>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>
        </div>
      </div>

      {/* 資料管理與條款 */}
      <div>
        <h3 className="text-sm font-bold text-slate-600 px-1 mb-2 tracking-tight">資料與隱私</h3>
        <div className="bg-white rounded-[28px] border border-black/5 shadow-sm overflow-hidden divide-y divide-slate-100">
          {/* 匯出資料 */}
          <div
            onClick={handleExportData}
            className="p-4.5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-[#CCFF00]/25 flex items-center justify-center text-[#3F6212] shrink-0">
                <Download className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-[15px] font-bold text-slate-900 leading-tight">
                    匯出本機資料備份
                  </h4>
                  {!entitlement.isPro && (
                    <span className="text-[10px] font-black text-black bg-[#CCFF00] px-2 py-0.5 rounded-full flex items-center gap-0.5 border border-black/10">
                      <Lock className="w-2.5 h-2.5 stroke-[2.5]" /> Pro
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  下載完整訓練紀錄、課表與飲食日誌（JSON）
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 條款政策 */}
          <div
            onClick={() => setShowLegalModal(true)}
            className="p-4.5 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                <FileText className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-slate-900 leading-tight">
                  服務條款與隱私權政策
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  本機儲存說明、AI 資料使用與 App Store 訂閱條款
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors" />
          </div>

          {/* 清除資料 */}
          <div
            onClick={() => setClearConfirmStep(1)}
            className="p-4.5 flex items-center justify-between cursor-pointer hover:bg-rose-50/40 transition-colors group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-4.5 h-4.5 stroke-[2]" />
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-rose-600 leading-tight">
                  清除所有本機資料
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  重設此裝置上的訓練紀錄、課表與身體數據
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-rose-400 shrink-0 transition-colors" />
          </div>
        </div>
      </div>

      {/* 隱藏的檔案上傳 input */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleAvatarUpload}
      />

      {/* ================= MODALS ================= */}

      {/* 1. 編輯本機個人檔案 Modal */}
      <AnimatePresence>
        {showEditProfileModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
            onClick={() => setShowEditProfileModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[32px] p-6 max-w-sm w-full shadow-2xl space-y-5 relative"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-black text-slate-900">編輯本機個人檔案</h3>
                  <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                    僅儲存於本機裝置，不建立雲端帳號
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  aria-label="關閉"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-2.5">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-20 h-20 rounded-full bg-[#CCFF00]/20 flex items-center justify-center text-[#3F6212] cursor-pointer overflow-hidden border-2 border-[#3F6212]/25 group"
                >
                  {profileImage ? (
                    <img src={profileImage} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-9 h-9" />
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-6 h-6 text-white" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold text-[#3F6212] hover:underline cursor-pointer"
                >
                  更換頭像照片
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    顯示暱稱
                  </label>
                  <input
                    type="text"
                    value={editNameInput}
                    onChange={(e) => setEditNameInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-black"
                    placeholder="請輸入暱稱"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    聯絡 Email（選填，僅供備份標註）
                  </label>
                  <input
                    type="email"
                    value={editEmailInput}
                    onChange={(e) => setEditEmailInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-black"
                    placeholder="name@example.com"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="flex-1 py-3 bg-[#CCFF00] text-black rounded-2xl font-black text-sm hover:bg-[#b8e600] transition-colors shadow-sm cursor-pointer"
                >
                  儲存
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. 語言選擇 Modal */}
      <AnimatePresence>
        {showLanguageModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
            onClick={() => setShowLanguageModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[32px] p-6 max-w-sm w-full shadow-2xl space-y-4 relative"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-slate-900">顯示語言</h3>
                <button
                  type="button"
                  onClick={() => setShowLanguageModal(false)}
                  aria-label="關閉"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  { label: '繁體中文（目前完整支援）', val: '繁體中文', available: true },
                  { label: 'English（規劃中）', val: 'English', available: false },
                  { label: '日本語（規劃中）', val: '日本語', available: false }
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    disabled={!item.available}
                    onClick={() => handleSelectLanguage(item.val)}
                    className={`w-full p-3.5 rounded-2xl text-left font-bold text-sm flex items-center justify-between border transition-all ${
                      language === item.val
                        ? 'border-[#3F6212]/40 bg-[#CCFF00]/20 text-black'
                        : item.available
                        ? 'border-slate-100 hover:bg-slate-50 text-slate-800 cursor-pointer'
                        : 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>{item.label}</span>
                    {language === item.val && (
                      <Check className="w-5 h-5 text-[#3F6212] stroke-[2.5]" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. 服務條款與隱私權政策 Modal */}
      <AnimatePresence>
        {showLegalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
            onClick={() => setShowLegalModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[32px] p-6 max-w-sm w-full max-h-[82vh] overflow-y-auto space-y-4 relative"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-slate-900">服務條款與隱私權政策</h3>
                <button
                  type="button"
                  onClick={() => setShowLegalModal(false)}
                  aria-label="關閉"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="text-xs text-slate-600 leading-relaxed space-y-3">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">1. 本機儲存與資料主控權</p>
                  <p>
                    IronLog Pro 採本機優先架構，您的訓練紀錄、自訂課表、體重指標、飲食日誌與個人檔案皆儲存於此裝置的本機空間中，目前不提供雲端帳號與跨裝置同步。換機或移除 App 前，建議先透過「匯出本機資料備份」留存 JSON 檔案。
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900">2. AI 功能資料傳輸說明</p>
                  <p>
                    僅在您主動使用「IronLog 教練」、「AI 飲食拍照辨識」或「AI 飲食建議」時，系統會將您當次輸入的訊息、照片與基本身體目標（身高、體重、年齡、性別與體態目標）透過加密連線傳送至後端 AI 服務（Google Gemini）以產生即時回應。我們不會在未經操作下背景上傳您的訓練歷史。
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900">3. App Store 訂閱與取消條款</p>
                  <p>
                    IronLog Pro 訂閱方案由 Apple App Store 處理付款與續訂。確認購買後將由您的 Apple ID 扣款，並於當期結束前 24 小時自動續訂。您隨時可至 iOS「設定 → Apple ID → 訂閱項目」管理或取消訂閱。為確保服務穩定，AI 功能設有每日合理使用額度保護。
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900">4. 健康與運動免責聲明</p>
                  <p>
                    本 App 提供之訓練動作示範、TDEE 熱量試算、巨量營養素建議與 AI 教練回覆皆僅供一般健身參考，不構成醫療診斷、營養治療或復健處方。進行負重訓練前請評估自身健康狀況，如有不適請立即停止並諮詢專業醫師。
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLegalModal(false)}
                className="w-full py-3.5 bg-slate-900 hover:bg-black text-white rounded-2xl text-xs font-bold cursor-pointer"
              >
                我知道了
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. 清除本機資料兩步驟確認 Modal（取代原生 window.confirm） */}
      <AnimatePresence>
        {clearConfirmStep > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-5 backdrop-blur-sm"
            onClick={() => setClearConfirmStep(0)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>

              {clearConfirmStep === 1 ? (
                <>
                  <h3 className="text-base font-black text-slate-900">確定要清除所有本機資料？</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    此操作將永久移除裝置上所有訓練紀錄、自訂課表、飲食日誌與身體數據，且無法復原。
                  </p>
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setClearConfirmStep(0)}
                      className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => setClearConfirmStep(2)}
                      className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs cursor-pointer"
                    >
                      繼續清除
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-base font-black text-rose-600">最後確認</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    清除後將立即重新載入並回到初始狀態，請確認已不需要保留目前紀錄。
                  </p>
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setClearConfirmStep(0)}
                      className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                    >
                      返回保留
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClearCache}
                      className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs cursor-pointer"
                    >
                      永久清除
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 共用 IronLog Pro Paywall */}
      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle={paywallFeature.title}
        featureDescription={paywallFeature.desc}
      />
    </div>
  );
};
