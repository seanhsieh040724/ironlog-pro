import React from 'react';
import { motion } from 'framer-motion';

const Plate: React.FC<{ size: number }> = ({ size }) => (
  <div
    className="relative rounded-full"
    style={{
      width: size,
      height: size,
      background: 'radial-gradient(circle at 30% 26%, #F7FFB0 0%, #CCFF00 46%, #97C800 100%)',
      boxShadow: '0 0 0 4px #7EAE00, 0 10px 22px rgba(204,255,0,0.32)'
    }}
  >
    <div className="absolute inset-[16%] rounded-full border-[3px] border-black/20" />
    <div className="absolute inset-[34%] rounded-full bg-black border-[3px] border-[#CCFF00]" />
    <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/40 via-transparent to-black/10" />
  </div>
);

export const SplashScreen: React.FC = () => {
  return (
    <motion.div
      key="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[1000] bg-black flex flex-col items-center justify-center overflow-hidden"
    >
      <div className="relative w-[300px] h-[220px] flex items-center justify-center">
        <motion.div
          className="absolute inset-0 flex items-center justify-center"
          initial={{ opacity: 1, scale: 1, rotate: 0 }}
          animate={{ opacity: [1, 1, 0], scale: [1, 1, 0.38], rotate: [0, 0, -32] }}
          transition={{ duration: 2.7, times: [0, 0.78, 1], ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center">
            <motion.div
              className="relative z-10 -mr-3"
              initial={{ x: -180, opacity: 0, scale: 0.6 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              transition={{ delay: 1.05, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <Plate size={58} />
            </motion.div>
            <motion.div
              className="relative z-20"
              initial={{ x: -160, opacity: 0, rotate: -70, scale: 0.7 }}
              animate={{ x: 0, opacity: 1, rotate: 0, scale: 1 }}
              transition={{ delay: 0.32, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <Plate size={92} />
            </motion.div>
            <motion.div
              className="relative z-0 h-[8px] w-[92px] -mx-3 rounded-full bg-gradient-to-b from-white via-[#E8E8ED] to-[#8E8E93]"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.div
              className="relative z-20"
              initial={{ x: 160, opacity: 0, rotate: 70, scale: 0.7 }}
              animate={{ x: 0, opacity: 1, rotate: 0, scale: 1 }}
              transition={{ delay: 0.32, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <Plate size={92} />
            </motion.div>
            <motion.div
              className="relative z-10 -ml-3"
              initial={{ x: 180, opacity: 0, scale: 0.6 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              transition={{ delay: 1.05, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <Plate size={58} />
            </motion.div>
          </div>
          <motion.div
            className="absolute w-[150px] h-[150px] rounded-full border border-[#CCFF00]/70"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.5, 1.8], opacity: [0, 0.5, 0] }}
            transition={{ delay: 1.5, duration: 0.55, ease: 'easeOut' }}
          />
        </motion.div>

        <motion.img
          src="/app-icon.png"
          alt="耶巴蒂"
          className="relative w-[156px] h-[156px] rounded-[34px] object-cover shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
          initial={{ scale: 0.4, rotate: -32, opacity: 0 }}
          animate={{ scale: [0.4, 1.06, 1], rotate: [-32, 3, 0], opacity: [0, 1, 1] }}
          transition={{ delay: 2.05, duration: 0.7, times: [0, 0.62, 1], ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <motion.div
        className="mt-8 flex flex-col items-center"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.45, duration: 0.4 }}
      >
        <div className="text-[30px] tracking-tight text-white">耶巴蒂</div>
        <div className="mt-1 text-[14px] tracking-[0.18em] text-white">Lightweight</div>
      </motion.div>

      <motion.div
        className="absolute bottom-[max(36px,env(safe-area-inset-bottom))] h-[3px] rounded-full bg-white"
        initial={{ width: 0, opacity: 0 }}
        animate={{ width: 72, opacity: 1 }}
        transition={{ delay: 2.65, duration: 0.5, ease: 'easeInOut' }}
      />
    </motion.div>
  );
};
