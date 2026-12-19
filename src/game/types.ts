export type GameScene = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type PlayerVehicle = 'car' | 'bike';

export type EnemyKind = 'sedan' | 'suv' | 'taxi' | 'hatchback' | 'truck';

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

// Exact 3-lane geometry from the blueprint
export const ROAD_LEFT = 90;
export const ROAD_RIGHT = 630;
export const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT; // 540px -> 3 lanes of 180px
export const LANE_WIDTH = 180;
export const LANE_X = [180, 360, 540] as const;

export const PLAYER_Y = 1040;
export const BASE_ROAD_SPEED = 400;
export const BASE_ENEMY_SPEED = 500;
export const SPEED_STEP = 50;
export const SPEED_SCORE_INTERVAL = 50;
export const MAX_ENEMY_SPEED = 950;
export const SCORE_TICK_SECONDS = 0.2;
export const COIN_POINTS = 10;
export const NEAR_MISS_POINTS = 5;

export const HIGH_SCORE_STORAGE_KEY = 'highway_runner_high_score_v1';
export const SETTINGS_STORAGE_KEY = 'highway_runner_settings_v1';

export interface PlayerState {
  currentLane: 0 | 1 | 2;
  x: number;
  y: number;
  targetX: number;
  tilt: number; // radians
  width: number;
  height: number;
  vehicle: PlayerVehicle;
  invulnFlash: number;
  wheelPhase: number;
}

export interface EnemyCar {
  id: number;
  lane: 0 | 1 | 2;
  x: number;
  y: number;
  width: number;
  height: number;
  speedFactor: number; // slight per-vehicle variance
  kind: EnemyKind;
  color: string;
  accentColor: string;
  nearMissed: boolean;
  passed: boolean;
}

export interface Coin {
  id: number;
  lane: 0 | 1 | 2;
  x: number;
  y: number;
  radius: number;
  spinPhase: number;
  bobPhase: number;
  collected: boolean;
}

export interface SceneryProp {
  id: number;
  side: 'left' | 'right';
  x: number;
  y: number;
  kind: 'tree' | 'bush' | 'lamp' | 'signpost';
  scale: number;
  variant: number;
}

export interface Gantry {
  id: number;
  y: number;
  label: string;
  km: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke' | 'coin' | 'exhaust';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SkidMark {
  x: number;
  y: number;
  angle: number;
  length: number;
  alpha: number;
}

export interface HudSnapshot {
  scene: GameScene;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  coins: number;
  nearMisses: number;
  speedLevel: number;
  speedKmh: number;
  enemySpeed: number;
  vehicle: PlayerVehicle;
  muted: boolean;
  speedBanner: string | null;
  distanceKm: number;
}

export interface SavedSettings {
  muted: boolean;
  vehicle: PlayerVehicle;
}
