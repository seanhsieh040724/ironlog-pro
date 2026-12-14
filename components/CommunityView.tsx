import React, { useContext, useMemo, useState } from 'react';
import { AppContext } from '../App';
import { WorkoutSession } from '../types';
import { ExerciseSmallGif } from './ExerciseSmallGif';
import { format, isSameWeek, startOfWeek, subWeeks } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { Link2, Share2, UserRound } from 'lucide-react';

const FRIENDS_KEY = 'ironlog_friends';

const weekOptions = { weekStartsOn: 1 as const };

const completedSets = (session: WorkoutSession) =>
  session.exercises.flatMap(ex => ex.sets.filter(set => set.completed));

const sessionVolume = (session: WorkoutSession) =>
  completedSets(session).reduce((sum, set) => sum + set.weight * set.reps, 0);

const sessionMinutes = (session: WorkoutSession) => {
  const accumulated = session.timerAccumulatedMs || 0;
  const fromClock = session.endTime && session.startTime ? Math.max(0, session.endTime - session.startTime) : 0;
  const ms = accumulated > 0 ? accumulated : fromClock;
  if (ms <= 0) return 0;
  return Math.max(1, Math.round(ms / 60000));
};

const shareTextFor = (session: WorkoutSession) => {
  const dateStr = format(session.startTime, 'yyyy年M月d日 EEEE', { locale: zhTW });
  const sets = completedSets(session);
  const lines = [
    `耶巴蒂 訓練紀錄`,
    dateStr,
    `${sessionMinutes(session)} 分鐘`,
    `完成 ${sets.length} 組 · 總重量 ${sessionVolume(session).toLocaleString()} kg`,
    '',
    ...session.exercises
      .filter(ex => ex.sets.some(set => set.completed))
      .map(ex => {
        const done = ex.sets.filter(set => set.completed);
        const detail = done.map(set => `${set.weight}kg × ${set.reps}`).join('、');
        return `${ex.name}  ${detail}`;
      })
  ];
  return lines.join('\n');
};

export const CommunityView: React.FC = () => {
  const context = useContext(AppContext);
  const history = context?.history || [];
  const displayName = (typeof localStorage !== 'undefined' && localStorage.getItem('ironlog_user_name')) || '我';
  const [friends, setFriends] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FRIENDS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(name => typeof name === 'string') : [];
    } catch {
      return [];
    }
  });
  const [addMode, setAddMode] = useState<'idle' | 'menu' | 'nickname'>('idle');
  const [friendDraft, setFriendDraft] = useState('');

  const posts = useMemo(
    () => [...history].sort((a, b) => b.startTime - a.startTime).filter(session => completedSets(session).length > 0),
    [history]
  );

  const thisWeekPosts = posts.filter(session => isSameWeek(session.startTime, new Date(), weekOptions));
  const weekVolume = thisWeekPosts.reduce((sum, session) => sum + sessionVolume(session), 0);
  const weekSets = thisWeekPosts.reduce((sum, session) => sum + completedSets(session).length, 0);

  const weekRanks = useMemo(() => {
    return Array.from({ length: 6 }, (_, index) => {
      const start = startOfWeek(subWeeks(new Date(), index), weekOptions);
      const sessions = posts.filter(session => isSameWeek(session.startTime, start, weekOptions));
      return {
        id: start.getTime(),
        label: index === 0 ? '本週' : format(start, 'M/d', { locale: zhTW }),
        range: `${format(start, 'M/d')} – ${format(new Date(start.getTime() + 6 * 86400000), 'M/d')}`,
        volume: sessions.reduce((sum, session) => sum + sessionVolume(session), 0),
        workouts: sessions.length,
        isCurrent: index === 0
      };
    }).sort((a, b) => b.volume - a.volume || (a.isCurrent ? -1 : 1));
  }, [posts]);

  const shareSession = async (session: WorkoutSession) => {
    const text = shareTextFor(session);
    try {
      if (navigator.share) {
        await navigator.share({ title: session.title || '訓練紀錄', text });
        return;
      }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      context?.showToast('已複製訓練紀錄，可以貼給朋友', 'success');
    } catch {
      context?.showToast('這個裝置現在無法分享', 'error');
    }
  };

  const saveFriends = (next: string[]) => {
    setFriends(next);
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(next));
  };

  const addFriend = () => {
    const name = friendDraft.trim();
    if (!name) return;
    saveFriends([name, ...friends.filter(item => item !== name)].slice(0, 20));
    setFriendDraft('');
    setAddMode('idle');
    context?.showToast(`已加入 ${name}`, 'success');
  };

  const shareInvite = async () => {
    let code = localStorage.getItem('ironlog_invite_code');
    if (!code) {
      code = crypto.randomUUID().slice(0, 8).toUpperCase();
      localStorage.setItem('ironlog_invite_code', code);
    }
    const link = `${window.location.origin}${window.location.pathname}?invite=${code}`;
    const text = `${displayName} 邀請你在耶巴蒂加為好友\n${link}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: '耶巴蒂好友邀請', text, url: link });
        setAddMode('idle');
        return;
      }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      context?.showToast('邀請連結已複製', 'success');
      setAddMode('idle');
    } catch {
      context?.showToast('這個裝置現在無法分享邀請連結', 'error');
    }
  };

  return (
    <div className="space-y-4 pb-36 px-0.5">
      <h1 className="text-[28px] font-black tracking-tight text-black pt-1">排行榜</h1>

      <section className="bg-[#F5F5F7] rounded-[28px] p-5 space-y-4">
        <h2 className="text-lg font-black text-black">朋友</h2>
        {friends.length === 0 ? (
          <p className="text-sm text-stone-500 leading-relaxed">
            想一起練的人，先把名字加在這台手機上。他們的總重量要等對方分享紀錄，這裡不會自己編數字。
          </p>
        ) : (
          <div className="space-y-2">
            {friends.map(name => (
              <div key={name} className="flex items-center justify-between gap-3 bg-white rounded-2xl px-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-black text-black truncate">{name}</div>
                  <div className="text-[11px] text-stone-500">還沒有分享的訓練量</div>
                </div>
                <button
                  type="button"
                  onClick={() => saveFriends(friends.filter(item => item !== name))}
                  className="text-[11px] font-black text-stone-400"
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        )}
        {addMode === 'nickname' ? (
          <form
            className="flex gap-2"
            onSubmit={event => {
              event.preventDefault();
              addFriend();
            }}
          >
            <input
              autoFocus
              value={friendDraft}
              onChange={event => setFriendDraft(event.target.value)}
              placeholder="朋友的暱稱"
              className="flex-1 h-11 rounded-full bg-white px-4 text-sm font-bold outline-none"
            />
            <button type="button" onClick={() => setAddMode('menu')} className="h-11 px-3 rounded-full bg-white text-sm font-black text-stone-500">返回</button>
            <button type="submit" className="h-11 px-4 rounded-full bg-black text-white text-sm font-black">加入</button>
          </form>
        ) : addMode === 'menu' ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setAddMode('nickname')}
              className="w-full h-12 px-4 rounded-2xl bg-white text-sm font-black text-black flex items-center gap-3"
            >
              <UserRound className="w-4 h-4" />
              透過暱稱新增好友
            </button>
            <button
              type="button"
              onClick={shareInvite}
              className="w-full h-12 px-4 rounded-2xl bg-white text-sm font-black text-black flex items-center gap-3"
            >
              <Link2 className="w-4 h-4" />
              分享邀請連結
            </button>
            <button
              type="button"
              onClick={() => setAddMode('idle')}
              className="w-full h-10 text-xs font-black text-stone-400"
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddMode('menu')}
            className="mx-auto block h-11 px-6 rounded-full bg-black text-white text-sm font-black"
          >
            加入好友
          </button>
        )}
      </section>

      <section className="bg-[#F5F5F7] rounded-[28px] p-5 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-black text-black">{displayName}</h2>
          <div className="text-right">
            <div className="text-sm font-black text-[#3F6212] tabular-nums">{weekVolume.toLocaleString()} kg</div>
            <div className="text-[11px] text-stone-500">本週 · {weekSets} 組 · {thisWeekPosts.length} 次</div>
          </div>
        </div>
        {posts.length === 0 ? (
          <p className="text-sm text-stone-500">完成一次訓練後，紀錄會排在這裡。</p>
        ) : (
          <div className="space-y-2">
            {posts.slice(0, 8).map((session, index) => (
              <div key={session.id} className="bg-white rounded-2xl px-3 py-3 flex items-center gap-3">
                <div className="w-6 text-sm font-black text-black tabular-nums">{index + 1}</div>
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-50 border border-black/5 shrink-0 flex items-center justify-center">
                  <ExerciseSmallGif name={session.exercises.find(ex => ex.sets.some(set => set.completed))?.name || session.exercises[0]?.name || ''} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-black truncate">{session.title || '訓練'}</div>
                  <div className="text-[11px] text-stone-500 truncate">
                    {sessionVolume(session).toLocaleString()} kg · {sessionMinutes(session)} 分鐘
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => shareSession(session)}
                  className="h-9 w-9 rounded-full bg-[#CCFF00] border border-black/10 flex items-center justify-center shrink-0"
                  aria-label="分享這次訓練"
                >
                  <Share2 className="w-4 h-4 text-black" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white rounded-[28px] border border-black/5 overflow-hidden">
        <div className="px-4 py-3 border-b border-black/5">
          <span className="text-sm font-black text-black">近六週總重量</span>
        </div>
        {weekRanks.every(week => week.volume === 0) ? (
          <p className="px-4 py-8 text-center text-xs text-stone-500">完成訓練後，每週總量會排在這裡。</p>
        ) : (
          weekRanks.map((week, index) => (
            <div
              key={week.id}
              className={`px-4 py-3.5 flex items-center gap-3 border-b border-black/[0.04] last:border-b-0 ${week.isCurrent ? 'bg-[#CCFF00]/25' : ''}`}
            >
              <div className="w-7 text-sm font-black text-black tabular-nums">{index + 1}</div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-black text-black">{week.label}</div>
                <div className="text-[11px] text-stone-500">{week.range} · {week.workouts} 次訓練</div>
              </div>
              <div className="text-sm font-black text-black tabular-nums">{week.volume.toLocaleString()} kg</div>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
