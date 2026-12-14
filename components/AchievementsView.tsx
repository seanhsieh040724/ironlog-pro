import React, { useState, useMemo, useContext, useEffect } from 'react';
import { AppContext } from '../App';
import { 
  ArrowLeft, Search, X, Trophy, Swords, Zap, Check, ChevronRight, 
  Sparkles, CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  AchievementProgress, 
  AchievementCategory, 
  CATEGORY_LABELS, 
  RARITY_CONFIG,
  evaluateAllAchievements, 
  calculateUserLevel,
} from '../utils/achievements';
import { triggerHapticSuccess } from '../utils/feedback';
import { RankTierEmblem, AchievementMedal, getIconForAchievement, ACHIEVEMENT_VISUAL_THEMES } from './AchievementBadges';

interface AchievementsViewProps {
  onBack?: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({ onBack }) => {
  const context = useContext(AppContext);
  const history = context?.history || [];

  // 1. 核心成就狀態計算 (嚴格沿用既有評估引擎，零修改運算邏輯)
  const { 
    progressList, 
    unlockedList, 
    inProgressList, 
    lockedList, 
    nextRecommended, 
    recentlyUnlocked 
  } = useMemo(() => {
    return evaluateAllAchievements(history);
  }, [history]);

  // 2. 等級與經驗值計算 (嚴格沿用既有升級公式)
  const userLevel = useMemo(() => {
    return calculateUserLevel(history, unlockedList);
  }, [history, unlockedList]);

  // 升級動畫機制 (僅在實際等級提升時觸發，避免重整重複彈出，無音訊干擾)
  const [levelUpData, setLevelUpData] = useState<{
    oldLevel: number;
    newLevel: number;
    newTitle: string;
    levelFormatted: string;
  } | null>(null);

  useEffect(() => {
    const savedLevelStr = localStorage.getItem('ironlog_last_seen_level');
    if (!savedLevelStr) {
      localStorage.setItem('ironlog_last_seen_level', String(userLevel.level));
      return;
    }

    const prevLevel = parseInt(savedLevelStr, 10);
    if (!isNaN(prevLevel) && userLevel.level > prevLevel) {
      setLevelUpData({
        oldLevel: prevLevel,
        newLevel: userLevel.level,
        newTitle: userLevel.title,
        levelFormatted: userLevel.levelFormatted,
      });
      triggerHapticSuccess();
    }
  }, [userLevel.level, userLevel.title, userLevel.levelFormatted]);

  const handleDismissLevelUp = () => {
    if (levelUpData) {
      localStorage.setItem('ironlog_last_seen_level', String(levelUpData.newLevel));
      setLevelUpData(null);
    }
  };

  // 5. 篩選與搜尋狀態
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'unlocked' | 'in_progress' | 'locked'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectingItem, setInspectingItem] = useState<AchievementProgress | null>(null);

  // 6. 篩選後的成就列表
  const filteredAchievements = useMemo(() => {
    return progressList.filter(item => {
      if (selectedCategory !== 'all' && item.definition.category !== selectedCategory) {
        return false;
      }
      if (selectedStatus === 'unlocked' && !item.unlocked) return false;
      if (selectedStatus === 'in_progress' && (item.unlocked || item.progressPercent === 0)) return false;
      if (selectedStatus === 'locked' && (item.unlocked || item.progressPercent > 0)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = item.definition.title.toLowerCase().includes(q);
        const descMatch = item.definition.description.toLowerCase().includes(q);
        const subMatch = item.definition.subtitle.toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !subMatch) return false;
      }

      return true;
    });
  }, [progressList, selectedCategory, selectedStatus, searchQuery]);

  return (
    <div
      className="-mx-4 sm:-mx-5 -mt-3 pt-4 px-4 sm:px-5 min-h-[100dvh] bg-white space-y-5 pb-28 text-slate-900 overflow-x-hidden selection:bg-[#CCFF00] selection:text-black rounded-t-[28px]"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang TC", sans-serif' }}
    >
      
      {/* ─────────────────────────────────────────────────────────
          I. 頂部導航列 (Top Bar Contract: 返回、簡練標題、已解鎖計數)
         ───────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between pt-1 pb-1">
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={onBack}
              className="w-11 h-11 rounded-2xl bg-[#F5F5F7] border border-black/5 flex items-center justify-center text-slate-700 active:scale-95"
              aria-label="返回上一頁"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-black flex items-center gap-2">
              <span>等級與成就殿堂</span>
            </h1>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              記錄每一次完成組數，累積經驗值升級稱號
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#F5F5F7] border border-black/5 rounded-2xl shrink-0">
          <Trophy className="w-4 h-4 text-black" />
          <span className="text-xs font-black text-black tabular-nums">
            {unlockedList.length} <span className="text-slate-500 font-medium">/ {progressList.length}</span>
          </span>
        </div>
      </div>

      {/* 經驗值與等級規則說明卡片 */}
      <div className="bg-[#F5F5F7] rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-black text-black">
          <Zap className="w-4 h-4" />
          <span>等級與經驗值（XP）計算方式</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-white rounded-xl py-2 px-1.5">
            <div className="text-xs font-black text-black">+50 XP</div>
            <div className="text-[10px] text-slate-500 mt-0.5">每場完成訓練</div>
          </div>
          <div className="bg-white rounded-xl py-2 px-1.5">
            <div className="text-xs font-black text-black">+2 XP</div>
            <div className="text-[10px] text-slate-500 mt-0.5">每組完成動作</div>
          </div>
          <div className="bg-white rounded-xl py-2 px-1.5">
            <div className="text-xs font-black text-black">額外 XP</div>
            <div className="text-[10px] text-slate-500 mt-0.5">解鎖成就勳章</div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────
          II. 玩家等級主視覺面板 (Hero Warrior Progression Panel)
         ───────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-[28px] px-1 py-2 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[44px] leading-none tracking-tight text-black">
            {userLevel.levelFormatted}
          </div>
          <div className="text-[22px] text-black mt-2">
            {userLevel.title}
          </div>
        </div>
        <RankTierEmblem level={userLevel.level} size="lg" />
      </div>

      {/* ─────────────────────────────────────────────────────────
          IV. 戰役懸賞任務面板 (Tactical Bounty Quest Contract)
         ───────────────────────────────────────────────────────── */}
      {nextRecommended && (
        <div className="relative overflow-hidden bg-[#F5F5F7] rounded-[28px] p-5">
          {/* 金色委託背景氛圍 */}
          <div className="absolute top-0 right-0 w-40 h-40 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-3.5">
            {/* 懸賞令標頭 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center border border-amber-400/30">
                  <Swords className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-black text-amber-300 tracking-wider uppercase">
                  戰役懸賞合約 · 即將達成
                </span>
              </div>
              <span className="text-[10px] font-black text-black bg-amber-400 px-2 py-0.5 rounded-full uppercase tracking-wider">
                BOUNTY
              </span>
            </div>

            {/* 懸賞互動卡片 */}
            <div 
              onClick={() => setInspectingItem(nextRecommended)}
              className="flex items-center justify-between p-3.5 bg-white active:scale-[0.99] rounded-2xl cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {/* 懸賞成就的專屬實體徽章 */}
                <AchievementMedal
                  achievementId={nextRecommended.definition.id}
                  category={nextRecommended.definition.category}
                  rarity={nextRecommended.definition.rarity}
                  unlocked={false}
                  size="md"
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-black text-black truncate">
                      {nextRecommended.definition.title}
                    </h4>
                    <span className="text-[9px] font-bold text-amber-300 px-1.5 py-0.5 rounded bg-amber-400/15 border border-amber-400/30 shrink-0">
                      {CATEGORY_LABELS[nextRecommended.definition.category]}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                    {nextRecommended.definition.subtitle}
                  </p>

                  {/* 懸賞進度條 */}
                  <div className="flex items-center gap-2 mt-2">
                    <div className="w-28 h-1.5 bg-black/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-amber-400 to-[#CCFF00] rounded-full" 
                        style={{ width: `${nextRecommended.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-amber-300 tabular-nums font-mono">
                      {nextRecommended.currentValue}/{nextRecommended.targetValue} {nextRecommended.definition.unit} ({nextRecommended.progressPercent}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-2">
                <span className="text-xs font-black text-amber-300 bg-amber-400/10 px-2.5 py-1.5 rounded-xl border border-amber-400/30 tabular-nums font-mono">
                  +{nextRecommended.definition.xp} XP
                </span>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────
          V. 成就勳章典藏庫 (Collectible Medal Vault)
         ───────────────────────────────────────────────────────── */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base font-black text-black flex items-center gap-2">
            <span>榮譽獎章典藏庫</span>
            <span className="text-xs font-bold text-slate-400 font-mono">({filteredAchievements.length})</span>
          </h3>
        </div>

        {/* 搜尋欄位 (曜石深碳灰) */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋成就名稱、條件或關鍵字..."
            className="w-full pl-10 pr-9 py-2.5 bg-[#F5F5F7] border border-black/5 rounded-2xl text-xs font-medium text-black placeholder-slate-400 focus:outline-none focus:border-black/20"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 狀態切換按鈕組 (Segmented Controls) */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F5F5F7] rounded-2xl">
          <button
            onClick={() => setSelectedStatus('all')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              selectedStatus === 'all' 
                ? 'bg-white text-black shadow-sm' 
                : 'text-slate-500'
            }`}
          >
            全部 ({progressList.length})
          </button>
          <button
            onClick={() => setSelectedStatus('unlocked')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              selectedStatus === 'unlocked' 
                ? 'bg-white text-black shadow-sm' 
                : 'text-slate-500'
            }`}
          >
            已解鎖 ({unlockedList.length})
          </button>
          <button
            onClick={() => setSelectedStatus('in_progress')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              selectedStatus === 'in_progress' 
                ? 'bg-white text-black shadow-sm' 
                : 'text-slate-500'
            }`}
          >
            進行中 ({inProgressList.length})
          </button>
          <button
            onClick={() => setSelectedStatus('locked')}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              selectedStatus === 'locked' 
                ? 'bg-white text-black shadow-sm' 
                : 'text-slate-500'
            }`}
          >
            未解鎖 ({lockedList.length})
          </button>
        </div>

        {/* 類別水平切換標籤 */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-[#CCFF00] text-black shadow-sm font-black'
                : 'bg-[#F5F5F7] border border-black/5 text-slate-500'
            }`}
          >
            全部分類
          </button>
          {(Object.keys(CATEGORY_LABELS) as AchievementCategory[]).map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#CCFF00] text-black shadow-sm font-black'
                  : 'bg-[#F5F5F7] border border-black/5 text-slate-500'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* 成就列表卡片清單 (具備獨立徽章與清楚層級) */}
        {filteredAchievements.length === 0 ? (
          <div className="p-10 text-center bg-[#F5F5F7] rounded-[28px] text-slate-400">
            <Trophy className="w-10 h-10 mx-auto mb-2 text-slate-400 stroke-[1.5]" />
            <p className="text-sm font-bold text-black">查無符合條件的成就勳章</p>
            <p className="text-xs text-slate-500 mt-1">請嘗試變更搜尋關鍵字或切換狀態篩選</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAchievements.map(item => {
              const { definition, unlocked, currentValue, targetValue, progressPercent } = item;
              const rarityConfig = RARITY_CONFIG[definition.rarity];

              return (
                <div
                  key={definition.id}
                  onClick={() => setInspectingItem(item)}
                  className={`p-4 rounded-[26px] border transition-all cursor-pointer flex items-center justify-between min-h-[92px] ${
                    unlocked
                      ? 'bg-white border-black/8'
                      : 'bg-[#F5F5F7] border-black/5'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1 mr-3">
                    {/* 獨立實體雕刻勳章 (26 項成就專屬圖案) */}
                    <AchievementMedal 
                      achievementId={definition.id}
                      category={definition.category}
                      rarity={definition.rarity}
                      unlocked={unlocked}
                      size="md"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-black truncate text-black">
                          {definition.title}
                        </h4>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${rarityConfig.badgeBg}`}>
                          {rarityConfig.label}
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                        {definition.subtitle}
                      </p>

                      {/* 進度顯示條或解鎖完成標記 */}
                      <div className="mt-2">
                        {unlocked ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#3F6212]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>已解鎖勳章</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-black/10 rounded-full overflow-hidden max-w-[120px]">
                              <div 
                                className="h-full bg-gradient-to-r from-slate-400 to-[#CCFF00] rounded-full" 
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono font-medium text-slate-400 tabular-nums">
                              {currentValue}/{targetValue} {definition.unit} ({progressPercent}%)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
                    <span className="text-xs font-bold text-[#3F6212] bg-[#CCFF00]/40 px-2 py-1 rounded-xl tabular-nums">
                      +{definition.xp}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────
          VI. 勳章詳細檢視彈窗 (Medal Inspection Modal)
         ───────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {inspectingItem && (
          <AchievementDetailModal
            item={inspectingItem}
            onClose={() => setInspectingItem(null)}
          />
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────
          VII. LEVEL UP 升級全螢幕動態彈窗 (Level-Up Modal)
         ───────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {levelUpData && (
          <LevelUpCelebrationModal
            levelData={levelUpData}
            onClose={handleDismissLevelUp}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * 勳章詳細檢視彈窗 (Inspection Modal)
 */
interface AchievementDetailModalProps {
  item: AchievementProgress;
  onClose: () => void;
}

const AchievementDetailModal: React.FC<AchievementDetailModalProps> = ({ item, onClose }) => {
  const { definition, unlocked, currentValue, targetValue, progressPercent, unlockedAt } = item;
  const rarityConfig = RARITY_CONFIG[definition.rarity];

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        className="w-full max-w-sm bg-white text-black rounded-[36px] border border-black/10 overflow-hidden shadow-2xl flex flex-col p-6 space-y-5"
      >
        {/* 頂部類別與關閉按鈕 */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${rarityConfig.badgeBg}`}>
              {rarityConfig.label} · {CATEGORY_LABELS[definition.category]}
            </span>
            {ACHIEVEMENT_VISUAL_THEMES[definition.id]?.themeTitle && (
              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10 tracking-wider">
                {ACHIEVEMENT_VISUAL_THEMES[definition.id].themeTitle}
              </span>
            )}
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center text-slate-700"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 勳章主視覺 (大型 84px 實體雕刻) */}
        <div className="flex flex-col items-center text-center space-y-3 pt-1">
          <AchievementMedal
            achievementId={definition.id}
            category={definition.category}
            rarity={definition.rarity}
            unlocked={unlocked}
            size="lg"
          />

          <div>
            <h3 className="text-xl font-black text-black">
              {definition.title}
            </h3>
            <p className="text-xs text-slate-400 font-bold mt-0.5">
              {definition.subtitle}
            </p>
          </div>
        </div>

        {/* 達成條件與進度說明 */}
        <div className="bg-[#F5F5F7] rounded-2xl p-4 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed font-medium">
            {definition.description}
          </p>

          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-400">達成進度</span>
              <span className="text-black font-mono tabular-nums">
                {currentValue} / {targetValue} {definition.unit} ({progressPercent}%)
              </span>
            </div>
            <div className="h-2 w-full bg-black/10 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full ${unlocked ? 'bg-[#CCFF00]' : 'bg-gradient-to-r from-slate-400 to-[#CCFF00]'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* 激勵座右銘 */}
        {definition.quote && (
          <div className="text-center px-2">
            <p className="text-[11px] italic font-medium text-slate-400">
              "{definition.quote}"
            </p>
          </div>
        )}

        {/* 獎勵與解鎖狀態 */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[#CCFF00]">
            <Zap className="w-4 h-4 fill-[#CCFF00]" />
            <span className="text-xs font-black font-mono">
              +{definition.xp} XP
            </span>
          </div>

          <div className="text-right text-[11px]">
            {unlocked ? (
              <span className="text-[#CCFF00] font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                {unlockedAt ? `解鎖於 ${new Date(unlockedAt).toLocaleDateString()}` : '已解鎖'}
              </span>
            ) : (
              <span className="text-slate-500 font-medium">
                尚未解鎖
              </span>
            )}
          </div>
        </div>

        {/* 底部關閉按鈕 */}
        <button
          onClick={onClose}
          className="w-full py-3 bg-[#CCFF00] text-black rounded-2xl font-black text-xs uppercase tracking-wider hover:bg-[#b8e600] active:scale-[0.98] transition-all shadow-md shadow-[#CCFF00]/20"
        >
          關閉
        </button>
      </motion.div>
    </div>
  );
};

/**
 * 升級祝賀彈窗 (Level-Up Celebration Modal)
 * 不主動播放媒體音訊，不干擾外部播放器
 */
interface LevelUpCelebrationModalProps {
  levelData: {
    oldLevel: number;
    newLevel: number;
    newTitle: string;
    levelFormatted: string;
  };
  onClose: () => void;
}

const LevelUpCelebrationModal: React.FC<LevelUpCelebrationModalProps> = ({ levelData, onClose }) => {
  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center p-4 bg-black/85 backdrop-blur-lg">
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 20 }}
        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        className="w-full max-w-sm bg-white text-black rounded-[40px] border border-black/10 overflow-hidden shadow-2xl flex flex-col items-center text-center p-7 space-y-6 relative"
      >
        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFF00] text-black font-black text-[11px] tracking-widest uppercase shadow-md">
            <Sparkles className="w-3.5 h-3.5 fill-black" />
            <span>LEVEL UP! 力量段位晉升</span>
          </div>

          {/* 升級段位徽章 */}
          <div className="relative my-3 flex justify-center">
            <RankTierEmblem level={levelData.newLevel} size="lg" />
          </div>

          <div>
            <div className="text-4xl tracking-tight text-black">
              {levelData.levelFormatted}
            </div>
            <h2 className="text-2xl text-black tracking-tight mt-1">
              {levelData.newTitle}
            </h2>
          </div>
        </div>

        <button
          onClick={onClose}
          className="relative z-10 w-full py-3.5 bg-[#CCFF00] text-black font-black rounded-2xl text-xs uppercase tracking-widest hover:bg-[#b8e600] active:scale-[0.98] transition-all shadow-lg shadow-[#CCFF00]/30"
        >
          收下榮耀 · 繼續戰鬥
        </button>
      </motion.div>
    </div>
  );
};
