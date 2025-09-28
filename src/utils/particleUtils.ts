import type { Particle } from '@/components/ParticleSystem';

// Utility function to create particles
export const createParticles = (
  x: number,
  y: number,
  count: number = 8,
  color: string = '#ffffff',
  size: number = 4
): Particle[] => {
  const particles: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const speed = 2 + Math.random() * 3;
    const life = 300 + Math.random() * 200;

    particles.push({
      id: `particle-${Date.now()}-${i}`,
      x,
      y,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      color,
      size: size + Math.random() * 3,
      life,
      maxLife: life,
    });
  }

  return particles;
};

// Goal particles - more dramatic
export const createGoalParticles = (x: number, y: number): Particle[] => {
  const particles: Particle[] = [];
  const colors = ['#FFD700', '#FF6B35', '#F7931E', '#FFFF00', '#FF4500'];

  for (let i = 0; i < 20; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 5;
    const life = 500 + Math.random() * 300;

    particles.push({
      id: `goal-particle-${Date.now()}-${i}`,
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 6 + Math.random() * 8,
      life,
      maxLife: life,
    });
  }

  return particles;
};