import React from 'react';
import { motion } from 'framer-motion';

export const SplashScreen: React.FC = () => {
  return (
    <motion.div
      key="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[1000] bg-black flex flex-col items-center justify-center overflow-hidden"
    >
      <motion.div
        className="absolute w-36 h-36 rounded-full border border-[#CCFF00]/70"
        initial={{ scale: 0.35, opacity: 0 }}
        animate={{ scale: 2.6, opacity: [0, 0.55, 0] }}
        transition={{ delay: 0.72, duration: 0.95, ease: 'easeOut' }}
      />
      <motion.div
        className="absolute w-36 h-36 rounded-full border border-[#CCFF00]/40"
        initial={{ scale: 0.35, opacity: 0 }}
        animate={{ scale: 3.3, opacity: [0, 0.35, 0] }}
        transition={{ delay: 0.86, duration: 1.05, ease: 'easeOut' }}
      />

      <div className="relative w-[196px] h-[196px] flex items-center justify-center">
        <motion.div
          className="absolute left-1 w-9 h-[72px] rounded-full bg-[#CCFF00]"
          initial={{ x: -92, opacity: 0, rotate: -28 }}
          animate={{ x: [-92, 18, 18, 8], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.05, times: [0, 0.38, 0.72, 1], ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className="absolute right-1 w-9 h-[72px] rounded-full bg-[#CCFF00]"
          initial={{ x: 92, opacity: 0, rotate: -28 }}
          animate={{ x: [92, -18, -18, -8], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.05, times: [0, 0.38, 0.72, 1], ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className="absolute h-2.5 rounded-full bg-[#CCFF00]"
          initial={{ width: 0, opacity: 0, rotate: -28 }}
          animate={{ width: [0, 78, 78, 40], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.05, times: [0, 0.38, 0.72, 1], ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.img
          src="/app-icon.png"
          alt="耶巴蒂"
          className="relative w-[156px] h-[156px] rounded-[34px] object-cover shadow-[0_0_0_1px_rgba(204,255,0,0.22)]"
          initial={{ scale: 0.35, rotate: -18, opacity: 0 }}
          animate={{ scale: [0.35, 1.08, 1], rotate: [-18, 4, 0], opacity: [0, 1, 1], y: [16, 0, 7, 0] }}
          transition={{ delay: 0.58, duration: 0.95, times: [0, 0.55, 0.78, 1], ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <motion.div
        className="mt-8 flex flex-col items-center"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.15, duration: 0.45 }}
      >
        <div className="text-[28px] tracking-tight text-white">耶巴蒂</div>
        <div className="mt-1 text-[13px] tracking-[0.22em] text-[#CCFF00]">LIGHTWEIGHT</div>
      </motion.div>

      <motion.div
        className="absolute bottom-[max(36px,env(safe-area-inset-bottom))] h-[3px] rounded-full bg-[#CCFF00]"
        initial={{ width: 0, opacity: 0 }}
        animate={{ width: 72, opacity: 1 }}
        transition={{ delay: 1.35, duration: 0.7, ease: 'easeInOut' }}
      />
    </motion.div>
  );
};
