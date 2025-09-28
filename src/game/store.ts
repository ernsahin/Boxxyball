import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import {
  FIELD_WIDTH,
  FIELD_HEIGHT,
  WINNING_SCORE,
  GAME_TIME_SECONDS,
  COUNTDOWN_SECONDS,
} from './constants';
import type { Particle } from '@/components/ParticleSystem';
export type GameState = 'menu' | 'countdown' | 'playing' | 'goal' | 'gameOver';
export type PowerUpType = 'speed' | 'kick' | 'size';
export type PowerUp = {
  id: string;
  type: PowerUpType;
  position: Vector;
  duration: number;
  collected: boolean;
};
export type PlayerPowerUp = {
  type: PowerUpType;
  timeLeft: number;
};
export type Vector = {
  x: number;
  y: number;
};
export type Player = {
  position: Vector;
  velocity: Vector;
  powerUps: PlayerPowerUp[];
};
export type Ball = {
  position: Vector;
  velocity: Vector;
};
export type Score = {
  team1: number;
  team2: number;
};
export type GameStore = {
  gameState: GameState;
  score: Score;
  timer: number;
  countdown: number;
  winner: 1 | 2 | null;
  lastGoalScoredBy: 1 | 2 | null;
  players: [Player, Player];
  ball: Ball;
  ballHistory: Vector[];
  particles: Particle[];
  powerUps: PowerUp[];
  keys: Record<string, boolean>;
  actions: {
    startGame: () => void;
    playAgain: () => void;
    update: () => void;
    goalScored: (team: 1 | 2) => void;
    setKeyDown: (key: string) => void;
    setKeyUp: (key: string) => void;
    resetPositions: () => void;
    addParticles: (particles: Particle[]) => void;
    removeParticle: (id: string) => void;
    spawnPowerUp: () => void;
    collectPowerUp: (powerUpId: string, playerId: 0 | 1) => void;
    updatePowerUps: (deltaTime: number) => void;
  };
};
const initialPlayer1Pos = { x: FIELD_WIDTH / 4, y: FIELD_HEIGHT / 2 };
const initialPlayer2Pos = { x: (FIELD_WIDTH * 3) / 4, y: FIELD_HEIGHT / 2 };
const initialBallPos = { x: FIELD_WIDTH / 2, y: FIELD_HEIGHT / 2 };
export const useGameStore = create<GameStore>()(
  immer((set, get) => ({
    gameState: 'menu',
    score: { team1: 0, team2: 0 },
    timer: GAME_TIME_SECONDS,
    countdown: COUNTDOWN_SECONDS,
    winner: null,
    lastGoalScoredBy: null,
    players: [
      { position: { ...initialPlayer1Pos }, velocity: { x: 0, y: 0 }, powerUps: [] },
      { position: { ...initialPlayer2Pos }, velocity: { x: 0, y: 0 }, powerUps: [] },
    ],
    ball: { position: { ...initialBallPos }, velocity: { x: 0, y: 0 } },
    ballHistory: [],
    particles: [],
    powerUps: [],
    keys: {},
    actions: {
      startGame: () => {
        set((state) => {
          state.gameState = 'countdown';
          state.timer = GAME_TIME_SECONDS;
          state.countdown = COUNTDOWN_SECONDS;
        });
        const countdownInterval = setInterval(() => {
          set((state) => {
            state.countdown -= 1;
            if (state.countdown <= 0) {
              clearInterval(countdownInterval);
              state.gameState = 'playing';
            }
          });
        }, 1000);
      },
      playAgain: () => {
        get().actions.resetPositions();
        set((state) => {
          state.gameState = 'menu';
          state.score = { team1: 0, team2: 0 };
          state.winner = null;
          state.lastGoalScoredBy = null;
          state.ballHistory = [];
        });
      },
      goalScored: (team) => {
        set((state) => {
          if (state.gameState !== 'playing') return;
          if (team === 1) state.score.team1 += 1;
          else state.score.team2 += 1;
          state.gameState = 'goal';
          state.lastGoalScoredBy = team;
          if (state.score.team1 >= WINNING_SCORE) {
            state.winner = 1;
            state.gameState = 'gameOver';
          } else if (state.score.team2 >= WINNING_SCORE) {
            state.winner = 2;
            state.gameState = 'gameOver';
          } else {
            setTimeout(() => {
              get().actions.resetPositions();
              set((s) => { s.gameState = 'playing'; });
            }, 2000);
          }
        });
      },
      resetPositions: () => {
        set((state) => {
          state.players[0].position = { ...initialPlayer1Pos };
          state.players[0].velocity = { x: 0, y: 0 };
          state.players[0].powerUps = [];
          state.players[1].position = { ...initialPlayer2Pos };
          state.players[1].velocity = { x: 0, y: 0 };
          state.players[1].powerUps = [];
          state.ball.position = { ...initialBallPos };
          state.ball.velocity = { x: 0, y: 0 };
          state.ballHistory = [];
        });
      },
      setKeyDown: (key) => set((state) => { state.keys[key.toLowerCase()] = true; }),
      setKeyUp: (key) => set((state) => { state.keys[key.toLowerCase()] = false; }),
      addParticles: (particles) => set((state) => {
        state.particles.push(...particles);
      }),
      removeParticle: (id) => set((state) => {
        state.particles = state.particles.filter(p => p.id !== id);
      }),
      spawnPowerUp: () => set((state) => {
        if (state.powerUps.length < 2) { // Limit to 2 power-ups on field
          const types: PowerUpType[] = ['speed', 'kick', 'size'];
          const type = types[Math.floor(Math.random() * types.length)];
          const newPowerUp: PowerUp = {
            id: `powerup-${Date.now()}`,
            type,
            position: {
              x: Math.random() * (FIELD_WIDTH - 100) + 50,
              y: Math.random() * (FIELD_HEIGHT - 100) + 50
            },
            duration: 15000, // 15 seconds
            collected: false
          };
          state.powerUps.push(newPowerUp);
        }
      }),
      collectPowerUp: (powerUpId, playerId) => set((state) => {
        const powerUpIndex = state.powerUps.findIndex(p => p.id === powerUpId);
        if (powerUpIndex >= 0) {
          const powerUp = state.powerUps[powerUpIndex];
          state.players[playerId].powerUps.push({
            type: powerUp.type,
            timeLeft: 5000 // 5 seconds duration
          });
          state.powerUps.splice(powerUpIndex, 1);
        }
      }),
      updatePowerUps: (deltaTime) => set((state) => {
        // Update power-up timers on field
        state.powerUps.forEach(powerUp => {
          powerUp.duration -= deltaTime * 1000;
        });
        state.powerUps = state.powerUps.filter(p => p.duration > 0);

        // Update player power-up timers
        state.players.forEach(player => {
          player.powerUps.forEach(powerUp => {
            powerUp.timeLeft -= deltaTime * 1000;
          });
          player.powerUps = player.powerUps.filter(p => p.timeLeft > 0);
        });
      }),
      update: () => {
        // This function is implemented inside the game loop in HomePage.tsx
      },
    },
  }))
);