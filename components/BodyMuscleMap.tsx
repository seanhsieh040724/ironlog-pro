import React from 'react';
import { MuscleGroup } from '../types';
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

// 品牌一致的中性漸進色階（避免把高訓練量誤顯示為錯誤/紅燈警告）
export const LEVEL_COLORS: Record<
  LoadLevel,
  { bg: string; text: string; fill: string; border: string; label: string }
> = {
  none: {
    bg: 'bg-slate-100',
    text: 'text-slate-500',
    fill: '#E2E8F0',
    border: 'border-slate-200',
    label: '未訓練'
  },
  light: {
    bg: 'bg-lime-100',
    text: 'text-[#3F6212]',
    fill: '#BEF264',
    border: 'border-lime-300',
    label: '輕量'
  },
  moderate: {
    bg: 'bg-lime-200',
    text: 'text-[#365314]',
    fill: '#65A30D',
    border: 'border-lime-500',
    label: '適中'
  },
  exhausted: {
    bg: 'bg-slate-900',
    text: 'text-[#1A2E05]',
    fill: '#1A2E05',
    border: 'border-slate-800',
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
    return selectedGroup === group ? 1 : 0.25;
  };

  const selectedInfo = selectedGroup ? muscleData[selectedGroup] : null;

  return (
    <div className="relative w-full flex flex-col items-center select-none py-1 space-y-4">
      {/* 正反面人體圖 */}
      <div className="w-full flex items-center justify-center gap-3 sm:gap-6 relative min-h-[300px]">
        {selectedInfo && (
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-30 bg-white px-4 py-2 rounded-2xl shadow-lg border border-black/10 flex flex-col items-center pointer-events-none min-w-[120px]">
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
          <svg viewBox="0 0 240 484" className="w-full h-full overflow-visible">
            {/* Chest */}
            <g opacity={getOpacity('chest')} fill={getColor('chest')} className="transition-all duration-300">
              <path d="M 79,96 C 91,95 106,97 118,100 C 118,118 117,134 116,142 C 103,143 89,138 79,128 C 77,118 77,106 79,96 Z" />
              <path d="M 122,100 C 134,97 149,95 161,96 C 163,106 163,118 161,128 C 151,138 137,143 124,142 C 123,134 122,118 122,100 Z" />
            </g>

            {/* Shoulders */}
            <g opacity={getOpacity('shoulders')} fill={getColor('shoulders')} className="transition-all duration-300">
              <path d="M 77,96 C 77,87 68,85 61,92 C 54,100 55,115 57,128 C 65,136 75,130 77,120 C 78,112 77,104 77,96 Z" />
              <path d="M 163,96 C 163,87 172,85 179,92 C 186,100 185,115 183,128 C 175,136 165,130 163,120 C 162,112 163,104 163,96 Z" />
            </g>

            {/* Arms */}
            <g opacity={getOpacity('arms')} fill={getColor('arms')} className="transition-all duration-300">
              <path d="M 57,128 C 54,138 53,154 55,172 C 60,176 67,170 68,156 C 69,142 67,134 57,128 Z" />
              <path d="M 54,174 C 48,188 43,208 36,230 C 38,238 48,235 52,222 C 57,204 61,188 65,174 Z" />
              <path d="M 183,128 C 186,138 187,154 185,172 C 180,176 173,170 172,156 C 171,142 173,134 183,128 Z" />
              <path d="M 186,174 C 192,188 197,208 204,230 C 202,238 192,235 188,222 C 183,204 179,188 175,174 Z" />
            </g>

            {/* Core */}
            <g opacity={getOpacity('core')} fill={getColor('core')} className="transition-all duration-300">
              <path d="M 105,146 C 112,146 118,146 119,146 L 119,168 L 104,168 Z" />
              <path d="M 121,146 L 135,146 L 136,168 L 121,168 Z" />
              <path d="M 103,170 L 119,170 L 119,194 L 102,194 Z" />
              <path d="M 121,170 L 137,170 L 138,194 L 121,194 Z" />
              <path d="M 102,196 L 119,196 L 119,228 C 113,232 106,224 101,215 Z" />
              <path d="M 121,196 L 138,196 L 139,215 C 134,224 127,232 121,228 Z" />
              <path d="M 84,160 C 81,180 83,204 87,220 C 93,224 99,220 101,210 C 99,190 99,172 101,160 Z" />
              <path d="M 156,160 C 159,180 157,204 153,220 C 147,224 141,220 139,210 C 141,190 141,172 139,160 Z" />
            </g>

            {/* Legs */}
            <g opacity={getOpacity('quads')} fill={getColor('quads')} className="transition-all duration-300">
              <path d="M 86,230 C 77,255 76,290 79,322 C 85,332 105,334 114,322 C 118,295 118,260 112,232 C 103,230 93,230 86,230 Z" />
              <path d="M 154,230 C 163,255 164,290 161,322 C 155,332 135,334 126,322 C 122,295 122,260 128,232 C 137,230 147,230 154,230 Z" />
              <path d="M 81,345 C 77,370 77,398 84,425 C 93,427 103,422 104,405 C 105,380 103,360 99,345 Z" />
              <path d="M 159,345 C 163,370 163,398 156,425 C 147,427 137,422 136,405 C 135,380 137,360 141,345 Z" />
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
            <path d="M 76,92 L 164,92 L 164,144 L 76,144 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('chest')}>
              <title>胸部</title>
            </path>
            <path d="M 53,85 L 79,85 L 79,135 L 53,135 Z M 161,85 L 187,85 L 187,135 L 161,135 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('shoulders')}>
              <title>肩部</title>
            </path>
            <path d="M 33,130 L 69,130 L 69,245 L 33,245 Z M 171,130 L 207,130 L 207,245 L 171,245 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('arms')}>
              <title>手臂</title>
            </path>
            <path d="M 81,145 L 159,145 L 159,230 L 81,230 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('core')}>
              <title>核心</title>
            </path>
            <path d="M 73,230 L 167,230 L 167,435 L 73,435 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('quads')}>
              <title>腿部</title>
            </path>
          </svg>
        </div>

        {/* 背面人體 */}
        <div className="relative w-36 h-72 sm:w-40 sm:h-80 flex items-center justify-center">
          <svg viewBox="0 0 240 484" className="w-full h-full overflow-visible">
            {/* Back */}
            <g opacity={getOpacity('back')} fill={getColor('back')} className="transition-all duration-300">
              <path d="M 107,64 C 115,62 125,62 133,64 C 135,77 143,86 151,94 C 139,100 127,110 120,122 C 113,110 101,100 89,94 C 97,86 105,77 107,64 Z" />
              <path d="M 89,96 C 97,104 105,112 118,124 L 118,214 C 107,208 99,194 93,177 C 85,152 85,122 89,96 Z" />
              <path d="M 151,96 C 143,104 135,112 122,124 L 122,214 C 133,208 141,194 147,177 C 155,152 155,122 151,96 Z" />
            </g>

            {/* 臀部與腿後側統一歸屬於腿部肌群（quads） */}
            <g opacity={getOpacity('quads')} fill={getColor('quads')} className="transition-all duration-300">
              <path d="M 81,217 C 75,232 77,254 87,268 C 99,272 111,268 118,254 C 119,238 118,224 118,217 C 105,216 93,216 81,217 Z" />
              <path d="M 159,217 C 165,232 163,254 153,268 C 141,272 129,268 122,254 C 121,238 122,224 122,217 C 135,216 147,216 159,217 Z" />
              <path d="M 85,270 C 79,290 78,317 81,344 C 89,348 107,348 113,337 C 116,317 116,292 115,270 Z" />
              <path d="M 155,270 C 161,290 162,317 159,344 C 151,348 133,348 127,337 C 124,317 124,292 125,270 Z" />
              <path d="M 80,347 C 76,370 77,397 82,424 C 90,427 101,422 103,404 C 105,380 103,362 99,347 Z" />
              <path d="M 160,347 C 164,370 163,397 158,424 C 150,427 139,422 137,404 C 135,380 137,362 141,347 Z" />
            </g>

            {/* Rear Deltoids */}
            <g opacity={getOpacity('shoulders')} fill={getColor('shoulders')} className="transition-all duration-300">
              <path d="M 87,94 C 77,90 65,94 59,104 C 55,116 56,127 59,137 C 69,134 77,126 81,112 C 83,104 85,98 87,94 Z" />
              <path d="M 153,94 C 163,90 175,94 181,104 C 185,116 184,127 181,137 C 171,134 163,126 159,112 C 157,104 155,98 153,94 Z" />
            </g>

            {/* Arms Back */}
            <g opacity={getOpacity('arms')} fill={getColor('arms')} className="transition-all duration-300">
              <path d="M 57,137 C 53,148 51,162 54,180 C 59,182 66,177 67,164 C 69,150 66,142 57,137 Z" />
              <path d="M 53,182 C 46,197 41,218 35,240 C 38,247 46,244 50,230 C 56,212 60,196 63,182 Z" />
              <path d="M 183,137 C 187,148 189,162 186,180 C 181,182 174,177 173,164 C 171,150 174,142 183,137 Z" />
              <path d="M 187,182 C 194,197 199,218 205,240 C 202,247 194,244 190,230 C 184,212 180,196 177,182 Z" />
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
            <path d="M 77,62 L 163,62 L 163,216 L 77,216 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('back')}>
              <title>背部</title>
            </path>
            <path d="M 53,87 L 81,87 L 81,137 L 53,137 Z M 159,87 L 187,87 L 187,137 L 159,137 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('shoulders')}>
              <title>肩部</title>
            </path>
            <path d="M 31,132 L 69,132 L 69,250 L 31,250 Z M 171,132 L 209,132 L 209,250 L 171,250 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('arms')}>
              <title>手臂</title>
            </path>
            <path d="M 73,217 L 167,217 L 167,437 L 73,437 Z" fill="transparent" className="cursor-pointer" onClick={() => onSelectGroup('quads')}>
              <title>腿部</title>
            </path>
          </svg>
        </div>
      </div>

      {/* 完整圖例（含 0 組未訓練狀態，視覺漸進清晰） */}
      <div className="grid grid-cols-4 gap-2 w-full bg-slate-50 rounded-2xl p-2.5 border border-black/5">
        {([
          { level: 'none' as LoadLevel, label: '未訓練', range: '0 組' },
          { level: 'light' as LoadLevel, label: '輕量', range: isMonthly ? '1–24 組' : '1–6 組' },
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
            <span className="text-[10px] font-medium text-slate-500 mt-0.5">{item.range}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
