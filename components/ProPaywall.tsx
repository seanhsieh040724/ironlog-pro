import React, { useState, useEffect } from 'react';
import {
  useEntitlement,
  purchase,
  restorePurchases,
  isNativeStoreKitAvailable,
  DEFAULT_PRO_PRODUCT_ID,
  getProducts
} from '../services/storeKitBridge';
import { StoreKitProduct } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, CheckCircle2, Loader2, Lock, ShieldCheck } from 'lucide-react';

interface ProPaywallProps {
  isOpen: boolean;
  onClose: () => void;
  featureTitle?: string;
  featureDescription?: string;
}

export const ProPaywall: React.FC<ProPaywallProps> = ({
  isOpen,
  onClose,
  featureTitle,
  featureDescription
}) => {
  const entitlement = useEntitlement();
  const [products, setProducts] = useState<StoreKitProduct[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);

  const isNativeAvailable = isNativeStoreKitAvailable();

  // 載入商品資訊（以 StoreKit 2 回傳資料為準）
  useEffect(() => {
    let isMounted = true;
    getProducts([DEFAULT_PRO_PRODUCT_ID]).then((prods) => {
      if (isMounted && prods && prods.length > 0) {
        setProducts(prods);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // 當使用者訂閱為 Pro 時，自動關閉 Paywall
  useEffect(() => {
    if (entitlement.isPro && isOpen) {
      setMessage(null);
      onClose();
    }
  }, [entitlement.isPro, isOpen, onClose]);

  // 每次開啟時重設提示訊息
  useEffect(() => {
    if (isOpen) {
      setMessage(null);
      setLegalDoc(null);
    }
  }, [isOpen]);

  const handlePurchase = async () => {
    if (!isNativeAvailable) {
      setMessage({
        type: 'info',
        text: '訂閱功能需透過 iOS App 內的 Apple App Store 進行結帳。請於 iPhone 上開啟「耶巴蒂」App 完成訂閱。'
      });
      return;
    }

    setIsLoading(true);
    setMessage(null);
    try {
      const res = await purchase(DEFAULT_PRO_PRODUCT_ID);
      if (res.success) {
        setMessage({ type: 'success', text: '訂閱成功！耶巴蒂 Pro 已立即生效。' });
      } else {
        if (!res.userCancelled) {
          setMessage({ type: 'error', text: res.error || '購買未能完成，請稍後再試。' });
        }
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || '購買失敗，請確認網路連線。' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!isNativeAvailable) {
      setMessage({
        type: 'info',
        text: '請於 iOS App 內使用您原本訂閱的 Apple ID 恢復購買紀錄。'
      });
      return;
    }

    setIsLoading(true);
    setMessage(null);
    try {
      const res = await restorePurchases();
      if (res.success) {
        setMessage({ type: 'success', text: '已成功恢復您的耶巴蒂 Pro 訂閱權益。' });
      } else {
        setMessage({ type: 'error', text: res.error || '未查詢到先前的有效訂閱紀錄。' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || '恢復購買失敗，請確認網路連線。' });
    } finally {
      setIsLoading(false);
    }
  };

  const proPerks = [
    {
      title: '本週報告',
      desc: '查看本週訓練次數、組數、分鐘和訓練量。'
    },
    {
      title: '肌群訓練容量分佈',
      desc: '查看各肌群組數，以及人體熱力圖。'
    },
    {
      title: 'AI 飲食辨識',
      desc: '用文字或掃描估算這餐的熱量和三大營養素。'
    },
    {
      title: 'AI 專屬餐單',
      desc: '依你的身體資料和目標產生飲食建議。'
    },
    {
      title: '營養比例自訂',
      desc: '自行調整蛋白質、碳水和脂肪比例。'
    },
    {
      title: '無限自訂課表',
      desc: '免費版最多 2 個自訂課表，Pro 不限數量。'
    }
  ];

  const displayPrice = products[0]?.displayPrice || 'NT$ 100';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 15 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 15 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[32px] p-6 max-w-sm w-full shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#CCFF00] flex items-center justify-center text-black shadow-2xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 leading-tight">耶巴蒂 Pro</h3>
                  <span className="text-[11px] font-semibold text-slate-500">進階訓練分析與 AI 輔助</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉訂閱方案"
                className="w-10 h-10 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 觸發原因提示 */}
            {featureTitle && (
              <div className="bg-[#CCFF00]/20 border border-[#3F6212]/20 rounded-2xl p-3 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-black text-[#CCFF00] flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-tight">
                    {featureTitle} 為耶巴蒂 Pro 功能
                  </p>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5 leading-snug">
                    {featureDescription || '升級耶巴蒂 Pro 即可解鎖進階肌群分析與 AI 訓練飲食輔助。'}
                  </p>
                </div>
              </div>
            )}

            {/* 權益清單 */}
            <div className="space-y-2.5 py-0.5">
              {proPerks.map((perk, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#3F6212] shrink-0 mt-0.5" />
                  <div className="leading-snug">
                    <span className="font-bold text-slate-900 block">{perk.title}</span>
                    <span className="text-slate-500 font-normal text-[11px]">{perk.desc}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* 方案價格卡片 */}
            <div className="bg-slate-50 p-4 rounded-2xl text-center border border-slate-200/80 space-y-1">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-2xl font-black text-slate-900 tabular-nums">
                  {displayPrice}
                </span>
                <span className="text-xs font-bold text-slate-600">/ 月（自動續訂）</span>
              </div>
              <p className="text-[11px] font-medium text-slate-500">
                {entitlement.isPro
                  ? '目前狀態：耶巴蒂 Pro（使用中）'
                  : '透過 Apple App Store 扣款，隨時可於 Apple ID 取消'}
              </p>
            </div>

            {/* 訊息反饋提示 */}
            {message && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold leading-relaxed ${
                  message.type === 'error'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : message.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {message.text}
              </div>
            )}

            {/* 按鈕組 */}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-colors cursor-pointer"
              >
                稍後再說
              </button>
              {entitlement.isPro ? (
                <button
                  type="button"
                  disabled
                  className="flex-1 py-3 bg-slate-200 text-slate-600 font-bold rounded-2xl text-sm cursor-default"
                >
                  已是耶巴蒂 Pro
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePurchase}
                  disabled={isLoading}
                  className="flex-1 py-3 bg-[#CCFF00] hover:bg-[#b8e600] active:scale-[0.98] text-black font-black rounded-2xl text-sm shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>立即訂閱耶巴蒂 Pro</span>
                  )}
                </button>
              )}
            </div>

            {/* 恢復購買與自動續訂說明 */}
            <div className="space-y-2 pt-1 text-center">
              {!entitlement.isPro && (
                <button
                  type="button"
                  onClick={handleRestore}
                  disabled={isLoading}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors underline cursor-pointer"
                >
                  {isLoading ? '處理中...' : '恢復已購買的訂閱'}
                </button>
              )}

              <p className="text-[10px] text-slate-400 leading-relaxed text-left">
                確認購買後，費用將由您的 Apple ID 帳戶收取。除非於當期結束前至少 24 小時關閉自動續訂，否則訂閱將自動續期並收取下期費用（{displayPrice} / 月）。您隨時可至 iOS「設定 → Apple ID → 訂閱項目」管理或取消。
              </p>

              <div className="flex items-center justify-center gap-3 text-[11px] font-semibold text-slate-500 pt-0.5">
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="hover:text-slate-900 underline cursor-pointer"
                >
                  服務條款
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="hover:text-slate-900 underline cursor-pointer"
                >
                  隱私權政策
                </button>
              </div>
            </div>

            {/* 內嵌服務條款 / 隱私權政策檢視 */}
            <AnimatePresence>
              {legalDoc && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-left"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <ShieldCheck className="w-4 h-4 text-[#3F6212]" />
                      <span>{legalDoc === 'terms' ? '耶巴蒂 Pro 服務與訂閱條款' : '耶巴蒂隱私權政策'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLegalDoc(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      收起
                    </button>
                  </div>
                  {legalDoc === 'terms' ? (
                    <div className="text-[11px] text-slate-600 leading-relaxed space-y-1.5">
                      <p>1. 耶巴蒂 Pro 為月費自動續訂方案，由 Apple App Store 處理扣款、續訂與退款申請。</p>
                      <p>2. 為確保服務穩定，AI 教練對話與 AI 飲食分析均設有每日合理使用額度保護。</p>
                      <p>3. App 內所有訓練課表、熱量計算與 AI 回覆僅供健身參考，不構成醫療診斷或治療建議。</p>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-600 leading-relaxed space-y-1.5">
                      <p>1. 您的訓練紀錄、體重數據與飲食日誌預設儲存於本機裝置，不需登入雲端帳號，也不會主動上傳您的個人歷史紀錄。</p>
                      <p>2. 僅在您主動使用 AI 教練、AI 拍照辨識或 AI 飲食建議時，才會將該次問題、身體目標或照片加密傳送至 AI 服務產生即時回覆。</p>
                      <p>3. 您隨時可於「設定」頁面免費匯出與還原完整 JSON 備份檔，或一鍵清除所有本機資料。</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
