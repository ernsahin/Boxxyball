import React, { useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { useGameStore, GameStore } from '@/game/store';
import * as C from '@/game/constants';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useShallow } from 'zustand/react/shallow';
import { useResize } from '@/hooks/use-resize';
import { useGameAudio } from '@/hooks/useGameAudio';
import { ParticleSystem } from '@/components/ParticleSystem';
import { createParticles, createGoalParticles } from '@/utils/particleUtils';
import { PowerUpComponent, PlayerPowerUpIndicator } from '@/components/PowerUpComponent';
import { Settings } from '@/components/Settings';
// --- Helper Functions for Physics ---
const applyFriction = (velocity: { x: number; y: number }, friction: number) => {
  velocity.x *= friction;
  velocity.y *= friction;
};
const checkPlayerBoundaries = (
  position: { x: number; y: number },
  velocity: { x: number; y: number },
  size: number,
  width: number,
  height: number
) => {
  const radius = size / 2;
  if (position.x - radius < 0) {
    position.x = radius;
    velocity.x *= -0.8;
  }
  if (position.x + radius > width) {
    position.x = width - radius;
    velocity.x *= -0.8;
  }
  if (position.y - radius < 0) {
    position.y = radius;
    velocity.y *= -0.8;
  }
  if (position.y + radius > height) {
    position.y = height - radius;
    velocity.y *= -0.8;
  }
};
const checkBallBoundaries = (
  position: { x: number; y: number },
  velocity: { x: number; y: number },
  size: number,
  onBounce?: () => void
) => {
  const radius = size / 2;
  const goalTop = (C.FIELD_HEIGHT - C.GOAL_HEIGHT) / 2;
  const goalBottom = (C.FIELD_HEIGHT + C.GOAL_HEIGHT) / 2;

  // Top and bottom walls with realistic bounce
  if (position.y - radius < 0) {
    position.y = radius;
    velocity.y *= -0.75; // More realistic bounce
    onBounce?.();
  }
  if (position.y + radius > C.FIELD_HEIGHT) {
    position.y = C.FIELD_HEIGHT - radius;
    velocity.y *= -0.75;
    onBounce?.();
  }

  // Left and right walls (only bounce if NOT in goal area)
  if (position.x - radius < 0) {
    if (position.y < goalTop || position.y > goalBottom) {
      position.x = radius;
      velocity.x *= -0.75;
      onBounce?.();
    }
  }
  if (position.x + radius > C.FIELD_WIDTH) {
    if (position.y < goalTop || position.y > goalBottom) {
      position.x = C.FIELD_WIDTH - radius;
      velocity.x *= -0.75;
      onBounce?.();
    }
  }
};
const checkPowerUpCollision = (
  player: { position: { x: number; y: number } },
  powerUp: { position: { x: number; y: number }; id: string },
  playerSize: number,
  powerUpSize: number
) => {
  const dx = powerUp.position.x - player.position.x;
  const dy = powerUp.position.y - player.position.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < (playerSize + powerUpSize) / 2;
};

const checkCollision = (
  obj1: { position: { x: number; y: number }; velocity: { x: number; y: number } },
  obj2: { position: { x: number; y: number }; velocity: { x: number; y: number } },
  size1: number,
  size2: number,
  mass1: number,
  mass2: number,
  onCollision?: () => void
) => {
  const radius1 = size1 / 2;
  const radius2 = size2 / 2;
  const dx = obj2.position.x - obj1.position.x;
  const dy = obj2.position.y - obj1.position.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance < radius1 + radius2) {
    // Trigger collision sound effect
    onCollision?.();
    const angle = Math.atan2(dy, dx);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    // Rotate velocities
    const v1 = { x: obj1.velocity.x * cos + obj1.velocity.y * sin, y: obj1.velocity.y * cos - obj1.velocity.x * sin };
    const v2 = { x: obj2.velocity.x * cos + obj2.velocity.y * sin, y: obj2.velocity.y * cos - obj2.velocity.x * sin };
    // Elastic collision formula
    const v1Final = { x: ((mass1 - mass2) * v1.x + 2 * mass2 * v2.x) / (mass1 + mass2), y: v1.y };
    const v2Final = { x: ((mass2 - mass1) * v2.x + 2 * mass1 * v1.x) / (mass1 + mass2), y: v2.y };
    // Rotate back
    obj1.velocity.x = v1Final.x * cos - v1Final.y * sin;
    obj1.velocity.y = v1Final.y * cos + v1Final.x * sin;
    obj2.velocity.x = v2Final.x * cos - v2Final.y * sin;
    obj2.velocity.y = v2Final.y * cos + v2Final.x * sin;
    // Apply kick force if a player hits the ball
    if (mass1 === C.PLAYER_MASS && mass2 === C.BALL_MASS) {
      const impulse = C.KICK_FORCE / C.BALL_MASS;
      // Add player velocity influence for better ball control
      const playerSpeed = Math.sqrt(obj1.velocity.x * obj1.velocity.x + obj1.velocity.y * obj1.velocity.y);
      const speedMultiplier = Math.max(0.3, Math.min(1.5, 1 + playerSpeed * 0.1));

      obj2.velocity.x += impulse * cos * speedMultiplier;
      obj2.velocity.y += impulse * sin * speedMultiplier;
    }
    // Separate overlapping objects
    const overlap = radius1 + radius2 - distance;
    obj1.position.x -= (overlap / 2) * cos;
    obj1.position.y -= (overlap / 2) * sin;
    obj2.position.x += (overlap / 2) * cos;
    obj2.position.y += (overlap / 2) * sin;
  }
};
// --- React Components ---
const Player = React.memo(({ id, color }: { id: 0 | 1; color: string }) => {
  const { player, keys, isPlaying } = useGameStore(useShallow(s => ({
    player: s.players[id],
    keys: s.keys,
    isPlaying: s.gameState === 'playing'
  })));

  const isMoving = isPlaying && (
    (id === 0 && (keys['w'] || keys['s'] || keys['a'] || keys['d'])) ||
    (id === 1 && (keys['arrowup'] || keys['arrowdown'] || keys['arrowleft'] || keys['arrowright']))
  );

  return (
    <motion.div
      className={cn("absolute rounded-lg drop-shadow-lg border-2 border-white/30", color)}
      style={{
        width: C.PLAYER_SIZE,
        height: C.PLAYER_SIZE,
        left: player.position.x,
        top: player.position.y,
        transform: 'translate(-50%, -50%)',
      }}
      animate={
        isMoving
          ? {
              scale: [1, 1.08, 1],
              boxShadow: ['0 4px 8px rgba(0,0,0,0.3)', '0 8px 16px rgba(0,0,0,0.5)', '0 4px 8px rgba(0,0,0,0.3)'],
              filter: ['brightness(1)', 'brightness(1.1)', 'brightness(1)']
            }
          : isPlaying
            ? { scale: [1, 1.01, 1] }
            : { scale: 0.95 }
      }
      transition={
        isMoving
          ? { duration: 0.25, repeat: Infinity, ease: 'easeInOut' }
          : isPlaying
            ? { duration: 3, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.1, ease: 'linear' }
      }
    />
  );
}, (prevProps, nextProps) => {
  // Custom comparison for better performance
  return prevProps.id === nextProps.id && prevProps.color === nextProps.color;
});
const BallTrail = React.memo(() => {
    const ballHistory = useGameStore(s => s.ballHistory);
    return (
        <>
            {ballHistory.map((pos, i) => (
                <div
                    key={i}
                    className="absolute bg-white/50 rounded-full"
                    style={{
                        width: C.BALL_SIZE * (i / ballHistory.length),
                        height: C.BALL_SIZE * (i / ballHistory.length),
                        left: pos.x,
                        top: pos.y,
                        transform: 'translate(-50%, -50%)',
                        opacity: i / ballHistory.length,
                    }}
                />
            ))}
        </>
    );
});
const Ball = React.memo(() => {
  const ball = useGameStore((s) => s.ball);
  const ballSpeed = Math.sqrt(ball.velocity.x * ball.velocity.x + ball.velocity.y * ball.velocity.y);
  const isMoving = ballSpeed > 1;

  return (
    <motion.div
      className="absolute bg-white rounded-full drop-shadow-lg border-2 border-marker-line/40"
      style={{
        width: C.BALL_SIZE,
        height: C.BALL_SIZE,
        left: ball.position.x,
        top: ball.position.y,
        transform: 'translate(-50%, -50%)',
        boxShadow: isMoving
          ? `0 0 ${Math.min(ballSpeed * 2, 15)}px rgba(255,255,255,0.6)`
          : '0 4px 8px rgba(0,0,0,0.3)'
      }}
      animate={isMoving ? {
        scale: [1, 1.03, 1],
        rotate: ball.velocity.x > 0 ? 360 : -360,
        filter: ['brightness(1)', 'brightness(1.15)', 'brightness(1)']
      } : { scale: 1, rotate: 0 }}
      transition={isMoving ? {
        scale: { duration: 0.15, repeat: Infinity },
        rotate: { duration: Math.max(0.3, 2 - ballSpeed * 0.1), repeat: Infinity, ease: 'linear' },
        filter: { duration: 0.15, repeat: Infinity }
      } : { duration: 0.2 }}
    />
  );
}, (prevProps, nextProps) => {
  // Ball is a singleton, no props to compare
  return false; // Always re-render since ball position changes frequently
});
const Scoreboard = React.memo(({ onSettingsClick }: { onSettingsClick: () => void }) => {
  const { score, timer, gameState } = useGameStore(useShallow(s => ({ score: s.score, timer: s.timer, gameState: s.gameState })));
  const { playClick } = useGameAudio();
  const minutes = Math.floor(timer / 60);
  const seconds = timer % 60;

  const handleSettingsClick = () => {
    playClick();
    onSettingsClick();
  };

  return (
    <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center text-marker-line font-display text-3xl md:text-5xl z-50 bg-cardboard-light/90 backdrop-blur-sm border-b border-marker-line/20">
      <div className="w-1/3 text-left text-team-one font-bold drop-shadow-lg flex items-center gap-2">
        <span>{score.team1}</span>
        <Button
          onClick={handleSettingsClick}
          variant="ghost"
          size="sm"
          className="text-marker-line hover:bg-marker-line/10 p-2 text-lg"
          title="Settings"
        >
          ⚙️
        </Button>
      </div>
      <div className="w-1/3 text-center text-2xl md:text-4xl font-semibold">
        {gameState === 'playing' || gameState === 'goal' ? `${minutes}:${seconds.toString().padStart(2, '0')}` : 'BoxxyBall'}
      </div>
      <div className="w-1/3 text-right text-team-two font-bold drop-shadow-lg">{score.team2}</div>
    </div>
  );
});
const GameOverlay = React.memo(() => {
    const { gameState, countdown, winner, actions } = useGameStore(useShallow(s => ({
        gameState: s.gameState,
        countdown: s.countdown,
        winner: s.winner,
        actions: s.actions,
    })));
    const { playClick } = useGameAudio();

    const overlayVariants: Variants = {
        hidden: { opacity: 0, scale: 0.8 },
        visible: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 300, damping: 20 } },
        exit: { opacity: 0, scale: 0.8, transition: { duration: 0.2 } },
    };
    return (
        <AnimatePresence>
            {gameState !== 'playing' && gameState !== 'goal' && (
                <motion.div
                    className="absolute inset-0 bg-cardboard-dark/50 flex items-center justify-center z-20"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <motion.div
                        className="text-center text-marker-line font-display"
                        variants={overlayVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                    >
                        {gameState === 'menu' && (
                            <>
                                <h1 className="text-6xl md:text-8xl drop-shadow-lg">BoxxyBall</h1>
                                <Button onClick={() => { playClick(); actions.startGame(); }} size="lg" className="mt-8 text-2xl px-8 py-6 bg-team-two hover:bg-team-two/90 text-white transition-transform hover:scale-105 active:scale-95">
                                    Start Game
                                </Button>
                            </>
                        )}
                        {gameState === 'countdown' && (
                            <h2 className="text-9xl drop-shadow-lg">{countdown}</h2>
                        )}
                        {gameState === 'gameOver' && (
                            <>
                                <h2 className="text-5xl md:text-7xl drop-shadow-lg">
                                    {winner ? `Player ${winner} Wins!` : "It's a Draw!"}
                                </h2>
                                <Button onClick={() => { playClick(); actions.playAgain(); }} size="lg" className="mt-8 text-2xl px-8 py-6 bg-team-one hover:bg-team-one/90 text-white transition-transform hover:scale-105 active:scale-95">
                                    Play Again
                                </Button>
                            </>
                        )}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
});
const ConfettiPiece = ({ color }: { color: string }) => {
    const x = Math.random() * 100;
    const y = Math.random() * -50 - 50;
    const rotate = Math.random() * 360;
    const scale = Math.random() * 0.5 + 0.5;
    return (
        <motion.div
            className="absolute w-3 h-5"
            style={{ left: `${x}%`, top: `${y}%`, backgroundColor: color, scale, rotate }}
            initial={{ opacity: 1, y: 0, rotate: 0 }}
            animate={{
                opacity: 0,
                y: 800,
                rotate: rotate + (Math.random() > 0.5 ? 360 : -360),
                transition: { duration: Math.random() * 2 + 2, ease: 'linear' }
            }}
        />
    );
};
const Confetti = ({ team }: { team: 1 | 2 | null }) => {
    const colors = team === 1 ? ['#4A90E2', '#A3C5ED'] : ['#F5A623', '#FADDAA'];
    if (!team) return null;
    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
            {Array.from({ length: 100 }).map((_, i) => (
                <ConfettiPiece key={i} color={colors[i % colors.length]} />
            ))}
        </div>
    );
};
const GoalFlash = React.memo(() => {
    const { gameState, lastGoalScoredBy } = useGameStore(useShallow(s => ({ gameState: s.gameState, lastGoalScoredBy: s.lastGoalScoredBy })));
    const teamColor = lastGoalScoredBy === 1 ? 'bg-team-one' : 'bg-team-two';
    const goalSide = lastGoalScoredBy === 1 ? 'right-0' : 'left-0';
    return (
        <AnimatePresence>
            {gameState === 'goal' && (
                <motion.div
                    className={cn("absolute top-1/2 -translate-y-1/2", teamColor, goalSide)}
                    style={{ width: C.GOAL_WIDTH, height: C.GOAL_HEIGHT }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.8, 0], transition: { duration: 0.8, times: [0, 0.1, 1] } }}
                />
            )}
        </AnimatePresence>
    );
});
const GoalCelebration = React.memo(() => {
    const { gameState, lastGoalScoredBy } = useGameStore(useShallow(s => ({ gameState: s.gameState, lastGoalScoredBy: s.lastGoalScoredBy })));
    const teamColor = lastGoalScoredBy === 1 ? 'bg-team-one' : 'bg-team-two';
    return (
        <AnimatePresence>
            {gameState === 'goal' && (
                <>
                    <motion.div
                        className={cn("absolute inset-0 pointer-events-none z-20", teamColor)}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 0.4, 0], transition: { duration: 1.5, times: [0, 0.1, 1] } }}
                        exit={{ opacity: 0 }}
                    />
                    <motion.div
                        className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1, transition: { duration: 0.3, ease: 'backOut' } }}
                        exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
                    >
                        <h2 className="text-8xl md:text-9xl font-display text-white drop-shadow-lg [text-shadow:_4px_4px_0_rgba(0,0,0,0.2)]">GOAL!</h2>
                    </motion.div>
                    <Confetti team={lastGoalScoredBy} />
                </>
            )}
        </AnimatePresence>
    );
});
export function HomePage() {
  const { setKeyDown, setKeyUp, addParticles, removeParticle, spawnPowerUp, collectPowerUp, updatePowerUps } = useGameStore(s => s.actions);
  const { gameState, particles, powerUps, players } = useGameStore(useShallow(s => ({
    gameState: s.gameState,
    particles: s.particles,
    powerUps: s.powerUps,
    players: s.players
  })));
  const { playKick, playGoal, playBounce, playClick } = useGameAudio();
  const gameLoopRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<number>(0);
  const powerUpSpawnTimer = useRef<number>(0);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const [showSettings, setShowSettings] = React.useState(false);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => setKeyDown(e.key);
    const handleKeyUp = (e: KeyboardEvent) => setKeyUp(e.key);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [setKeyDown, setKeyUp]);
  const onResize = useCallback((rect: DOMRect) => {
    if (gameAreaRef.current) {
        const scaleX = rect.width / C.FIELD_WIDTH;
        const scaleY = rect.height / C.FIELD_HEIGHT;
        const scale = Math.min(scaleX, scaleY);
        gameAreaRef.current.style.setProperty('--game-scale', `${scale}`);
    }
  }, []);
  useResize(gameAreaRef, onResize);
  useEffect(() => {
    const loop = (currentTime: number) => {
      if (lastTimeRef.current === 0) lastTimeRef.current = currentTime;
      const deltaTime = (currentTime - lastTimeRef.current) / 1000;
      lastTimeRef.current = currentTime;
      useGameStore.setState((state: GameStore) => {
        if (state.gameState !== 'playing') return;
        // Frame-rate independent acceleration-based controls
        const acceleration = C.PLAYER_ACCELERATION * deltaTime;

        // Player 1 Controls (WASD) - Acceleration based
        let p1AccelX = 0, p1AccelY = 0;
        if (state.keys['w']) p1AccelY -= 1;
        if (state.keys['s']) p1AccelY += 1;
        if (state.keys['a']) p1AccelX -= 1;
        if (state.keys['d']) p1AccelX += 1;

        // Player 2 Controls (Arrow Keys) - Acceleration based
        let p2AccelX = 0, p2AccelY = 0;
        if (state.keys['arrowup']) p2AccelY -= 1;
        if (state.keys['arrowdown']) p2AccelY += 1;
        if (state.keys['arrowleft']) p2AccelX -= 1;
        if (state.keys['arrowright']) p2AccelX += 1;

        // Apply acceleration to velocity
        state.players[0].velocity.x += p1AccelX * acceleration;
        state.players[0].velocity.y += p1AccelY * acceleration;
        state.players[1].velocity.x += p2AccelX * acceleration;
        state.players[1].velocity.y += p2AccelY * acceleration;
        // Update power-up timers
        updatePowerUps(deltaTime);

        // Spawn power-ups periodically
        powerUpSpawnTimer.current += deltaTime;
        if (powerUpSpawnTimer.current >= 10) { // Spawn every 10 seconds
          spawnPowerUp();
          powerUpSpawnTimer.current = 0;
        }

        // Update player positions and apply physics
        state.players.forEach((p, playerIndex) => {
          // Check for power-up effects
          const hasSpeedBoost = p.powerUps.some(pu => pu.type === 'speed');
          const speedMultiplier = hasSpeedBoost ? 1.5 : 1;

          // Apply velocity limits (modified by power-ups)
          const maxVelocity = C.PLAYER_MAX_VELOCITY * speedMultiplier;
          const speed = Math.sqrt(p.velocity.x * p.velocity.x + p.velocity.y * p.velocity.y);
          if (speed > maxVelocity) {
            p.velocity.x = (p.velocity.x / speed) * maxVelocity;
            p.velocity.y = (p.velocity.y / speed) * maxVelocity;
          }

          // Frame-rate independent position update
          p.position.x += p.velocity.x * deltaTime * 60; // scale for pixel movement
          p.position.y += p.velocity.y * deltaTime * 60;

          // Frame-rate independent friction
          const frictionFactor = Math.pow(C.PLAYER_FRICTION, deltaTime * 60);
          p.velocity.x *= frictionFactor;
          p.velocity.y *= frictionFactor;

          checkPlayerBoundaries(p.position, p.velocity, C.PLAYER_SIZE, C.FIELD_WIDTH, C.FIELD_HEIGHT);

          // Check power-up collision
          state.powerUps.forEach((powerUp) => {
            if (checkPowerUpCollision(p, powerUp, C.PLAYER_SIZE, 32)) {
              playClick();
              addParticles(createParticles(powerUp.position.x, powerUp.position.y, 8, '#FFD700', 4));
              collectPowerUp(powerUp.id, playerIndex as 0 | 1);
            }
          });

          // Ball collision with power-up effects
          const hasKickBoost = p.powerUps.some(pu => pu.type === 'kick');
          checkCollision(p, state.ball, C.PLAYER_SIZE, C.BALL_SIZE, C.PLAYER_MASS, C.BALL_MASS, () => {
            playKick();
            const particleColor = hasKickBoost ? '#FF4500' : '#ffffff';
            const particleCount = hasKickBoost ? 10 : 6;
            addParticles(createParticles(state.ball.position.x, state.ball.position.y, particleCount, particleColor, 3));

            // Apply kick boost effect
            if (hasKickBoost) {
              const angle = Math.atan2(state.ball.position.y - p.position.y, state.ball.position.x - p.position.x);
              const boost = 100;
              state.ball.velocity.x += Math.cos(angle) * boost;
              state.ball.velocity.y += Math.sin(angle) * boost;
            }
          });
        });
        checkCollision(state.players[0], state.players[1], C.PLAYER_SIZE, C.PLAYER_SIZE, C.PLAYER_MASS, C.PLAYER_MASS);
        // Update ball position with frame-rate independence
        // Apply velocity limits to ball
        const ballSpeed = Math.sqrt(state.ball.velocity.x * state.ball.velocity.x + state.ball.velocity.y * state.ball.velocity.y);
        if (ballSpeed > C.BALL_MAX_VELOCITY) {
          state.ball.velocity.x = (state.ball.velocity.x / ballSpeed) * C.BALL_MAX_VELOCITY;
          state.ball.velocity.y = (state.ball.velocity.y / ballSpeed) * C.BALL_MAX_VELOCITY;
        }

        // Frame-rate independent ball movement
        state.ball.position.x += state.ball.velocity.x * deltaTime * 60;
        state.ball.position.y += state.ball.velocity.y * deltaTime * 60;

        // Frame-rate independent ball friction
        const ballFrictionFactor = Math.pow(C.BALL_FRICTION, deltaTime * 60);
        state.ball.velocity.x *= ballFrictionFactor;
        state.ball.velocity.y *= ballFrictionFactor;
        // Update ball history for trail
        state.ballHistory.unshift({ ...state.ball.position });
        if (state.ballHistory.length > C.BALL_TRAIL_LENGTH) {
            state.ballHistory.pop();
        }
        // --- RELIABLE GOAL DETECTION ---
        const goalTop = (C.FIELD_HEIGHT - C.GOAL_HEIGHT) / 2;
        const goalBottom = (C.FIELD_HEIGHT + C.GOAL_HEIGHT) / 2;

        // Check goals only when ball is within goal area vertically
        if (state.ball.position.y >= goalTop && state.ball.position.y <= goalBottom) {
          // Left goal (Team 2 scores) - use a margin for reliable detection
          if (state.ball.position.x <= 5) {
            playGoal();
            addParticles(createGoalParticles(state.ball.position.x, state.ball.position.y));
            // Use setTimeout to ensure state update happens outside of current render cycle
            setTimeout(() => {
              useGameStore.getState().actions.goalScored(2);
            }, 0);
            return;
          }
          // Right goal (Team 1 scores) - use a margin for reliable detection
          else if (state.ball.position.x >= C.FIELD_WIDTH - 5) {
            playGoal();
            addParticles(createGoalParticles(state.ball.position.x, state.ball.position.y));
            setTimeout(() => {
              useGameStore.getState().actions.goalScored(1);
            }, 0);
            return;
          }
        }
        // --- BALL BOUNDARY AND PHYSICS (PRIORITY 2) ---
        checkBallBoundaries(state.ball.position, state.ball.velocity, C.BALL_SIZE, playBounce);
      });
      gameLoopRef.current = requestAnimationFrame(loop);
    };
    gameLoopRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(gameLoopRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = window.setInterval(() => {
        useGameStore.setState(state => {
            if (state.gameState === 'playing' && state.timer > 0) {
                state.timer -= 1;
                if (state.timer <= 0) {
                    state.gameState = 'gameOver';
                    if (state.score.team1 > state.score.team2) state.winner = 1;
                    else if (state.score.team2 > state.score.team1) state.winner = 2;
                    else state.winner = null; // Draw
                }
            }
        });
    }, 1000);
    return () => clearInterval(timerIntervalRef.current);
  }, []);
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-cardboard-light p-4 overflow-hidden">
      <motion.div
        className="w-full max-w-7xl aspect-[1000/600] relative"
        animate={gameState === 'goal' ? {
            x: [0, -12, 12, -8, 8, -4, 4, 0],
            y: [0, 4, -4, 3, -3, 2, -2, 0],
            scale: [1, 1.03, 0.98, 1.02, 0.99, 1.01, 1],
            rotate: [0, 1, -1, 0.5, -0.5, 0],
            transition: { duration: 0.8, ease: "easeOut" }
        } : gameState === 'playing' ? {
            scale: [1, 1.005, 1],
            transition: { duration: 4, repeat: Infinity, ease: "easeInOut" }
        } : {}}
      >
        <div ref={gameAreaRef} className="absolute inset-0 bg-cardboard-dark rounded-2xl shadow-inner overflow-hidden flex items-center justify-center">
          <div className="relative" style={{ width: C.FIELD_WIDTH, height: C.FIELD_HEIGHT, transform: 'scale(var(--game-scale, 1))', transformOrigin: 'center center' }}>
            {/* Field Markings with enhanced glow */}
            <motion.div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 border-4 border-marker-line/40 rounded-full"
              animate={gameState === 'playing' ? {
                boxShadow: [
                  '0 0 10px rgba(139, 69, 19, 0.3)',
                  '0 0 20px rgba(139, 69, 19, 0.5)',
                  '0 0 10px rgba(139, 69, 19, 0.3)'
                ]
              } : {}}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-full bg-marker-line/40"
              animate={gameState === 'playing' ? {
                boxShadow: [
                  '0 0 5px rgba(139, 69, 19, 0.3)',
                  '0 0 15px rgba(139, 69, 19, 0.5)',
                  '0 0 5px rgba(139, 69, 19, 0.3)'
                ]
              } : {}}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />
            {/* Enhanced Goals with animations */}
            <motion.div
              className="absolute left-0 top-1/2 -translate-y-1/2 bg-team-one/20 border-2 border-team-one/40"
              style={{ width: C.GOAL_WIDTH, height: C.GOAL_HEIGHT }}
              animate={gameState === 'playing' ? {
                boxShadow: [
                  '0 0 15px rgba(74, 144, 226, 0.3)',
                  '0 0 25px rgba(74, 144, 226, 0.5)',
                  '0 0 15px rgba(74, 144, 226, 0.3)'
                ]
              } : {}}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              className="absolute right-0 top-1/2 -translate-y-1/2 bg-team-two/20 border-2 border-team-two/40"
              style={{ width: C.GOAL_WIDTH, height: C.GOAL_HEIGHT }}
              animate={gameState === 'playing' ? {
                boxShadow: [
                  '0 0 15px rgba(245, 166, 35, 0.3)',
                  '0 0 25px rgba(245, 166, 35, 0.5)',
                  '0 0 15px rgba(245, 166, 35, 0.3)'
                ]
              } : {}}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            />
            <GoalFlash />
            <div className="absolute inset-0">
              <Player id={0} color="bg-team-one" />
              <Player id={1} color="bg-team-two" />
              <BallTrail />
              <Ball />
              <PowerUpComponent powerUps={powerUps} onCollect={collectPowerUp} />
              <ParticleSystem particles={particles} onParticleComplete={removeParticle} />
            </div>
          </div>
        </div>
        <Scoreboard onSettingsClick={() => setShowSettings(true)} />
        <PlayerPowerUpIndicator playerId={0} powerUps={players[0].powerUps} />
        <PlayerPowerUpIndicator playerId={1} powerUps={players[1].powerUps} />
        <Settings isOpen={showSettings} onClose={() => setShowSettings(false)} />
        <GameOverlay />
        <GoalCelebration />
      </motion.div>
      <footer className="mt-4 text-center text-marker-line/60">
        <p>Player 1: WASD | Player 2: Arrow Keys</p>
      </footer>
    </main>
  );
}