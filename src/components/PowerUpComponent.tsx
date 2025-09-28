import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PowerUp, PowerUpType } from '@/game/store';
import { cn } from '@/lib/utils';

interface PowerUpComponentProps {
  powerUps: PowerUp[];
  onCollect: (powerUpId: string, playerId: 0 | 1) => void;
}

const getPowerUpIcon = (type: PowerUpType) => {
  switch (type) {
    case 'speed':
      return '⚡';
    case 'kick':
      return '🔥';
    case 'size':
      return '🎯';
    default:
      return '⭐';
  }
};

const getPowerUpColor = (type: PowerUpType) => {
  switch (type) {
    case 'speed':
      return 'bg-yellow-400 border-yellow-300 text-yellow-900';
    case 'kick':
      return 'bg-red-400 border-red-300 text-red-900';
    case 'size':
      return 'bg-blue-400 border-blue-300 text-blue-900';
    default:
      return 'bg-purple-400 border-purple-300 text-purple-900';
  }
};

export const PowerUpComponent: React.FC<PowerUpComponentProps> = ({ powerUps }) => {
  return (
    <div className="absolute inset-0 pointer-events-none">
      <AnimatePresence>
        {powerUps.map((powerUp) => (
          <motion.div
            key={powerUp.id}
            className={cn(
              "absolute w-8 h-8 rounded-full border-2 flex items-center justify-center text-lg font-bold shadow-lg",
              getPowerUpColor(powerUp.type)
            )}
            style={{
              left: powerUp.position.x,
              top: powerUp.position.y,
              transform: 'translate(-50%, -50%)',
            }}
            initial={{ scale: 0, opacity: 0, rotate: 0 }}
            animate={{
              scale: [1, 1.2, 1],
              opacity: 1,
              rotate: 360,
              boxShadow: [
                '0 0 10px rgba(255, 255, 255, 0.5)',
                '0 0 20px rgba(255, 255, 255, 0.8)',
                '0 0 10px rgba(255, 255, 255, 0.5)'
              ]
            }}
            exit={{ scale: 0, opacity: 0, rotate: 180 }}
            transition={{
              scale: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
              rotate: { duration: 4, repeat: Infinity, ease: 'linear' },
              boxShadow: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
              exit: { duration: 0.3 }
            }}
          >
            {getPowerUpIcon(powerUp.type)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

interface PlayerPowerUpIndicatorProps {
  playerId: 0 | 1;
  powerUps: Array<{ type: PowerUpType; timeLeft: number }>;
}

export const PlayerPowerUpIndicator: React.FC<PlayerPowerUpIndicatorProps> = ({ playerId, powerUps }) => {
  if (powerUps.length === 0) return null;

  return (
    <div
      className={cn(
        "absolute flex gap-1 z-50",
        playerId === 0 ? "top-16 left-4" : "top-16 right-4"
      )}
    >
      <AnimatePresence>
        {powerUps.map((powerUp, index) => (
          <motion.div
            key={`${powerUp.type}-${index}`}
            className={cn(
              "w-6 h-6 rounded border flex items-center justify-center text-xs font-bold shadow-md",
              getPowerUpColor(powerUp.type)
            )}
            initial={{ scale: 0, y: -20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0, y: -20, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {getPowerUpIcon(powerUp.type)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};