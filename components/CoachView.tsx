import React, { useContext, useState, useEffect, useRef } from 'react';
import { AppContext } from '../App';
import { BodyMetric, RoutineTemplate, UserGoal } from '../types';
import {
  chatWithCoach,
  extractRoutineFromCoachText,
  normalizeMarkdownBold
} from '../services/aiService';
import { useEntitlement } from '../services/storeKitBridge';
import { ProPaywall } from './ProPaywall';
import {
  Send,
  Sparkles,
  Trash2,
  Copy,
  Check,
  Lock,
  RotateCcw,
  ChevronLeft,
  BookmarkPlus,
  Play,
  ShieldCheck,
  Dumbbell
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Markdown from 'react-markdown';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

interface CoachViewProps {
  onBack?: () => void;
}

const MUSCLE_LABEL_MAP: Record<string, string> = {
  chest: '胸部',
  back: '背部',
  shoulders: '肩部',
  quads: '腿部',
  arms: '手臂',
  core: '核心',
};

const markdownComponents = {
  h1: ({ children }: any) => (
    <h1 className="text-base sm:text-lg font-black text-slate-900 mt-3.5 mb-1.5 first:mt-0 tracking-tight">
      {children}
    </h1>
  ),
  h2: ({ children }: any) => (
    <h2 className="text-sm sm:text-base font-black text-slate-900 mt-3 mb-1 first:mt-0 tracking-tight">
      {children}
    </h2>
  ),
  h3: ({ children }: any) => (
    <h3 className="text-sm font-bold text-slate-900 mt-2 mb-1 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }: any) => (
    <p className="text-slate-800 text-sm leading-relaxed mb-2.5 last:mb-0">
      {children}
    </p>
  ),
  strong: ({ children }: any) => (
    <strong className="font-bold text-slate-950">
      {children}
    </strong>
  ),
  ul: ({ children }: any) => (
    <ul className="my-2 space-y-1.5 pl-4 list-disc marker:text-[#3F6212] text-sm text-slate-800">
      {children}
    </ul>
  ),
  ol: ({ children }: any) => (
    <ol className="my-2 space-y-1.5 pl-4 list-decimal marker:text-slate-500 marker:font-bold text-sm text-slate-800">
      {children}
    </ol>
  ),
  li: ({ children }: any) => (
    <li className="leading-relaxed">
      {children}
    </li>
  ),
  blockquote: ({ children }: any) => (
    <blockquote className="border-l-2 border-[#3F6212] pl-3 my-2 text-slate-600 bg-slate-50/80 py-1.5 rounded-r-lg">
      {children}
    </blockquote>
  ),
  table: ({ children }: any) => (
    <div className="overflow-x-auto my-3 rounded-xl border border-slate-200">
      <table className="w-full text-xs text-left border-collapse">
        {children}
      </table>
    </div>
  ),
  th: ({ children }: any) => (
    <th className="bg-slate-100 font-bold text-slate-900 px-3 py-1.5 border-b border-slate-200">
      {children}
    </th>
  ),
  td: ({ children }: any) => (
    <td className="px-3 py-1.5 border-b border-slate-100 text-slate-700">
      {children}
    </td>
  ),
  code: ({ children, inline }: any) => (
    inline ? (
      <code className="bg-slate-100 text-slate-900 px-1 py-0.5 rounded text-xs font-mono font-bold">
        {children}
      </code>
    ) : (
      <pre className="bg-slate-900 text-slate-100 p-3 rounded-xl overflow-x-auto my-2 text-xs font-mono">
        <code>{children}</code>
      </pre>
    )
  ),
};

export const CoachView: React.FC<CoachViewProps> = ({ onBack }) => {
  const context = useContext(AppContext);
  const entitlement = useEntitlement();
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const bodyMetrics = context?.bodyMetrics || [];
  const goal: UserGoal = context?.goal || {
    type: 'maintain',
    targetWeight: 0,
    startWeight: 0,
    activityLevel: 1.55
  };
  const latest: BodyMetric = bodyMetrics[0] || {
    id: '',
    date: Date.now(),
    weight: 75,
    height: 178,
    age: 26,
    gender: 'male'
  };

  // 與「我的」頁面同步語氣設定（港式教練 / 台式教練）
  const [coachTone, setCoachTone] = useState<'台式教練' | '港式教練'>(() => {
    const saved = localStorage.getItem('ironlog_coach_tone');
    return saved === '港式教練' ? '港式教練' : '台式教練';
  });

  // 新手安全模式切換：自動在提問中注入安全與低風險動作原則
  const [beginnerMode, setBeginnerMode] = useState<boolean>(() => {
    return localStorage.getItem('ironlog_coach_beginner_mode') === '1';
  });

  const [inputMessage, setInputMessage] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [savedRoutineMsgIds, setSavedRoutineMsgIds] = useState<Record<string, boolean>>({});
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showPaywall, setShowPaywall] = useState<boolean>(false);

  const handleToggleTone = (nextTone: '台式教練' | '港式教練') => {
    setCoachTone(nextTone);
    localStorage.setItem('ironlog_coach_tone', nextTone);
    context?.showToast(`已切換為${nextTone}`, 'info');
  };

  const handleToggleBeginnerMode = () => {
    const next = !beginnerMode;
    setBeginnerMode(next);
    localStorage.setItem('ironlog_coach_beginner_mode', next ? '1' : '0');
    context?.showToast(
      next ? '已開啟新手安全模式（優先安排穩定低風險動作）' : '已切換為一般訓練模式',
      'info'
    );
  };

  useEffect(() => {
    if (entitlement.isPro) {
      setShowPaywall(false);
    }
  }, [entitlement.isPro]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('ironlog_coach_chat_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // ignore invalid stored chat
      }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('ironlog_coach_chat_history', JSON.stringify(messages));
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isTyping) return;

    if (!entitlement.isPro) {
      setShowPaywall(true);
      return;
    }

    const trimmed = textToSend.trim();
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text: trimmed,
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    const ERROR_PHRASES = [
      '正在跑步機上狂奔',
      '連線繁忙',
      '無法回應',
      '請檢查網路',
      '暫時無法使用',
      '操作過於頻繁',
      '已達今日合理使用額度上限'
    ];

    const validHistory = messages.filter(
      (m) => !ERROR_PHRASES.some((phrase) => m.text.includes(phrase))
    );

    const promptForModel = beginnerMode
      ? `【新手安全模式】${trimmed}`
      : trimmed;

    const cleanHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const msg of [...validHistory, { ...userMsg, text: promptForModel }]) {
      if (cleanHistory.length === 0 && msg.role === 'model') {
        continue;
      }
      const last = cleanHistory[cleanHistory.length - 1];
      if (last && last.role === msg.role) {
        last.parts[0].text += `\n${msg.text}`;
      } else {
        cleanHistory.push({
          role: msg.role,
          parts: [{ text: msg.text }]
        });
      }
    }

    try {
      const toneParam = coachTone === '港式教練' ? 'hongkong' : 'taiwanese';
      const aiResponseText = await chatWithCoach(cleanHistory, latest, goal, toneParam);

      const modelMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'model',
        text: aiResponseText,
        timestamp: Date.now()
      };

      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      console.error(err);
      const errorMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'model',
        text: 'IronLog 教練目前連線繁忙，暫時無法回應，請確認網路連線並稍候再試。',
        timestamp: Date.now()
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleApplyRoutineToTemplates = (
    messageId: string,
    routineDraft: Omit<RoutineTemplate, 'id'>
  ) => {
    if (!context?.setCustomRoutines) return;
    const newRoutine: RoutineTemplate = {
      id: `ai-routine-${Date.now()}`,
      name: routineDraft.name,
      exercises: routineDraft.exercises.map((ex, idx) => ({
        ...ex,
        id: `ai-ex-${Date.now()}-${idx}`
      }))
    };
    context.setCustomRoutines((prev) => [newRoutine, ...prev]);
    setSavedRoutineMsgIds((prev) => ({ ...prev, [messageId]: true }));
    context.showToast(`已將「${routineDraft.name}」加入課表`, 'success');
  };

  const handleStartGeneratedRoutine = (routineDraft: Omit<RoutineTemplate, 'id'>) => {
    if (!context?.startRoutineWorkout) return;
    const template: RoutineTemplate = {
      id: `ai-start-${Date.now()}`,
      name: routineDraft.name,
      exercises: routineDraft.exercises.map((ex, idx) => ({
        ...ex,
        id: `ai-start-ex-${Date.now()}-${idx}`
      }))
    };
    context.startRoutineWorkout(template);
  };

  const handleCopyMessage = (id: string, text: string) => {
    const { cleanText } = extractRoutineFromCoachText(text);
    navigator.clipboard.writeText(cleanText);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleClearChat = () => {
    setMessages([]);
    localStorage.removeItem('ironlog_coach_chat_history');
    setShowClearConfirm(false);
  };

  const quickActions = [
    {
      icon: '🔰',
      label: '新手安全課表',
      prompt: '我是健身新手，請根據我的身體數據與目標，幫我生成一份 45 分鐘內可完成、動作安全好上手的今日全身入門課表（附建議重量、組數與次數）。'
    },
    {
      icon: '💪',
      label: '安排今日課表',
      prompt: '請根據我目前的身體數據與目標，幫我安排一份高效的今日訓練課表（包含熱身重點、正式組動作、建議重量、組數與次數）。'
    },
    {
      icon: '🥩',
      label: '今天吃什麼？',
      prompt: '請根據我的體態目標與每日熱量需求，推薦我今天健康又高蛋白的三餐與點心選擇（包含台灣超商或外食選項）。'
    },
    {
      icon: '🎯',
      label: '動作發力指導',
      prompt: '請為我提供重量訓練核心動作（如深蹲、硬舉、臥推、划船）的標準發力要領、常見代償錯誤與關節保護建議。'
    }
  ];

  return (
    <div className="flex flex-col h-[calc(100dvh-160px-env(safe-area-inset-bottom))] min-h-[520px] relative overflow-hidden bg-white rounded-[28px] border border-black/5 p-2.5 sm:p-3 shadow-xs">
      {/* 頂部標題列：含返回按鈕、標題、語氣即時切換與清除按鈕 */}
      <div className="flex items-center justify-between gap-2 px-1.5 py-2 border-b border-slate-100 flex-none">
        <div className="flex items-center gap-1.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="返回我的頁面"
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 hover:text-black hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base font-black text-slate-900 tracking-tight truncate">
              IronLog 教練
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* 港式 / 台式語氣切換膠囊 */}
          <div className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200/70">
            <button
              type="button"
              onClick={() => handleToggleTone('台式教練')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                coachTone === '台式教練'
                  ? 'bg-[#CCFF00] text-black shadow-2xs'
                  : 'text-slate-600 hover:text-black'
              }`}
            >
              台式
            </button>
            <button
              type="button"
              onClick={() => handleToggleTone('港式教練')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                coachTone === '港式教練'
                  ? 'bg-[#CCFF00] text-black shadow-2xs'
                  : 'text-slate-600 hover:text-black'
              }`}
            >
              港式
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (messages.length > 0) {
                setShowClearConfirm(true);
              }
            }}
            disabled={messages.length === 0}
            aria-label="清除聊天紀錄"
            title="清除聊天紀錄"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-20 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4 stroke-[1.8]" />
          </button>
        </div>
      </div>

      {/* 新手安全模式提示列 */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-50/90 border-b border-slate-100 flex-none">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <ShieldCheck className={`w-3.5 h-3.5 ${beginnerMode ? 'text-[#3F6212]' : 'text-slate-400'}`} />
          <span>{beginnerMode ? '新手安全模式：優先低風險動作與循序負重' : '一般模式：可開啟新手安全模式降低門檻'}</span>
        </div>
        <button
          type="button"
          onClick={handleToggleBeginnerMode}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all shrink-0 cursor-pointer ${
            beginnerMode
              ? 'bg-[#CCFF00] text-black border border-[#3F6212]/20'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-black'
          }`}
        >
          {beginnerMode ? '已開啟' : '開啟新手模式'}
        </button>
      </div>

      {/* 主內容區 */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-2 sm:px-3 py-4 space-y-6">
        {messages.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="h-full flex flex-col items-center justify-center text-center px-4 py-6 space-y-3"
          >
            <div className="w-16 h-16 rounded-full bg-[#CCFF00]/25 border border-[#3F6212]/20 flex items-center justify-center text-[#3F6212] shadow-2xs">
              <Dumbbell className="w-8 h-8 stroke-[2]" />
            </div>

            <div className="space-y-1.5 max-w-xs">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                IronLog 教練（{coachTone === '港式教練' ? '港式語氣' : '台式語氣'}）
              </h2>
              <p className="text-xs font-medium text-slate-500 leading-relaxed">
                可直接請我生成今日課表並一鍵套用開始訓練，或詢問動作技巧、增肌減脂與超商高蛋白搭配。
              </p>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6 pt-1">
            {messages.map((m) => {
              const isModel = m.role === 'model';
              const extracted = isModel
                ? extractRoutineFromCoachText(m.text)
                : { cleanText: m.text, routine: null };
              const renderedMarkdown = isModel
                ? normalizeMarkdownBold(extracted.cleanText)
                : m.text;
              const isSavedRoutine = Boolean(savedRoutineMsgIds[m.id]);

              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  className={`flex ${isModel ? 'justify-start' : 'justify-end'}`}
                >
                  {isModel ? (
                    <div className="flex gap-2.5 items-start max-w-[97%] sm:max-w-[92%] w-full">
                      <div className="w-7 h-7 rounded-full bg-[#CCFF00]/30 border border-[#3F6212]/20 flex items-center justify-center text-[#3F6212] shrink-0 mt-0.5">
                        <Dumbbell className="w-3.5 h-3.5 stroke-[2.2]" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="text-slate-800 text-sm leading-relaxed overflow-x-auto selection:bg-[#CCFF00] selection:text-black">
                          <Markdown components={markdownComponents}>{renderedMarkdown}</Markdown>
                        </div>

                        {/* AI 生成課表預覽卡：一鍵套用至課表 或 直接開始今日訓練 */}
                        {extracted.routine && (
                          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold text-[#3F6212] uppercase tracking-wider block">
                                  AI 建議課表
                                </span>
                                <h4 className="text-sm font-black text-slate-900 leading-snug">
                                  {extracted.routine.name}
                                </h4>
                              </div>
                              <span className="text-[11px] font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full shrink-0">
                                {extracted.routine.exercises.length} 個動作
                              </span>
                            </div>

                            <div className="divide-y divide-slate-200/70 bg-white rounded-xl border border-slate-200/70 px-3">
                              {extracted.routine.exercises.map((ex, idx) => (
                                <div key={idx} className="py-2 flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0 flex items-center gap-2">
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                                      {MUSCLE_LABEL_MAP[ex.muscleGroup] || '訓練'}
                                    </span>
                                    <span className="font-bold text-slate-900 truncate">
                                      {ex.name}
                                    </span>
                                  </div>
                                  <span className="text-[11px] font-semibold text-slate-600 shrink-0 tabular-nums">
                                    {ex.defaultSets} 組 × {ex.defaultReps} 次
                                    {ex.defaultWeight > 0 ? ` · ${ex.defaultWeight} kg` : ' · 自體'}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyRoutineToTemplates(m.id, extracted.routine!)
                                }
                                disabled={isSavedRoutine}
                                className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  isSavedRoutine
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                    : 'bg-white hover:bg-slate-100 text-slate-900 border border-slate-300'
                                }`}
                              >
                                {isSavedRoutine ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>已加入課表</span>
                                  </>
                                ) : (
                                  <>
                                    <BookmarkPlus className="w-3.5 h-3.5" />
                                    <span>套用至課表</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartGeneratedRoutine(extracted.routine!)}
                                className="py-2.5 px-3 rounded-xl bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>開始今日訓練</span>
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-slate-400 text-[10px] select-none">
                          <span>
                            {new Date(m.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>

                          {(m.text.includes('正在跑步機上狂奔') ||
                            m.text.includes('連線繁忙') ||
                            m.text.includes('稍候再試')) && (
                            <button
                              type="button"
                              onClick={() => {
                                const msgIndex = messages.findIndex((msg) => msg.id === m.id);
                                const prevUserMsg = [...messages.slice(0, msgIndex)]
                                  .reverse()
                                  .find((msg) => msg.role === 'user');
                                if (prevUserMsg) {
                                  setMessages((prev) => prev.filter((msg) => msg.id !== m.id));
                                  handleSendMessage(prevUserMsg.text);
                                }
                              }}
                              className="text-amber-700 hover:text-amber-900 bg-amber-50 px-2 py-0.5 rounded flex items-center gap-1 font-bold transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>重試</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyMessage(m.id, m.text)}
                            className="hover:text-slate-700 flex items-center gap-1 font-medium transition-colors cursor-pointer"
                          >
                            {copiedMessageId === m.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-600">已複製</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>複製建議</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-[82%] sm:max-w-[76%] rounded-[20px] rounded-br-xs bg-[#F4F4F6] border border-slate-200/50 text-slate-900 px-4 py-2.5 shadow-2xs">
                      <div className="text-sm font-medium leading-relaxed whitespace-pre-wrap break-words text-slate-900">
                        {m.text}
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium text-right mt-1 select-none">
                        {new Date(m.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}

            {isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-2.5 items-center justify-start"
              >
                <div className="w-7 h-7 rounded-full bg-[#CCFF00]/30 border border-[#3F6212]/20 flex items-center justify-center text-[#3F6212] shrink-0">
                  <Dumbbell className="w-3.5 h-3.5 stroke-[2.2]" />
                </div>
                <div className="flex items-center gap-2 py-1 text-xs text-slate-500 font-medium">
                  <div className="flex gap-1 items-center">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                  <span>IronLog 教練正在整理建議...</span>
                </div>
              </motion.div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      {/* 底部功能區 */}
      <div className="flex-none pt-2 border-t border-slate-100 space-y-2 px-1">
        <div className="grid grid-cols-2 gap-2">
          {quickActions.map((action, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (!entitlement.isPro) {
                  setShowPaywall(true);
                  return;
                }
                handleSendMessage(action.prompt);
              }}
              disabled={isTyping}
              className="py-2.5 px-3 rounded-2xl border border-slate-200/90 hover:border-slate-300 bg-slate-50/80 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-98 shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              <span className="text-sm">{action.icon}</span>
              <span className="truncate">{action.label}</span>
              {!entitlement.isPro && (
                <Lock className="w-3 h-3 text-slate-400 shrink-0 ml-0.5" />
              )}
            </button>
          ))}
        </div>

        {/* 會員狀態標示 */}
        <div className="flex items-center justify-between px-1 text-[11px] font-bold">
          {entitlement.isPro ? (
            <span className="text-[#3F6212] font-bold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#3F6212]" />
              <span>IronLog Pro 已解鎖（每日合理使用額度）</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowPaywall(true)}
              className="flex items-center justify-between w-full text-slate-500 hover:text-black transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-600" />
                <span>IronLog 教練為 Pro 專屬功能</span>
              </span>
              <span className="text-black bg-[#CCFF00] hover:bg-[#b8e600] px-2.5 py-0.5 rounded-full font-black text-[10px] flex items-center gap-1 shadow-2xs transition-all active:scale-95">
                <Sparkles className="w-2.5 h-2.5 text-black" />
                <span>升級 Pro 解鎖</span>
              </span>
            </button>
          )}
        </div>

        {/* 輸入框與發送按鈕 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(inputMessage);
          }}
          className="flex items-center gap-2"
        >
          <div className="flex-1 relative flex items-center">
            <input
              ref={inputRef}
              type="text"
              placeholder={
                entitlement.isPro ? '向 IronLog 教練提問或生成課表...' : '升級 Pro 解鎖向教練提問...'
              }
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={isTyping}
              style={{ color: '#000000' }}
              className="w-full bg-[#F4F4F6] hover:bg-[#EEEEF1] focus:bg-white border border-slate-200/80 focus:border-slate-400 rounded-full pl-4 pr-10 h-11 text-sm text-slate-900 font-medium outline-none transition-all placeholder:text-slate-400 placeholder:font-normal shadow-2xs"
            />
            {inputMessage && (
              <button
                type="button"
                onClick={() => setInputMessage('')}
                className="absolute right-3.5 text-slate-400 hover:text-black text-xs font-black p-1 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={!inputMessage.trim() || isTyping}
            aria-label="送出訊息"
            className="w-11 h-11 rounded-full bg-slate-900 hover:bg-black active:scale-95 disabled:opacity-30 disabled:scale-100 flex items-center justify-center text-white shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4 text-white fill-white ml-0.5" />
          </button>
        </form>
      </div>

      {/* 清除對話確認彈窗 */}
      <AnimatePresence>
        {showClearConfirm && (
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
              className="bg-white rounded-[28px] p-6 max-w-xs w-full shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-slate-900">清除對話紀錄？</h3>
              <p className="text-xs text-slate-500 font-medium">
                這將清空與 IronLog 教練的本機聊天記錄，不會影響已套用的訓練課表。
              </p>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md cursor-pointer"
                >
                  確認清除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 共用 IronLog Pro Paywall */}
      <ProPaywall
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        featureTitle="IronLog 教練"
        featureDescription="升級 IronLog Pro 即可向教練諮詢、切換港式／台式語氣，並一鍵套用生成的個人課表。"
      />
    </div>
  );
};
