import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export interface Particle {
  id: string;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface ParticleSystemProps {
  particles: Particle[];
  onParticleComplete: (id: string) => void;
}

export const ParticleSystem: React.FC<ParticleSystemProps> = ({ particles, onParticleComplete }) => {
  return (
    <div className="absolute inset-0 pointer-events-none">
      <AnimatePresence>
        {particles.map((particle) => (
          <motion.div
            key={particle.id}
            className="absolute"
            style={{
              left: particle.x,
              top: particle.y,
              width: particle.size,
              height: particle.size,
              backgroundColor: particle.color,
              borderRadius: '50%',
              boxShadow: `0 0 ${particle.size}px ${particle.color}`,
            }}
            initial={{ opacity: 1, scale: 1 }}
            animate={{
              x: particle.velocityX * 60,
              y: particle.velocityY * 60,
              opacity: particle.life / particle.maxLife,
              scale: Math.max(0.1, particle.life / particle.maxLife),
            }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{
              duration: particle.maxLife / 1000,
              ease: 'easeOut',
            }}
            onAnimationComplete={() => onParticleComplete(particle.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

