import { GameAudio } from './audio';
import { HighwayRenderer } from './renderer';
import {
  BASE_ENEMY_SPEED,
  BASE_ROAD_SPEED,
  COIN_POINTS,
  Coin,
  EnemyCar,
  EnemyKind,
  FloatingText,
  GAME_HEIGHT,
  GAME_WIDTH,
  GameScene,
  Gantry,
  HIGH_SCORE_STORAGE_KEY,
  HudSnapshot,
  LANE_X,
  MAX_ENEMY_SPEED,
  NEAR_MISS_POINTS,
  Particle,
  PLAYER_Y,
  PlayerState,
  PlayerVehicle,
  ROAD_LEFT,
  ROAD_RIGHT,
  SETTINGS_STORAGE_KEY,
  SavedSettings,
  SCORE_TICK_SECONDS,
  SPEED_SCORE_INTERVAL,
  SPEED_STEP,
  SceneryProp,
  SkidMark,
} from './types';

const ENEMY_PALETTES: Record<EnemyKind, Array<{ color: string; accent: string }>> = {
  sedan: [
    { color: '#2563eb', accent: '#1e3a8a' },
    { color: '#0d9488', accent: '#115e59' },
    { color: '#64748b', accent: '#334155' },
    { color: '#e2e8f0', accent: '#94a3b8' },
  ],
  suv: [
    { color: '#334155', accent: '#0f172a' },
    { color: '#15803d', accent: '#14532d' },
    { color: '#92400e', accent: '#451a03' },
  ],
  taxi: [{ color: '#facc15', accent: '#a16207' }],
  hatchback: [
    { color: '#ea580c', accent: '#9a3412' },
    { color: '#0284c7', accent: '#075985' },
    { color: '#e5e7eb', accent: '#9ca3af' },
  ],
  truck: [
    { color: '#1d4ed8', accent: '#ef4444' },
    { color: '#047857', accent: '#f59e0b' },
  ],
};

const HIGHWAY_LABELS = ['NH-48 EXPRESS', 'COASTAL WAY', 'RING ROAD', 'METRO FLYOVER'];

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSettings(): SavedSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { muted: false, vehicle: 'car' };
    const parsed = JSON.parse(raw) as Partial<SavedSettings>;
    return {
      muted: Boolean(parsed.muted),
      vehicle: parsed.vehicle === 'bike' ? 'bike' : 'car',
    };
  } catch {
    return { muted: false, vehicle: 'car' };
  }
}

function saveSettings(settings: SavedSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export class HighwayGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new HighwayRenderer();
  private audio: GameAudio;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private lastHudEmit = 0;

  private scene: GameScene = 'START';
  private score = 0;
  private bestScore = 0;
  private isNewBest = false;
  private coinsCollected = 0;
  private nearMisses = 0;
  private speedLevel = 0;
  private distancePx = 0;
  private roadOffset = 0;

  private scoreTimer = 0;
  private spawnTimer = 0;
  private coinTimer = 0;
  private sceneryTimer = 0;
  private gantryTimer = 0;
  private exhaustTimer = 0;
  private gantryCount = 1;
  private entityId = 1;

  private hitStopTimer = 0;
  private crashDelayTimer = 0;
  private isCrashing = false;
  private shakeIntensity = 0;
  private crashFlash = 0;
  private speedBanner: string | null = null;
  private speedBannerTimer = 0;

  private player: PlayerState;
  private enemies: EnemyCar[] = [];
  private coins: Coin[] = [];
  private props: SceneryProp[] = [];
  private gantries: Gantry[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private skidMarks: SkidMark[] = [];

  private settings: SavedSettings;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.bestScore = loadBestScore();
    this.settings = loadSettings();
    this.audio = new GameAudio(this.settings.muted);

    this.player = this.createPlayer(this.settings.vehicle);
    this.seedScenery();
    this.configureCanvas();
    this.emitHud(true);
  }

  private createPlayer(vehicle: PlayerVehicle): PlayerState {
    return {
      currentLane: 1,
      x: LANE_X[1],
      y: PLAYER_Y,
      targetX: LANE_X[1],
      tilt: 0,
      width: vehicle === 'bike' ? 32 : 60,
      height: vehicle === 'bike' ? 92 : 122,
      vehicle,
      invulnFlash: 0,
      wheelPhase: 0,
    };
  }

  private configureCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = GAME_WIDTH * dpr;
    this.canvas.height = GAME_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.update(dt);
      this.render();

      if (now - this.lastHudEmit > 60) {
        this.emitHud(false);
        this.lastHudEmit = now;
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.stopEngine();
  }

  public startGame(): void {
    this.audio.unlock();
    this.audio.playClick();

    this.scene = 'PLAYING';
    this.score = 0;
    this.isNewBest = false;
    this.coinsCollected = 0;
    this.nearMisses = 0;
    this.speedLevel = 0;
    this.distancePx = 0;
    this.scoreTimer = 0;
    this.spawnTimer = 0.5;
    this.coinTimer = 0.9;
    this.gantryTimer = 5.5;
    this.exhaustTimer = 0;
    this.hitStopTimer = 0;
    this.crashDelayTimer = 0;
    this.isCrashing = false;
    this.shakeIntensity = 0;
    this.crashFlash = 0;
    this.speedBanner = null;
    this.speedBannerTimer = 0;

    this.player = this.createPlayer(this.settings.vehicle);
    this.enemies = [];
    this.coins = [];
    this.particles = [];
    this.floatingTexts = [];
    this.skidMarks = [];
    this.gantries = [
      {
        id: this.entityId++,
        y: -260,
        label: HIGHWAY_LABELS[0],
        km: 1,
      },
    ];
    this.gantryCount = 2;

    this.audio.startEngine();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.isCrashing) return;
    this.audio.unlock();
    if (this.scene === 'PLAYING') {
      this.scene = 'PAUSED';
      this.audio.playClick();
      this.audio.updateEngine(0, false, this.player.vehicle);
      this.emitHud(true);
    } else if (this.scene === 'PAUSED') {
      this.scene = 'PLAYING';
      this.audio.playClick();
      this.emitHud(true);
    }
  }

  public returnToMenu(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.audio.stopEngine();
    this.scene = 'START';
    this.isCrashing = false;
    this.crashDelayTimer = 0;
    this.enemies = [];
    this.coins = [];
    this.particles = [];
    this.floatingTexts = [];
    this.skidMarks = [];
    this.player = this.createPlayer(this.settings.vehicle);
    this.emitHud(true);
  }

  public setVehicle(vehicle: PlayerVehicle): void {
    this.audio.unlock();
    this.audio.playClick();
    this.settings = { ...this.settings, vehicle };
    saveSettings(this.settings);
    this.player.vehicle = vehicle;
    this.player.width = vehicle === 'bike' ? 32 : 60;
    this.player.height = vehicle === 'bike' ? 92 : 122;
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const nextMuted = !this.settings.muted;
    this.settings = { ...this.settings, muted: nextMuted };
    saveSettings(this.settings);
    this.audio.setMuted(nextMuted);
    if (!nextMuted && this.scene === 'PLAYING') {
      this.audio.startEngine();
    }
    this.emitHud(true);
  }

  public moveLeft(): void {
    if (this.scene !== 'PLAYING' || this.isCrashing) return;
    if (this.player.currentLane > 0) {
      this.audio.unlock();
      this.player.currentLane = (this.player.currentLane - 1) as 0 | 1 | 2;
      this.player.targetX = LANE_X[this.player.currentLane];
      this.audio.playLaneShift();
    }
  }

  public moveRight(): void {
    if (this.scene !== 'PLAYING' || this.isCrashing) return;
    if (this.player.currentLane < 2) {
      this.audio.unlock();
      this.player.currentLane = (this.player.currentLane + 1) as 0 | 1 | 2;
      this.player.targetX = LANE_X[this.player.currentLane];
      this.audio.playLaneShift();
    }
  }

  private getCurrentEnemySpeed(): number {
    return Math.min(MAX_ENEMY_SPEED, BASE_ENEMY_SPEED + this.speedLevel * SPEED_STEP);
  }

  private getCurrentRoadSpeed(): number {
    return BASE_ROAD_SPEED + this.speedLevel * (SPEED_STEP * 0.85);
  }

  private getSpeedRatio(): number {
    return (this.getCurrentEnemySpeed() - BASE_ENEMY_SPEED) / (MAX_ENEMY_SPEED - BASE_ENEMY_SPEED);
  }

  private seedScenery(): void {
    this.props = [];
    for (let y = -100; y < GAME_HEIGHT + 160; y += 160) {
      this.spawnSceneryPair(y);
    }
  }

  private spawnSceneryPair(y: number): void {
    // Left shoulder
    const leftRoll = Math.random();
    if (leftRoll < 0.65) {
      this.props.push({
        id: this.entityId++,
        side: 'left',
        x: 24 + Math.random() * 20,
        y: y + (Math.random() - 0.5) * 40,
        kind: Math.random() < 0.72 ? 'tree' : 'bush',
        scale: 0.78 + Math.random() * 0.36,
        variant: Math.floor(Math.random() * 3),
      });
    } else {
      this.props.push({
        id: this.entityId++,
        side: 'left',
        x: ROAD_LEFT - 32,
        y,
        kind: 'lamp',
        scale: 1,
        variant: 0,
      });
    }

    // Right shoulder
    const rightRoll = Math.random();
    if (rightRoll < 0.65) {
      this.props.push({
        id: this.entityId++,
        side: 'right',
        x: ROAD_RIGHT + 46 + Math.random() * 22,
        y: y + (Math.random() - 0.5) * 40,
        kind: Math.random() < 0.72 ? 'tree' : 'bush',
        scale: 0.78 + Math.random() * 0.36,
        variant: Math.floor(Math.random() * 3),
      });
    } else {
      this.props.push({
        id: this.entityId++,
        side: 'right',
        x: ROAD_RIGHT + 32,
        y,
        kind: 'lamp',
        scale: 1,
        variant: 0,
      });
    }
  }

  private update(dt: number): void {
    this.time += dt;

    if (this.scene === 'PAUSED') {
      return;
    }

    // Hit-stop freeze frame right after crash impact
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 18);
      return;
    }

    // Decay screen shake & crash flash
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 36);
    }
    if (this.crashFlash > 0) {
      this.crashFlash = Math.max(0, this.crashFlash - dt * 2.1);
    }
    if (this.speedBannerTimer > 0) {
      this.speedBannerTimer -= dt;
      if (this.speedBannerTimer <= 0) {
        this.speedBanner = null;
      }
    }

    // Ambient scrolling backdrop on START scene
    if (this.scene === 'START') {
      const demoSpeed = 300;
      this.roadOffset += demoSpeed * dt;
      this.updateScenery(demoSpeed, dt);
      this.updateGantries(demoSpeed, dt);
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnDemoTraffic();
        this.spawnTimer = 1.6;
      }
      for (const e of this.enemies) {
        e.y += (demoSpeed + 90) * e.speedFactor * dt;
      }
      this.enemies = this.enemies.filter((e) => e.y < GAME_HEIGHT + 220);
      this.player.x = LANE_X[1] + Math.sin(this.time * 0.9) * 18;
      this.player.tilt = Math.cos(this.time * 0.9) * 0.035;
      return;
    }

    // Crash sequence delay before showing GameOverScene
    if (this.isCrashing) {
      this.crashDelayTimer -= dt;
      this.updateParticles(dt, 40);
      this.updateFloatingTexts(dt);
      if (this.crashDelayTimer <= 0) {
        this.isCrashing = false;
        this.scene = 'GAME_OVER';
        this.audio.stopEngine();
        this.emitHud(true);
      }
      return;
    }

    if (this.scene === 'GAME_OVER') {
      this.updateParticles(dt, 0);
      this.updateFloatingTexts(dt);
      return;
    }

    // === ACTIVE PLAYING ===
    const roadSpeed = this.getCurrentRoadSpeed();
    const enemySpeed = this.getCurrentEnemySpeed();
    const speedRatio = this.getSpeedRatio();

    this.audio.updateEngine(speedRatio, true, this.player.vehicle);

    this.roadOffset += roadSpeed * dt;
    this.distancePx += roadSpeed * dt;

    // Smooth spring lane interpolation + subtle steering tilt
    const dx = this.player.targetX - this.player.x;
    const lerpFactor = 1 - Math.exp(-16 * dt);
    this.player.x += dx * lerpFactor;
    const targetTilt = Math.max(-0.2, Math.min(0.2, dx * 0.0022));
    this.player.tilt += (targetTilt - this.player.tilt) * (1 - Math.exp(-14 * dt));

    // Exhaust puffs
    this.exhaustTimer -= dt;
    if (this.exhaustTimer <= 0) {
      this.exhaustTimer = this.player.vehicle === 'bike' ? 0.08 : 0.06;
      this.particles.push({
        x: this.player.x + (this.player.vehicle === 'bike' ? 12 : Math.random() > 0.5 ? -16 : 16),
        y: this.player.y + (this.player.vehicle === 'bike' ? 48 : 66),
        vx: (Math.random() - 0.5) * 18,
        vy: 85 + Math.random() * 40,
        size: 3 + Math.random() * 3,
        color: 'rgba(220,225,230,0.6)',
        alpha: 0.34,
        life: 0,
        maxLife: 0.36,
        kind: 'exhaust',
      });
    }

    // Score progression (+1 every 0.2s)
    this.scoreTimer += dt;
    while (this.scoreTimer >= SCORE_TICK_SECONDS) {
      this.scoreTimer -= SCORE_TICK_SECONDS;
      this.addScore(1);
    }

    // Enemy spawning (scaled tighter as speed rises, always fair!)
    const spawnInterval = Math.max(0.68, 1.2 - this.speedLevel * 0.055);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnEnemyWave();
      this.spawnTimer = spawnInterval * (0.9 + Math.random() * 0.22);
    }

    // Coin spawning
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.spawnCoins();
      this.coinTimer = 1.9 + Math.random() * 1.1;
    }

    // Overhead gantries
    this.gantryTimer -= dt;
    if (this.gantryTimer <= 0) {
      this.gantries.push({
        id: this.entityId++,
        y: -160,
        label: HIGHWAY_LABELS[(this.gantryCount - 1) % HIGHWAY_LABELS.length],
        km: this.gantryCount,
      });
      this.gantryCount += 1;
      this.gantryTimer = 9 + Math.random() * 3;
    }

    this.updateScenery(roadSpeed, dt);
    this.updateGantries(roadSpeed, dt);
    this.updateSkidMarks(roadSpeed, dt);

    // Move & collide coins
    for (const coin of this.coins) {
      coin.y += roadSpeed * 1.05 * dt;
      if (!coin.collected) {
        const distX = Math.abs(coin.x - this.player.x);
        const distY = Math.abs(coin.y - this.player.y);
        if (distX < this.player.width * 0.65 + coin.radius && distY < this.player.height * 0.55 + coin.radius) {
          coin.collected = true;
          this.coinsCollected += 1;
          this.addScore(COIN_POINTS);
          this.audio.playCoin();
          this.spawnCoinBurst(coin.x, coin.y);
          this.floatingTexts.push({
            x: coin.x,
            y: coin.y - 20,
            vy: -95,
            text: `+${COIN_POINTS}`,
            color: '#fde047',
            life: 0,
            maxLife: 0.72,
            scale: 1,
          });
        }
      }
    }
    this.coins = this.coins.filter((c) => !c.collected && c.y < GAME_HEIGHT + 80);

    // Move & collide enemies
    for (const enemy of this.enemies) {
      enemy.y += enemySpeed * enemy.speedFactor * dt;

      // Forgiving inner hitbox so near-misses feel awesome!
      const hitW = (this.player.width + enemy.width) * 0.41;
      const hitH = (this.player.height + enemy.height) * 0.43;
      const distX = Math.abs(enemy.x - this.player.x);
      const distY = Math.abs(enemy.y - this.player.y);

      if (distX < hitW && distY < hitH) {
        this.triggerCrash(enemy);
        return;
      }

      // Near-miss bonus when brushing past in an adjacent lane
      if (!enemy.nearMissed && enemy.y > this.player.y + enemy.height * 0.15 && enemy.y < this.player.y + 150) {
        if (Math.abs(enemy.lane - this.player.currentLane) === 1 && distX < 210) {
          enemy.nearMissed = true;
          this.nearMisses += 1;
          this.addScore(NEAR_MISS_POINTS);
          this.audio.playNearMiss();
          this.floatingTexts.push({
            x: (enemy.x + this.player.x) / 2,
            y: this.player.y - 68,
            vy: -80,
            text: `CLOSE +${NEAR_MISS_POINTS}`,
            color: '#6ee7b7',
            life: 0,
            maxLife: 0.85,
            scale: 0.92,
          });
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.y < GAME_HEIGHT + 220);

    this.updateParticles(dt, roadSpeed * 0.2);
    this.updateFloatingTexts(dt);
  }

  private addScore(points: number): void {
    this.score += points;

    // Speed progression every 50 points
    const newLevel = Math.floor(this.score / SPEED_SCORE_INTERVAL);
    if (newLevel > this.speedLevel && this.getCurrentEnemySpeed() < MAX_ENEMY_SPEED) {
      this.speedLevel = newLevel;
      this.speedBanner = `स्पीड +${SPEED_STEP}`;
      this.speedBannerTimer = 1.6;
      this.audio.playSpeedUp();
      this.emitHud(true);
    }

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      saveBestScore(this.bestScore);
    }
  }

  private spawnEnemyWave(): void {
    const lanes: Array<0 | 1 | 2> = [0, 1, 2];
    // Pick lanes that aren't already occupied near the top
    const safeLanes = lanes.filter((lane) => {
      return !this.enemies.some((e) => e.lane === lane && e.y < 140);
    });
    if (safeLanes.length === 0) return;

    // Shuffle safe lanes
    for (let i = safeLanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [safeLanes[i], safeLanes[j]] = [safeLanes[j], safeLanes[i]];
    }

    // Never allow all 3 lanes to be blocked near the same Y band!
    const occupiedTopCount = lanes.filter((lane) =>
      this.enemies.some((e) => e.lane === lane && e.y < 320)
    ).length;

    const wantDouble = this.speedLevel >= 1 && Math.random() < Math.min(0.45, 0.2 + this.speedLevel * 0.05);
    const maxAllowed = Math.max(0, 2 - occupiedTopCount);
    const spawnCount = Math.min(maxAllowed, wantDouble ? 2 : 1, safeLanes.length);

    for (let i = 0; i < spawnCount; i++) {
      const lane = safeLanes[i];
      this.enemies.push(this.createEnemy(lane, -150 - i * (35 + Math.random() * 60)));
    }
  }

  private spawnDemoTraffic(): void {
    const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
    if (this.enemies.some((e) => e.lane === lane && e.y < 240)) return;
    this.enemies.push(this.createEnemy(lane, -160));
  }

  private createEnemy(lane: 0 | 1 | 2, y: number): EnemyCar {
    const r = Math.random();
    let kind: EnemyKind = 'sedan';
    if (r < 0.14 && this.scene === 'PLAYING') kind = 'truck';
    else if (r < 0.34) kind = 'suv';
    else if (r < 0.52) kind = 'taxi';
    else if (r < 0.72) kind = 'hatchback';

    const paletteList = ENEMY_PALETTES[kind];
    const palette = paletteList[Math.floor(Math.random() * paletteList.length)];

    const dims: Record<EnemyKind, { w: number; h: number; sf: number }> = {
      sedan: { w: 72, h: 132, sf: 0.96 + Math.random() * 0.08 },
      suv: { w: 78, h: 146, sf: 0.92 + Math.random() * 0.07 },
      taxi: { w: 72, h: 130, sf: 1.0 + Math.random() * 0.08 },
      hatchback: { w: 68, h: 114, sf: 0.98 + Math.random() * 0.1 },
      truck: { w: 84, h: 196, sf: 0.84 + Math.random() * 0.06 },
    };

    const spec = dims[kind];
    return {
      id: this.entityId++,
      lane,
      x: LANE_X[lane],
      y,
      width: spec.w,
      height: spec.h,
      speedFactor: spec.sf,
      kind,
      color: palette.color,
      accentColor: palette.accent,
      nearMissed: false,
      passed: false,
    };
  }

  private spawnCoins(): void {
    const lanes: Array<0 | 1 | 2> = [0, 1, 2];
    // Prefer a lane that is clear near the top
    const openLanes = lanes.filter((lane) => !this.enemies.some((e) => e.lane === lane && e.y < 180));
    const chosenLane =
      openLanes.length > 0
        ? openLanes[Math.floor(Math.random() * openLanes.length)]
        : (Math.floor(Math.random() * 3) as 0 | 1 | 2);

    const streak = Math.random() < 0.45 ? 3 : 1;
    for (let i = 0; i < streak; i++) {
      this.coins.push({
        id: this.entityId++,
        lane: chosenLane,
        x: LANE_X[chosenLane],
        y: -80 - i * 86,
        radius: 23,
        spinPhase: i * 0.5,
        bobPhase: i * 0.7,
        collected: false,
      });
    }
  }

  private updateScenery(roadSpeed: number, dt: number): void {
    this.sceneryTimer -= dt;
    if (this.sceneryTimer <= 0) {
      this.spawnSceneryPair(-120);
      this.sceneryTimer = Math.max(0.2, 165 / roadSpeed);
    }
    for (const prop of this.props) {
      prop.y += roadSpeed * dt;
    }
    this.props = this.props.filter((p) => p.y < GAME_HEIGHT + 120);
  }

  private updateGantries(roadSpeed: number, dt: number): void {
    for (const g of this.gantries) {
      g.y += roadSpeed * dt;
    }
    this.gantries = this.gantries.filter((g) => g.y < GAME_HEIGHT + 120);
  }

  private updateSkidMarks(roadSpeed: number, dt: number): void {
    for (const m of this.skidMarks) {
      m.y += roadSpeed * dt;
      m.alpha = Math.max(0, m.alpha - dt * 0.14);
    }
    this.skidMarks = this.skidMarks.filter((m) => m.alpha > 0.01 && m.y < GAME_HEIGHT + 160);
  }

  private spawnCoinBurst(x: number, y: number): void {
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
      const spd = 90 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 4 + Math.random() * 3,
        color: i % 2 === 0 ? '#fde047' : '#f59e0b',
        alpha: 1,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.15,
        kind: 'coin',
      });
    }
  }

  private triggerCrash(enemy: EnemyCar): void {
    this.isCrashing = true;
    this.hitStopTimer = 0.085;
    this.crashDelayTimer = 0.72;
    this.shakeIntensity = 24;
    this.crashFlash = 1;
    this.audio.playCrash();
    this.audio.updateEngine(0, false, this.player.vehicle);

    const cx = (this.player.x + enemy.x) / 2;
    const cy = (this.player.y + enemy.y) / 2;

    // Skid marks behind player
    this.skidMarks.push(
      { x: this.player.x - 16, y: this.player.y + 42, angle: this.player.tilt, length: 90, alpha: 0.55 },
      { x: this.player.x + 16, y: this.player.y + 42, angle: this.player.tilt, length: 90, alpha: 0.55 }
    );

    // Metallic sparks
    for (let i = 0; i < 24; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 320;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 5 + Math.random() * 5,
        color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f97316' : '#ef4444',
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28,
        kind: 'spark',
      });
    }

    // Smoke puffs
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 30,
        y: cy + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 30,
        size: 14 + Math.random() * 18,
        color: i % 2 === 0 ? '#374151' : '#6b7280',
        alpha: 0.72,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.3,
        kind: 'smoke',
      });
    }

    this.floatingTexts.push({
      x: cx,
      y: cy - 30,
      vy: -55,
      text: 'CRASH!',
      color: '#fca5a5',
      life: 0,
      maxLife: 0.7,
      scale: 1.35,
    });

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      saveBestScore(this.bestScore);
    }
    this.emitHud(true);
  }

  private updateParticles(dt: number, dragY: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += (p.vy + dragY) * dt;
      if (p.kind === 'smoke') {
        p.size += dt * 22;
      }
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      ft.life += dt;
      ft.y += ft.vy * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life < ft.maxLife);
  }

  private render(): void {
    const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    this.renderer.render(this.ctx, {
      roadOffset: this.roadOffset,
      speedRatio: this.scene === 'START' ? 0 : this.getSpeedRatio(),
      player: this.player,
      enemies: this.enemies,
      coins: this.coins,
      props: this.props,
      gantries: this.gantries,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      skidMarks: this.skidMarks,
      shakeX,
      shakeY,
      crashFlash: this.crashFlash,
      time: this.time,
    });
  }

  private emitHud(force: boolean): void {
    if (!force && this.scene === 'START') return;
    const enemySpeed = this.getCurrentEnemySpeed();
    this.onHudUpdate({
      scene: this.scene,
      score: this.score,
      bestScore: this.bestScore,
      isNewBest: this.isNewBest,
      coins: this.coinsCollected,
      nearMisses: this.nearMisses,
      speedLevel: this.speedLevel,
      speedKmh: Math.round(78 + (enemySpeed - BASE_ENEMY_SPEED) * 0.24),
      enemySpeed,
      vehicle: this.settings.vehicle,
      muted: this.settings.muted,
      speedBanner: this.speedBanner,
      distanceKm: Number((this.distancePx / 18000).toFixed(2)),
    });
  }
}
