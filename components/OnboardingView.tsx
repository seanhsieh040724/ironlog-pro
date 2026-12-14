import React, { useContext, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppContext } from '../App';
import { AppleIcon, GoogleIcon, LineIcon } from './SocialIcons';
import { SOCIAL_LABEL, SocialProvider, launchSocialSignIn } from '../utils/socialSignIn';
import { UserGoal } from '../types';

type GoalChoice = UserGoal['type'];

const STEPS = ['gender', 'age', 'height', 'weight', 'goal', 'login'] as const;

const GOAL_OPTIONS: { id: GoalChoice; title: string; detail: string }[] = [
  { id: 'bulk', title: '增肌', detail: '想變壯，增加肌肉' },
  { id: 'cut', title: '減脂', detail: '想更精實，降低體脂' },
  { id: 'maintain', title: '維持', detail: '維持現在的體態' }
];

export const OnboardingView: React.FC<{ preview?: boolean; onDone: () => void }> = ({ preview = false, onDone }) => {
  const context = useContext(AppContext);
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState(25);
  const [height, setHeight] = useState(170);
  const [weight, setWeight] = useState(70);
  const [goal, setGoalChoice] = useState<GoalChoice>('bulk');
  const current = STEPS[step];

  const persist = () => {
    if (preview) return;
    const metric = {
      id: crypto.randomUUID(),
      date: Date.now(),
      weight,
      height,
      age,
      gender
    };
    const nextGoal: UserGoal = {
      type: goal,
      targetWeight: goal === 'bulk' ? weight + 3 : goal === 'cut' ? Math.max(40, weight - 3) : weight,
      startWeight: weight,
      activityLevel: 1.55
    };
    localStorage.setItem('ironlog_v3_metrics', JSON.stringify([metric]));
    localStorage.setItem('ironlog_v3_goal', JSON.stringify(nextGoal));
    localStorage.setItem('ironlog_onboarding_done', '1');
    context?.setBodyMetrics([metric]);
    context?.setGoal(nextGoal);
  };

  const enterAfterHandoff = () => {
    const enter = () => onDone();
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      enter();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        document.removeEventListener('visibilitychange', onVisible);
        enter();
      }
    }, 1400);
  };

  const signIn = (provider: SocialProvider) => {
    persist();
    launchSocialSignIn(provider);
    enterAfterHandoff();
  };

  return (
    <div
      className="fixed inset-0 z-[1100] bg-white text-black flex flex-col"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang TC", sans-serif', paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="px-6 pt-4 pb-2">
        <div className="flex items-center justify-between text-[11px] font-bold text-stone-400">
          <span>{step + 1} / {STEPS.length}</span>
          {step > 0 && current !== 'login' && (
            <button type="button" onClick={() => setStep(value => value - 1)} className="text-stone-500">上一題</button>
          )}
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-black/5 overflow-hidden">
          <div className="h-full bg-[#CCFF00]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      <div className="flex-1 px-6 pt-8 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28 }}
          >
            {current === 'gender' && (
              <div className="space-y-6">
                <h1 className="text-[32px] leading-tight tracking-tight">你的性別</h1>
                <div className="grid grid-cols-2 gap-3">
                  {([['male', '男'], ['female', '女']] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setGender(id)}
                      className={`h-28 rounded-[24px] text-xl ${gender === id ? 'bg-black text-white' : 'bg-[#F5F5F7] text-black'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {current === 'age' && (
              <NumberStep title="年齡" unit="歲" value={age} min={14} max={80} onChange={setAge} />
            )}
            {current === 'height' && (
              <NumberStep title="身高" unit="cm" value={height} min={120} max={230} onChange={setHeight} />
            )}
            {current === 'weight' && (
              <NumberStep title="體重" unit="kg" value={weight} min={35} max={200} step={1} onChange={setWeight} />
            )}

            {current === 'goal' && (
              <div className="space-y-6">
                <h1 className="text-[32px] leading-tight tracking-tight">想要的體態</h1>
                <div className="space-y-3">
                  {GOAL_OPTIONS.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setGoalChoice(option.id)}
                      className={`w-full text-left rounded-[24px] px-5 py-4 ${goal === option.id ? 'bg-black text-white' : 'bg-[#F5F5F7] text-black'}`}
                    >
                      <div className="text-lg">{option.title}</div>
                      <div className={`text-sm mt-1 ${goal === option.id ? 'text-white/70' : 'text-stone-500'}`}>{option.detail}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {current === 'login' && (
              <div className="space-y-8 pt-6">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                  className="w-20 h-20 rounded-[22px] bg-[#CCFF00] mx-auto"
                />
                <div className="text-center space-y-2">
                  <h1 className="text-[32px] leading-tight tracking-tight">登入以保存紀錄</h1>
                  <p className="text-sm text-stone-500">會開啟 LINE、Google 或 Apple，跟其他手機 App 一樣。</p>
                </div>
                <div className="space-y-3">
                  {([
                    { id: 'line' as const, icon: <LineIcon className="w-7 h-7" /> },
                    { id: 'google' as const, icon: <GoogleIcon className="w-7 h-7" /> },
                    { id: 'apple' as const, icon: <AppleIcon className="w-7 h-7" /> }
                  ]).map((item, index) => (
                    <motion.button
                      key={item.id}
                      type="button"
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 + index * 0.12, duration: 0.35 }}
                      onClick={() => signIn(item.id)}
                      className="w-full h-14 rounded-2xl bg-[#F5F5F7] px-4 flex items-center gap-3 text-left"
                    >
                      {item.icon}
                      <span className="text-[15px]">以 {SOCIAL_LABEL[item.id]} 登入</span>
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {current !== 'login' && (
        <div className="px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setStep(value => value + 1)}
            className="w-full h-14 rounded-full bg-[#CCFF00] text-black text-base"
          >
            下一步
          </button>
        </div>
      )}
    </div>
  );
};

const NumberStep: React.FC<{
  title: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}> = ({ title, unit, value, min, max, step = 1, onChange }) => (
  <div className="space-y-8">
    <h1 className="text-[32px] leading-tight tracking-tight">{title}</h1>
    <div className="flex items-center justify-center gap-6 pt-8">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - step))}
        className="w-14 h-14 rounded-full bg-[#F5F5F7] text-2xl"
        aria-label="減少"
      >
        −
      </button>
      <div className="text-center min-w-[140px]">
        <div className="text-[64px] leading-none tabular-nums">{value}</div>
        <div className="text-sm text-stone-400 mt-2">{unit}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + step))}
        className="w-14 h-14 rounded-full bg-[#F5F5F7] text-2xl"
        aria-label="增加"
      >
        +
      </button>
    </div>
  </div>
);
