// All dimensions are based on a 1000x600 coordinate system.
// This makes physics calculations independent of screen size.
export const FIELD_WIDTH = 1000;
export const FIELD_HEIGHT = 600;
export const PLAYER_SIZE = 50;
export const PLAYER_ACCELERATION = 250; // pixels per second squared
export const PLAYER_MAX_VELOCITY = 8; // pixels per second
export const PLAYER_FRICTION = 0.85; // friction coefficient
export const PLAYER_MASS = 10;
export const BALL_SIZE = 30;
export const BALL_FRICTION = 0.95;
export const BALL_MAX_VELOCITY = 15; // pixels per second
export const BALL_MASS = 1;
export const KICK_FORCE = 300; // impulse force
export const GOAL_WIDTH = 10;
export const GOAL_HEIGHT = 180;
export const WINNING_SCORE = 5;
export const GAME_TIME_SECONDS = 180; // 3 minutes
export const COUNTDOWN_SECONDS = 3;
export const BALL_TRAIL_LENGTH = 8;