import React from 'react';
import { CoreMuscleGroup } from '../utils/fitnessMath';

export type LoadLevel = 'none' | 'light' | 'moderate' | 'exhausted';

export interface MuscleLoadInfo {
  group: CoreMuscleGroup;
  nameCn: string;
  nameEn: string;
  sets: number; // 主要肌群完成組數
  secondarySets?: number; // 次要協同完成組數
  evalSets: number; // 用於分級之週均組數
  level: LoadLevel;
  levelLabel: string;
  color: string;
  textColor: string;
}

interface BodyMuscleMapProps {
  muscleData: Record<CoreMuscleGroup, MuscleLoadInfo>;
  selectedGroup: CoreMuscleGroup | null;
  onSelectGroup: (group: CoreMuscleGroup) => void;
  isMonthly?: boolean;
}

/**
 * 色盲友善的單色系明度漸進色階（冷灰 → 淺藍 → 鈷藍 → 深靛藍）
 * - 紅綠色盲 / 藍黃色盲皆可透過明度階梯清晰區分
 * - 中性呈現「訓練容量累積」強度，避免紅綠燈語意誤導（綠＝好／紅＝警告）
 */
export const LEVEL_COLORS: Record<
  LoadLevel,
  { bg: string; text: string; fill: string; textHex: string; border: string; label: string }
> = {
  none: {
    bg: 'bg-slate-100',
    text: 'text-slate-500',
    fill: '#E2E8F0',
    textHex: '#64748B',
    border: 'border-slate-200',
    label: '未訓練'
  },
  light: {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    fill: '#93C5FD',
    textHex: '#1D4ED8',
    border: 'border-blue-300',
    label: '低容量'
  },
  moderate: {
    bg: 'bg-blue-600/15',
    text: 'text-blue-800',
    fill: '#2563EB',
    textHex: '#1E40AF',
    border: 'border-blue-600',
    label: '適中'
  },
  exhausted: {
    bg: 'bg-indigo-950/15',
    text: 'text-indigo-950',
    fill: '#1E1B4B',
    textHex: '#1E1B4B',
    border: 'border-indigo-950',
    label: '高容量'
  }
};

export const BodyMuscleMap: React.FC<BodyMuscleMapProps> = ({
  muscleData,
  selectedGroup,
  onSelectGroup,
  isMonthly = false
}) => {
  const getColor = (group: CoreMuscleGroup): string => {
    const data = muscleData[group];
    if (!data || data.level === 'none') return LEVEL_COLORS.none.fill;
    return LEVEL_COLORS[data.level].fill;
  };

  const getOpacity = (group: CoreMuscleGroup): number => {
    if (!selectedGroup) return 1;
    return selectedGroup === group ? 1 : 0.22;
  };

  const selectedInfo = selectedGroup ? muscleData[selectedGroup] : null;

  return (
    <div className="relative w-full flex flex-col items-center select-none py-1 space-y-4">
      {/* 正反面人體圖 */}
      <div className="w-full flex items-center justify-center gap-3 sm:gap-6 relative min-h-[300px]">
        {selectedInfo && (
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-30 bg-white px-4 py-2 rounded-2xl shadow-lg border border-black/10 flex flex-col items-center pointer-events-none min-w-[128px]">
            <span className="text-xs font-bold text-slate-600">{selectedInfo.nameCn}</span>
            <span className="text-base font-black text-slate-900 leading-tight mt-0.5 tabular-nums">
              {selectedInfo.sets} 組
            </span>
            {selectedInfo.secondarySets && selectedInfo.secondarySets > 0 ? (
              <span className="text-[10px] font-semibold text-slate-500">
                含次要協同 +{selectedInfo.secondarySets} 組
              </span>
            ) : null}
            <span
              className="text-[11px] font-bold leading-tight mt-0.5"
              style={{ color: selectedInfo.textColor }}
            >
              {selectedInfo.levelLabel}
              {isMonthly ? ` · 週均 ${selectedInfo.evalSets.toFixed(1)} 組` : ''}
            </span>
          </div>
        )}

        {/* 正面人體 */}
        <div className="relative w-36 h-72 sm:w-40 sm:h-80 flex items-center justify-center">
          <svg viewBox="0 0 240 484" className="w-full h-full overflow-hidden">
            <defs>
              {/* 依 body-front.png 精確輪廓內縮裁切，確保色塊絕不凸出人體線稿 */}
              <clipPath id="front-body-clip">
                {/* 軀幹 + 雙腿輪廓 */}
                <path d="M 101,82 L 75,90 L 63,100 L 59,112 L 59,132 L 77,140 L 82,152 L 85,170 L 84,192 L 82,212 L 79,232 L 75,254 L 75,286 L 77,302 L 81,318 L 81,346 L 78,370 L 80,392 L 84,418 L 99,418 L 103,394 L 106,370 L 103,350 L 106,332 L 109,312 L 114,290 L 118,262 L 122,262 L 126,290 L 131,312 L 134,332 L 137,350 L 134,370 L 137,394 L 141,418 L 156,418 L 160,392 L 162,370 L 159,346 L 159,318 L 163,302 L 165,286 L 165,254 L 161,232 L 158,212 L 156,192 L 155,170 L 158,152 L 163,140 L 181,132 L 181,112 L 177,100 L 165,90 L 139,82 Z" />
                {/* 左臂輪廓 */}
                <path d="M 76,92 L 62,102 L 58,118 L 57,138 L 54,154 L 47,172 L 43,192 L 41,212 L 38,229 L 52,229 L 57,210 L 65,190 L 70,170 L 74,150 L 79,134 Z" />
                {/* 右臂輪廓 */}
                <path d="M 164,92 L 178,102 L 182,118 L 183,138 L 186,154 L 193,172 L 197,192 L 199,212 L 202,229 L 188,229 L 183,210 L 175,190 L 170,170 L 166,150 L 161,134 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#front-body-clip)">
              {/* 胸部 */}
              <g opacity={getOpacity('chest')} fill={getColor('chest')} className="transition-all duration-300">
                <path d="M 78,94 C 91,92 106,94 119,98 L 119,140 C 104,141 88,136 78,125 Z" />
                <path d="M 121,98 C 134,94 149,92 162,94 L 162,125 C 152,136 136,141 121,140 Z" />
              </g>

              {/* 肩部 */}
              <g opacity={getOpacity('shoulders')} fill={getColor('shoulders')} className="transition-all duration-300">
                <path d="M 80,88 L 62,98 L 58,118 L 58,134 L 77,128 L 80,104 Z" />
                <path d="M 160,88 L 178,98 L 182,118 L 182,134 L 163,128 L 160,104 Z" />
              </g>

              {/* 手臂（上臂＋前臂，精確對齊斜向輪廓且止於手腕） */}
              <g opacity={getOpacity('arms')} fill={getColor('arms')} className="transition-all duration-300">
                <path d="M 57,130 L 77,128 L 74,154 L 70,174 L 64,196 L 56,214 L 52,229 L 38,229 L 41,210 L 43,190 L 47,170 L 54,150 Z" />
                <path d="M 183,130 L 163,128 L 166,154 L 170,174 L 176,196 L 184,214 L 188,229 L 202,229 L 199,210 L 197,190 L 193,170 L 186,150 Z" />
              </g>

              {/* 核心（腹直肌＋腹斜肌） */}
              <g opacity={getOpacity('core')} fill={getColor('core')} className="transition-all duration-300">
                <path d="M 80,141 L 160,141 L 157,172 L 158,205 L 161,232 C 146,240 134,244 120,245 C 106,244 94,240 79,232 L 82,205 L 83,172 Z" />
              </g>

              {/* 腿部（股四頭肌＋小腿前側，精確避開腿縫） */}
              <g opacity={getOpacity('quads')} fill={getColor('quads')} className="transition-all duration-300">
                <path d="M 76,232 C 92,238 106,242 119,246 L 118,266 L 114,292 L 109,314 L 106,334 L 103,352 L 106,372 L 102,398 L 99,418 L 84,418 L 80,392 L 78,370 L 81,344 L 81,316 L 76,296 L 75,260 Z" />
                <path d="M 164,232 C 148,238 134,242 121,246 L 122,266 L 126,292 L 131,314 L 134,334 L 137,352 L 134,372 L 138,398 L 141,418 L 156,418 L 160,392 L 162,370 L 159,344 L 159,316 L 164,296 L 165,260 Z" />
              </g>
            </g>

            <image
              href="/body-front.png"
              x="-19"
              y="0"
              width="245"
              height="484"
              style={{ mixBlendMode: 'multiply' }}
              className="pointer-events-none select-none"
            />

            {/* Interactive Click Areas */}
            <path d="M 76,92 L 164,92 L 164,142 L 76,142 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('chest')}>
              <title>胸部</title>
            </path>
            <path d="M 54,86 L 80,86 L 80,134 L 54,134 Z M 160,86 L 186,86 L 186,134 L 160,134 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('shoulders')}>
              <title>肩部</title>
            </path>
            <path d="M 35,132 L 76,132 L 76,232 L 35,232 Z M 164,132 L 205,132 L 205,232 L 164,232 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('arms')}>
              <title>手臂</title>
            </path>
            <path d="M 78,142 L 162,142 L 162,238 L 78,238 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('core')}>
              <title>核心</title>
            </path>
            <path d="M 72,238 L 168,238 L 168,425 L 72,425 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('quads')}>
              <title>腿部</title>
            </path>
          </svg>
        </div>

        {/* 背面人體 */}
        <div className="relative w-36 h-72 sm:w-40 sm:h-80 flex items-center justify-center">
          <svg viewBox="0 0 240 484" className="w-full h-full overflow-hidden">
            <defs>
              {/* 依 body-back.png 精確輪廓內縮裁切，確保色塊絕不凸出人體線稿 */}
              <clipPath id="back-body-clip">
                {/* 軀幹 + 臀腿輪廓 */}
                <path d="M 106,68 L 91,82 L 66,92 L 58,104 L 55,120 L 57,136 L 77,142 L 82,162 L 85,176 L 82,196 L 80,218 L 78,240 L 74,264 L 76,292 L 81,314 L 80,342 L 77,372 L 80,396 L 84,420 L 99,420 L 103,396 L 106,374 L 103,352 L 106,336 L 109,312 L 114,292 L 117,264 L 123,264 L 126,292 L 131,312 L 134,336 L 137,352 L 134,374 L 137,396 L 141,420 L 156,420 L 160,396 L 163,372 L 160,342 L 159,314 L 164,292 L 166,264 L 162,240 L 160,218 L 158,196 L 155,176 L 158,162 L 163,142 L 183,136 L 185,120 L 182,104 L 174,92 L 149,82 L 134,68 Z" />
                {/* 左臂輪廓 */}
                <path d="M 76,92 L 58,104 L 55,122 L 55,146 L 51,164 L 46,184 L 42,204 L 39,224 L 36,232 L 52,232 L 57,212 L 64,192 L 69,172 L 74,150 L 77,136 Z" />
                {/* 右臂輪廓 */}
                <path d="M 164,92 L 182,104 L 185,122 L 185,146 L 189,164 L 194,184 L 198,204 L 201,224 L 204,232 L 188,232 L 183,212 L 176,192 L 171,172 L 166,150 L 163,136 Z" />
              </clipPath>
            </defs>

            <g clipPath="url(#back-body-clip)">
              {/* 背部（斜方肌＋背闊肌＋豎脊肌） */}
              <g opacity={getOpacity('back')} fill={getColor('back')} className="transition-all duration-300">
                <path d="M 106,68 L 134,68 L 152,86 L 164,102 L 163,142 L 156,178 L 159,212 L 81,212 L 84,178 L 77,142 L 76,102 L 88,86 Z" />
              </g>

              {/* 臀部與腿後側統一歸屬於腿部肌群（quads） */}
              <g opacity={getOpacity('quads')} fill={getColor('quads')} className="transition-all duration-300">
                <path d="M 79,214 L 161,214 L 166,262 L 164,292 L 159,316 L 161,346 L 163,372 L 156,420 L 141,420 L 135,374 L 137,350 L 131,312 L 126,290 L 122,262 L 118,262 L 114,290 L 109,312 L 103,350 L 105,374 L 99,420 L 84,420 L 77,372 L 79,346 L 81,316 L 76,292 L 74,262 Z" />
              </g>

              {/* 後三角肌（肩部） */}
              <g opacity={getOpacity('shoulders')} fill={getColor('shoulders')} className="transition-all duration-300">
                <path d="M 86,88 L 60,96 L 54,116 L 56,136 L 76,130 L 82,108 Z" />
                <path d="M 154,88 L 180,96 L 186,116 L 184,136 L 164,130 L 158,108 Z" />
              </g>

              {/* 手臂後側（三頭肌＋前臂，止於手腕） */}
              <g opacity={getOpacity('arms')} fill={getColor('arms')} className="transition-all duration-300">
                <path d="M 55,134 L 76,130 L 73,156 L 68,178 L 62,200 L 55,220 L 52,232 L 36,232 L 40,210 L 44,188 L 50,164 Z" />
                <path d="M 185,134 L 164,130 L 167,156 L 172,178 L 178,200 L 185,220 L 188,232 L 204,232 L 200,210 L 196,188 L 190,164 Z" />
              </g>
            </g>

            <image
              href="/body-back.png"
              x="9"
              y="2"
              width="229"
              height="469"
              style={{ mixBlendMode: 'multiply' }}
              className="pointer-events-none select-none"
            />

            {/* Interactive Click Areas */}
            <path d="M 76,66 L 164,66 L 164,214 L 76,214 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('back')}>
              <title>背部</title>
            </path>
            <path d="M 52,88 L 82,88 L 82,138 L 52,138 Z M 158,88 L 188,88 L 188,138 L 158,138 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('shoulders')}>
              <title>肩部</title>
            </path>
            <path d="M 33,134 L 76,134 L 76,235 L 33,235 Z M 164,134 L 207,134 L 207,235 L 164,235 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('arms')}>
              <title>手臂</title>
            </path>
            <path d="M 72,214 L 168,214 L 168,425 L 72,425 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('quads')}>
              <title>腿部</title>
            </path>
          </svg>
        </div>
      </div>

      {/* 單色系明度圖例（色盲友善，清楚反映容量累積強度） */}
      <div className="grid grid-cols-4 gap-2 w-full bg-slate-50 rounded-2xl p-2.5 border border-black/5">
        {([
          { level: 'none' as LoadLevel, label: '未訓練', range: '0 組' },
          { level: 'light' as LoadLevel, label: '低容量', range: isMonthly ? '1–24 組' : '1–6 組' },
          { level: 'moderate' as LoadLevel, label: '適中', range: isMonthly ? '25–48 組' : '7–12 組' },
          { level: 'exhausted' as LoadLevel, label: '高容量', range: isMonthly ? '49+ 組' : '13+ 組' }
        ]).map((item) => (
          <div key={item.level} className="flex flex-col items-center text-center">
            <div className="flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-full border border-black/10 shrink-0"
                style={{ backgroundColor: LEVEL_COLORS[item.level].fill }}
              />
              <span className="text-[11px] font-bold text-slate-800">{item.label}</span>
            </div>
            <span className="text-[10px] font-medium text-slate-500 mt-0.5 tabular-nums">{item.range}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
