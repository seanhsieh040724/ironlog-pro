import React from 'react';
import { motion } from 'framer-motion';

const LIME = '#C9FD03';

const Capsule: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
}> = ({ x, y, width, height }) => (
  <rect x={x} y={y} width={width} height={height} rx={width / 2} fill={LIME} />
);

export const SplashScreen: React.FC = () => {
  return (
    <motion.div
      key="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[1000] bg-black flex flex-col items-center justify-center overflow-hidden"
    >
      <div className="relative w-[220px] h-[220px]">
        <motion.svg
          viewBox="0 0 1024 1024"
          className="absolute inset-0 w-full h-full"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ delay: 1.85, duration: 0.28 }}
        >
          <g transform="translate(503.7 516.8) rotate(41.26)">
            <motion.rect
              y={-33.5}
              height={67}
              rx={33.5}
              fill={LIME}
              initial={{ x: 0, width: 0, opacity: 0 }}
              animate={{ x: -150, width: 300, opacity: 1 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            />

            <motion.g
              initial={{ x: -70, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.28, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={-366} y={-139} width={78} height={278} />
            </motion.g>
            <motion.g
              initial={{ x: 70, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.28, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={288} y={-139} width={78} height={278} />
            </motion.g>

            <motion.g
              initial={{ x: -90, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.62, duration: 0.46, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={-268} y={-210.5} width={108} height={421} />
            </motion.g>
            <motion.g
              initial={{ x: 90, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.62, duration: 0.46, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={160} y={-210.5} width={108} height={421} />
            </motion.g>

            <motion.g
              initial={{ x: -80, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.98, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={-448} y={-82.5} width={72} height={165} />
            </motion.g>
            <motion.g
              initial={{ x: 80, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.98, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <Capsule x={376} y={-82.5} width={72} height={165} />
            </motion.g>
          </g>
        </motion.svg>

        <motion.img
          src="/app-icon.png"
          alt="耶巴蒂"
          className="absolute inset-0 w-full h-full object-contain"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.85, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <motion.div
        className="mt-7 flex flex-col items-center gap-1"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.15, duration: 0.38 }}
      >
        <div className="text-[22px] leading-none tracking-tight text-white">耶巴蒂</div>
        <div className="text-[22px] leading-none tracking-tight text-white">Lightweight</div>
      </motion.div>
    </motion.div>
  );
};
