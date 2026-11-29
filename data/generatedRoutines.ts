import { RoutineTemplate } from "../types";

export interface WeeklyRoutineSystem {
  title: string;
  desc: string;
  englishTag: string;
  days: (RoutineTemplate & { subTitle?: string; durationMinutes?: number })[];
}

// 1. 男士 + 新手安全模式 (器械/固定軌道為主)
export const maleSafe: Record<number, WeeklyRoutineSystem> = {
  2: {
    title: '2 日器械分化・上下肢安全模式',
    desc: '專為男士初學者設計，全面採用固定器械與滑輪。第 1 天強化胸背推拉，第 2 天穩固下肢與核心，動作路徑固定、安全高效。',
    englishTag: '上下肢二分化',
    days: [
      {
        id: 'm-safe-2-d1',
        name: '第 1 天・上肢器械推拉',
        subTitle: '胸肌、背部與手臂基礎強化',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s2-e1', name: '坐姿器械胸推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s2-e2', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s2-e3', name: '蝴蝶機夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s2-e4', name: '繩索下壓', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-2-d2',
        name: '第 2 天・下肢器械與核心',
        subTitle: '股四頭、腿後側與腹部穩定',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s2-e5', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s2-e6', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s2-e7', name: '器械站姿提踵', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'm-s2-e8', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      }
    ]
  },
  3: {
    title: '3 日器械分化・推拉腿循環',
    desc: '經典推、拉、腿三分化。以固定器械取代自由槓鈴，精準孤立發力，降低下背與關節壓力。',
    englishTag: '推拉腿三分化',
    days: [
      {
        id: 'm-safe-3-d1',
        name: '第 1 天・推部器械訓練',
        subTitle: '胸肌、肩部與三頭肌',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s3-e1', name: '坐姿器械胸推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s3-e2', name: '器械肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s3-e3', name: '蝴蝶機夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s3-e4', name: '繩索下壓', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-3-d2',
        name: '第 2 天・拉部器械訓練',
        subTitle: '背部、後肩與二頭肌',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s3-e5', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s3-e6', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s3-e7', name: '滑輪直臂下拉', muscleGroup: 'back', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s3-e8', name: 'CABLE 直桿彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-3-d3',
        name: '第 3 天・下肢與核心',
        subTitle: '大腿前側、後側與腹部',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s3-e9', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s3-e10', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s3-e11', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'm-s3-e12', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      }
    ]
  },
  4: {
    title: '4 日器械分化・上下肢雙循環',
    desc: '適合每週可練 4 天的男士。上下肢兩輪循環，全器械安全軌道，兼顧肌肥大與關節保護。',
    englishTag: '上下肢四分化',
    days: [
      {
        id: 'm-safe-4-d1',
        name: '第 1 天・上肢器械 A',
        subTitle: '胸肌、背寬度與肩部',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s4-e1', name: '坐姿器械胸推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s4-e2', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e3', name: '器械肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s4-e4', name: '繩索下壓', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-4-d2',
        name: '第 2 天・下肢器械 A',
        subTitle: '腿推、腿後側與核心',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s4-e5', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e6', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e7', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'm-s4-e8', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-4-d3',
        name: '第 3 天・上肢器械 B',
        subTitle: '上胸、背厚度與二頭',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s4-e9', name: '上斜器械胸推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s4-e10', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e11', name: '蝴蝶機夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e12', name: 'CABLE 直桿彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-4-d4',
        name: '第 4 天・下肢器械 B',
        subTitle: '上斜腿推、小腿與核心',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s4-e13', name: '上斜器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s4-e14', name: '俯臥腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s4-e15', name: '器械站姿提踵', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'm-s4-e16', name: 'cable跪姿捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      }
    ]
  },
  5: {
    title: '5 日器械分化・單部位雕琢',
    desc: '胸、背、肩、腿、手臂每天專注一個肌群。全器械固定軌道，安全累積高品質訓練容量。',
    englishTag: '部位五分化',
    days: [
      {
        id: 'm-safe-5-d1',
        name: '第 1 天・胸肌器械雕琢',
        subTitle: '中胸、上胸與夾胸收縮',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s5-e1', name: '坐姿器械胸推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s5-e2', name: '上斜器械胸推', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e3', name: '蝴蝶機夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-5-d2',
        name: '第 2 天・背部寬度與厚度',
        subTitle: '下拉、划船與背闊肌延伸',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s5-e4', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e5', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s5-e6', name: '滑輪直臂下拉', muscleGroup: 'back', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-5-d3',
        name: '第 3 天・肩部立體強化',
        subTitle: '前束、中束與後束均衡',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s5-e7', name: '器械肩推', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-s5-e8', name: '器械側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e9', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-5-d4',
        name: '第 4 天・下肢器械強化',
        subTitle: '股四頭、腿後側與小腿',
        durationMinutes: 50,
        exercises: [
          { id: 'm-s5-e10', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e11', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e12', name: '器械站姿提踵', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-safe-5-d5',
        name: '第 5 天・手臂孤立充血',
        subTitle: '二頭肌與三頭肌雕刻',
        durationMinutes: 45,
        exercises: [
          { id: 'm-s5-e13', name: '器械牧師彎舉', muscleGroup: 'arms', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e14', name: '繩索下壓', muscleGroup: 'arms', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-s5-e15', name: '反手直桿下壓', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      }
    ]
  }
};

// 2. 男士 + 自由重量/進階力量 (安全模式關閉)
export const maleFree: Record<number, WeeklyRoutineSystem> = {
  2: {
    title: '2 日自由分化・槓鈴複合力量',
    desc: '專為追求全身力量與厚度的男士設計。以槓鈴臥推、深蹲、硬舉等複合動作為核心，訓練效率高。',
    englishTag: '自由重量二分化',
    days: [
      {
        id: 'm-free-2-d1',
        name: '第 1 天・上肢複合力量',
        subTitle: '臥推、引體與啞鈴肩推',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f2-e1', name: '槓鈴平板臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f2-e2', name: '引體向上', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f2-e3', name: '坐姿啞鈴肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f2-e4', name: '槓鈴彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-2-d2',
        name: '第 2 天・下肢深蹲與硬舉',
        subTitle: '腿部爆發力與核心穩定',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f2-e5', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f2-e6', name: '傳統硬舉', muscleGroup: 'back', defaultSets: 3, defaultReps: 6, defaultWeight: 0 },
          { id: 'm-f2-e7', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f2-e8', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  3: {
    title: '3 日自由分化・經典推拉腿',
    desc: '經典推、拉、腿三分化。第 1 天臥推與肩推，第 2 天划船與引體，第 3 天深蹲與硬舉，力量與圍度兼備。',
    englishTag: '自由推拉腿三分化',
    days: [
      {
        id: 'm-free-3-d1',
        name: '第 1 天・自由推部力量',
        subTitle: '胸肌、肩部與三頭肌',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f3-e1', name: '槓鈴平板臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f3-e2', name: '站姿槓鈴肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f3-e3', name: '啞鈴上斜臥推', muscleGroup: 'chest', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f3-e4', name: '雙槓撐體', muscleGroup: 'chest', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-3-d2',
        name: '第 2 天・自由拉部厚度',
        subTitle: '背部、後肩與二頭肌',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f3-e5', name: '槓鈴划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f3-e6', name: '引體向上', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f3-e7', name: '單臂啞鈴划船', muscleGroup: 'back', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f3-e8', name: '槓鈴彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-3-d3',
        name: '第 3 天・下肢深蹲與硬舉',
        subTitle: '腿部、臀部與單腿穩定',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f3-e9', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f3-e10', name: '傳統硬舉', muscleGroup: 'back', defaultSets: 3, defaultReps: 6, defaultWeight: 0 },
          { id: 'm-f3-e11', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f3-e12', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      }
    ]
  },
  4: {
    title: '4 日自由分化・上下肢力量與肌肥大',
    desc: '進階男士重訓首選。前兩天專注大重量力量募集，後兩天以啞鈴與多角度累積肌肥大訓練量。',
    englishTag: '力量肌肥大四分化',
    days: [
      {
        id: 'm-free-4-d1',
        name: '第 1 天・上肢力量 A',
        subTitle: '槓鈴臥推、引體與肩推',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f4-e1', name: '槓鈴平板臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f4-e2', name: '引體向上', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f4-e3', name: '坐姿啞鈴肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f4-e4', name: '站姿繩索夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-4-d2',
        name: '第 2 天・下肢力量 A',
        subTitle: '大重量深蹲、硬舉與核心',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f4-e5', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f4-e6', name: '傳統硬舉', muscleGroup: 'back', defaultSets: 3, defaultReps: 6, defaultWeight: 0 },
          { id: 'm-f4-e7', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f4-e8', name: '羅馬椅抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-4-d3',
        name: '第 3 天・上肢肌肥大 B',
        subTitle: '啞鈴推拉、側平舉與手臂',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f4-e9', name: '啞鈴平板臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f4-e10', name: '槓鈴划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f4-e11', name: '啞鈴側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-f4-e12', name: '啞鈴交替彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-4-d4',
        name: '第 4 天・下肢肌肥大 B',
        subTitle: '六角槓硬舉、分腿蹲與核心',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f4-e13', name: '六角槓硬舉', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f4-e14', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f4-e15', name: '啞鈴高腳杯蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-f4-e16', name: '懸垂抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      }
    ]
  },
  5: {
    title: '5 日自由分化・進階部位重訓',
    desc: '高容量、高強度的五日單部位分化。以槓鈴與啞鈴深度刺激每個大肌群。',
    englishTag: '進階五分化',
    days: [
      {
        id: 'm-free-5-d1',
        name: '第 1 天・胸肌厚度強化',
        subTitle: '槓鈴臥推、上斜與撐體',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f5-e1', name: '槓鈴平板臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f5-e2', name: '啞鈴上斜臥推', muscleGroup: 'chest', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f5-e3', name: '雙槓撐體', muscleGroup: 'chest', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-5-d2',
        name: '第 2 天・背部寬度與厚度',
        subTitle: '槓鈴划船、引體與硬舉',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f5-e4', name: '槓鈴划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f5-e5', name: '引體向上', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f5-e6', name: '傳統硬舉', muscleGroup: 'back', defaultSets: 3, defaultReps: 6, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-5-d3',
        name: '第 3 天・肩部立體雕刻',
        subTitle: '站姿肩推、側平舉與肩穩定',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f5-e7', name: '站姿槓鈴肩推', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f5-e8', name: '啞鈴側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'm-f5-e9', name: 'CABLE 肩內旋', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-5-d4',
        name: '第 4 天・下肢力量深蹲',
        subTitle: '深蹲、臀推與單腿強化',
        durationMinutes: 50,
        exercises: [
          { id: 'm-f5-e10', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'm-f5-e11', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f5-e12', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'm-free-5-d5',
        name: '第 5 天・手臂線條與圍度',
        subTitle: '二頭肌與三頭肌複合訓練',
        durationMinutes: 45,
        exercises: [
          { id: 'm-f5-e13', name: '槓鈴彎舉', muscleGroup: 'arms', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f5-e14', name: '窄握槓鈴臥推', muscleGroup: 'arms', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'm-f5-e15', name: '站姿啞鈴錘式彎舉', muscleGroup: 'arms', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      }
    ]
  }
};

// 3. 女士 + 新手安全模式 (器械為主，蜜桃臀雕塑、直角肩、緊緻美背與核心)
export const femaleSafe: Record<number, WeeklyRoutineSystem> = {
  2: {
    title: '2 日蜜桃美背・女士安全器械',
    desc: '專為女性設計的低負擔雕塑課表。高比例臀腿與美背器械，精準刺激臀大肌與臀中肌，保護膝蓋與腰椎。',
    englishTag: '女士器械二分化',
    days: [
      {
        id: 'f-safe-2-d1',
        name: '第 1 天・蜜桃臀與美背',
        subTitle: '臀腿器械、下拉與核心',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s2-e1', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s2-e2', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s2-e3', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s2-e4', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-2-d2',
        name: '第 2 天・上背線條與腿後',
        subTitle: '划船、腿後勾與側腹穩定',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s2-e5', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s2-e6', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s2-e7', name: '站姿繩索夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s2-e8', name: '側棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  3: {
    title: '3 日女性分化・蜜桃臀／美背／緊緻',
    desc: '深受女性喜愛的專屬三分化。第 1 天臀腿塑形，第 2 天美背與直角肩，第 3 天全身緊緻核心。',
    englishTag: '女士器械三分化',
    days: [
      {
        id: 'f-safe-3-d1',
        name: '第 1 天・蜜桃臀塑形',
        subTitle: '外展、腿推與腿後側',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s3-e1', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s3-e2', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s3-e3', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s3-e4', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-3-d2',
        name: '第 2 天・美背與直角肩',
        subTitle: '下拉、划船與肩部線條',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s3-e5', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s3-e6', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s3-e7', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s3-e8', name: '繩索單邊側平舉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-3-d3',
        name: '第 3 天・全身緊緻與核心',
        subTitle: '上斜腿推、胸推與棒式',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s3-e9', name: '上斜器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s3-e10', name: '俯臥腿後勾', muscleGroup: 'hamstrings', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s3-e11', name: '坐姿器械胸推', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s3-e12', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  4: {
    title: '4 日女性分化・臀腿與美背雙循環',
    desc: '兩天專屬臀腿塑形加上兩天美背肩線，極低下背負擔，全面雕塑曲線。',
    englishTag: '女士器械四分化',
    days: [
      {
        id: 'f-safe-4-d1',
        name: '第 1 天・臀腿塑形 A',
        subTitle: '外展、腿推與腹部捲腹',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s4-e1', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s4-e2', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e3', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e4', name: '器械捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-4-d2',
        name: '第 2 天・美背與直角肩 A',
        subTitle: '下拉、划船與肩推',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s4-e5', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e6', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e7', name: '器械肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e8', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-4-d3',
        name: '第 3 天・臀腿塑形 B',
        subTitle: '上斜腿推、腿內收與側棒',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s4-e9', name: '上斜器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e10', name: '俯臥腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s4-e11', name: '器械腿內收', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s4-e12', name: '側棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-4-d4',
        name: '第 4 天・上肢胸背緊緻 B',
        subTitle: '夾胸、直臂下拉與核心',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s4-e13', name: '站姿繩索夾胸', muscleGroup: 'chest', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s4-e14', name: '滑輪直臂下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s4-e15', name: '繩索單邊側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s4-e16', name: 'cable跪姿捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      }
    ]
  },
  5: {
    title: '5 日女性分化・單部位精緻雕塑',
    desc: '臀、背、肩、腿、核心獨立分化，器械軌道安全低負擔，全方位雕塑體態。',
    englishTag: '女士器械五分化',
    days: [
      {
        id: 'f-safe-5-d1',
        name: '第 1 天・蜜桃臀飽滿雕刻',
        subTitle: '腿外展、腿推與腿後勾',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s5-e1', name: '器械腿外展', muscleGroup: 'quads', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s5-e2', name: '水平器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s5-e3', name: '坐姿腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-5-d2',
        name: '第 2 天・美背線條雕塑',
        subTitle: '下拉、划船與直臂延伸',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s5-e4', name: '分動器械下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s5-e5', name: '坐姿器械划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s5-e6', name: '滑輪直臂下拉', muscleGroup: 'back', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-5-d3',
        name: '第 3 天・直角肩與鎖骨線',
        subTitle: '肩推、側平舉與面拉',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s5-e7', name: '器械肩推', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s5-e8', name: '器械側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s5-e9', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-5-d4',
        name: '第 4 天・大腿緊緻雕刻',
        subTitle: '上斜腿推、腿後與內收',
        durationMinutes: 50,
        exercises: [
          { id: 'f-s5-e10', name: '上斜器械腿推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-s5-e11', name: '俯臥腿後勾', muscleGroup: 'hamstrings', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s5-e12', name: '器械腿內收', muscleGroup: 'quads', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-safe-5-d5',
        name: '第 5 天・核心腰腹雕塑',
        subTitle: '器械捲腹、跪姿捲腹與棒式',
        durationMinutes: 45,
        exercises: [
          { id: 'f-s5-e13', name: '器械捲腹', muscleGroup: 'core', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s5-e14', name: 'cable跪姿捲腹', muscleGroup: 'core', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-s5-e15', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  }
};

// 4. 女士 + 力量雕塑/自由重量 (安全模式關閉，槓鈴臀推、相撲硬舉、分腿蹲、啞鈴肩推)
export const femaleFree: Record<number, WeeklyRoutineSystem> = {
  2: {
    title: '2 日自由分化・蜜桃臀力量訓練',
    desc: '專為追求臀腿力量與立體曲線的女性打造，以槓鈴臀推、相撲硬舉與分腿蹲為主軸。',
    englishTag: '女士自由二分化',
    days: [
      {
        id: 'f-free-2-d1',
        name: '第 1 天・蜜桃臀與後側鏈',
        subTitle: '臀推、相撲硬舉與分腿蹲',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f2-e1', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f2-e2', name: '相撲硬舉', muscleGroup: 'back', defaultSets: 3, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f2-e3', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f2-e4', name: '羅馬椅抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-2-d2',
        name: '第 2 天・美背與深蹲曲線',
        subTitle: '高位下拉、深蹲與划船',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f2-e5', name: '高位下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f2-e6', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f2-e7', name: '上斜啞鈴划船', muscleGroup: 'back', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f2-e8', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  3: {
    title: '3 日自由分化・臀推／美背／硬舉',
    desc: '科學高效的女性力量體態計畫。第 1 天臀推與分腿蹲，第 2 天美背與直角肩，第 3 天硬舉與深蹲。',
    englishTag: '女士自由三分化',
    days: [
      {
        id: 'f-free-3-d1',
        name: '第 1 天・蜜桃臀強化',
        subTitle: '槓鈴臀推、分腿蹲與核心',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f3-e1', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f3-e2', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f3-e3', name: '啞鈴高腳杯蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f3-e4', name: '羅馬椅抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-3-d2',
        name: '第 2 天・美背與直角肩',
        subTitle: '下拉、單臂划船與側平舉',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f3-e5', name: '高位下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f3-e6', name: '單臂啞鈴划船', muscleGroup: 'back', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f3-e7', name: '啞鈴側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-f3-e8', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-3-d3',
        name: '第 3 天・下肢後側鏈',
        subTitle: '相撲硬舉、深蹲與核心',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f3-e9', name: '相撲硬舉', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f3-e10', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f3-e11', name: '上斜啞鈴划船', muscleGroup: 'back', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f3-e12', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  4: {
    title: '4 日自由分化・蜜桃臀重訓與雕刻',
    desc: '女性 4 天自由重量分化，結合槓鈴臀推、深蹲、硬舉與啞鈴雕塑，強化臀腿與腰背比例。',
    englishTag: '女士自由四分化',
    days: [
      {
        id: 'f-free-4-d1',
        name: '第 1 天・臀部力量 A',
        subTitle: '槓鈴臀推、相撲硬舉與分腿蹲',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f4-e1', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f4-e2', name: '相撲硬舉', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f4-e3', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e4', name: '懸垂抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-4-d2',
        name: '第 2 天・美背與直角肩 A',
        subTitle: '下拉、槓鈴划船與肩推',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f4-e5', name: '高位下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e6', name: '槓鈴划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e7', name: '坐姿啞鈴肩推', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e8', name: '啞鈴側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-4-d3',
        name: '第 3 天・深蹲與臀部 B',
        subTitle: '槓鈴深蹲、臀推與高腳杯蹲',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f4-e9', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f4-e10', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e11', name: '啞鈴高腳杯蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f4-e12', name: '羅馬椅抬腿', muscleGroup: 'core', defaultSets: 3, defaultReps: 12, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-4-d4',
        name: '第 4 天・上肢美背與核心 B',
        subTitle: '啞鈴划船、臥推與肩穩定',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f4-e13', name: '上斜啞鈴划船', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f4-e14', name: '啞鈴平板臥推', muscleGroup: 'chest', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f4-e15', name: 'CABLE 肩內旋', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-f4-e16', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  },
  5: {
    title: '5 日自由分化・女性曲線強化',
    desc: '五日部位獨立分化，針對臀部、美背、肩線、下肢與核心全面深層強化。',
    englishTag: '女士自由五分化',
    days: [
      {
        id: 'f-free-5-d1',
        name: '第 1 天・蜜桃臀爆發力',
        subTitle: '槓鈴臀推、相撲硬舉與分腿蹲',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f5-e1', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f5-e2', name: '相撲硬舉', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f5-e3', name: '保加利亞啞鈴分腿蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-5-d2',
        name: '第 2 天・美背線條強化',
        subTitle: '輔助引體、下拉與槓鈴划船',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f5-e4', name: '引體向上輔助', muscleGroup: 'back', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f5-e5', name: '高位下拉', muscleGroup: 'back', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f5-e6', name: '槓鈴划船', muscleGroup: 'back', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-5-d3',
        name: '第 3 天・直角肩與鎖骨線',
        subTitle: '啞鈴肩推、側平舉與面拉',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f5-e7', name: '坐姿啞鈴肩推', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f5-e8', name: '啞鈴側平舉', muscleGroup: 'shoulders', defaultSets: 4, defaultReps: 15, defaultWeight: 0 },
          { id: 'f-f5-e9', name: '繩索面拉', muscleGroup: 'shoulders', defaultSets: 3, defaultReps: 15, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-5-d4',
        name: '第 4 天・下肢深蹲曲線',
        subTitle: '槓鈴深蹲、高腳杯蹲與臀推',
        durationMinutes: 50,
        exercises: [
          { id: 'f-f5-e10', name: '槓鈴深蹲', muscleGroup: 'quads', defaultSets: 4, defaultReps: 8, defaultWeight: 0 },
          { id: 'f-f5-e11', name: '啞鈴高腳杯蹲', muscleGroup: 'quads', defaultSets: 3, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f5-e12', name: '槓鈴臀推', muscleGroup: 'quads', defaultSets: 3, defaultReps: 10, defaultWeight: 0 }
        ]
      },
      {
        id: 'f-free-5-d5',
        name: '第 5 天・核心腰腹強化',
        subTitle: '懸垂抬腿、健腹輪與棒式',
        durationMinutes: 45,
        exercises: [
          { id: 'f-f5-e13', name: '懸垂抬腿', muscleGroup: 'core', defaultSets: 4, defaultReps: 12, defaultWeight: 0 },
          { id: 'f-f5-e14', name: '健腹輪', muscleGroup: 'core', defaultSets: 3, defaultReps: 10, defaultWeight: 0 },
          { id: 'f-f5-e15', name: '棒式', muscleGroup: 'core', defaultSets: 3, defaultReps: 1, defaultWeight: 0 }
        ]
      }
    ]
  }
};
