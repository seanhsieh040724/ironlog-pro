import { format } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { WorkoutSession } from '../types';

const completedSets = (session: WorkoutSession) =>
  session.exercises.flatMap(ex => ex.sets.filter(set => set.completed));

const sessionVolume = (session: WorkoutSession) =>
  Math.round(completedSets(session).reduce((sum, set) => sum + (set.weight || 0) * (set.reps || 0), 0));

const sessionMinutes = (session: WorkoutSession) => {
  const accumulated = session.timerAccumulatedMs || 0;
  const fromClock = session.endTime && session.startTime ? Math.max(0, session.endTime - session.startTime) : 0;
  const ms = accumulated > 0 ? accumulated : fromClock;
  if (ms <= 0) return 0;
  return Math.max(1, Math.round(ms / 60000));
};

export const workoutShareText = (session: WorkoutSession) => {
  const dateStr = format(session.startTime, 'yyyy年M月d日 EEEE', { locale: zhTW });
  const sets = completedSets(session);
  const lines = [
    '耶巴蒂 訓練紀錄',
    dateStr,
    session.title || '訓練',
    `${sessionMinutes(session)} 分鐘`,
    `完成 ${sets.length} 組 · 總重量 ${sessionVolume(session).toLocaleString()} kg`,
    '',
    ...session.exercises
      .filter(ex => ex.sets.some(set => set.completed))
      .map(ex => {
        const done = ex.sets.filter(set => set.completed);
        const detail = done.map(set => `${set.weight} kg × ${set.reps}`).join('、');
        return `${ex.name}：${detail}`;
      })
  ];
  return lines.join('\n');
};

export const shareWorkout = async (session: WorkoutSession): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> => {
  const text = workoutShareText(session);
  try {
    if (navigator.share) {
      await navigator.share({ title: session.title || '訓練紀錄', text });
      return 'shared';
    }
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
};
