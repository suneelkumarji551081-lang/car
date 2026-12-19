import {
  Coin,
  EnemyCar,
  FloatingText,
  GAME_HEIGHT,
  GAME_WIDTH,
  Gantry,
  LANE_X,
  Particle,
  PlayerState,
  ROAD_LEFT,
  ROAD_RIGHT,
  ROAD_WIDTH,
  SceneryProp,
  SkidMark,
} from './types';

export interface RenderFrameState {
  roadOffset: number;
  speedRatio: number;
  player: PlayerState;
  enemies: EnemyCar[];
  coins: Coin[];
  props: SceneryProp[];
  gantries: Gantry[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  skidMarks: SkidMark[];
  shakeX: number;
  shakeY: number;
  crashFlash: number;
  time: number;
}

export class HighwayRenderer {
  private asphaltPattern: CanvasPattern | null = null;
  private grassPattern: CanvasPattern | null = null;

  private ensurePatterns(ctx: CanvasRenderingContext2D): void {
    if (!this.asphaltPattern) {
      const tile = document.createElement('canvas');
      tile.width = 180;
      tile.height = 180;
      const tctx = tile.getContext('2d');
      if (tctx) {
        tctx.fillStyle = '#2a3038';
        tctx.fillRect(0, 0, 180, 180);
        // Subtle deterministic aggregate grain
        let seed = 4219;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 680; i++) {
          const x = rand() * 180;
          const y = rand() * 180;
          const bright = rand() > 0.5;
          tctx.fillStyle = bright
            ? `rgba(255,255,255,${(rand() * 0.045).toFixed(3)})`
            : `rgba(0,0,0,${(rand() * 0.08).toFixed(3)})`;
          tctx.fillRect(x, y, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
        }
      }
      this.asphaltPattern = ctx.createPattern(tile, 'repeat');
    }

    if (!this.grassPattern) {
      const tile = document.createElement('canvas');
      tile.width = 96;
      tile.height = 96;
      const gctx = tile.getContext('2d');
      if (gctx) {
        gctx.fillStyle = '#3f5940';
        gctx.fillRect(0, 0, 96, 96);
        let seed = 9001;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 200; i++) {
          const x = rand() * 96;
          const y = rand() * 96;
          gctx.fillStyle =
            rand() > 0.45
              ? `rgba(116,158,92,${(rand() * 0.12).toFixed(3)})`
              : `rgba(26,42,27,${(rand() * 0.14).toFixed(3)})`;
          gctx.fillRect(x, y, 2, 3);
        }
      }
      this.grassPattern = ctx.createPattern(tile, 'repeat');
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
    this.ensurePatterns(ctx);

    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // 1. Grass shoulders with subtle mowing bands
    this.drawShoulders(ctx, state.roadOffset);

    // 2. Asphalt highway surface, tire tracks, lane lines, rumble curbs
    this.drawRoad(ctx, state.roadOffset, state.speedRatio);

    // 3. Skid marks
    this.drawSkidMarks(ctx, state.skidMarks);

    // 4. Coins
    for (const coin of state.coins) {
      if (!coin.collected) {
        this.drawCoin(ctx, coin, state.time);
      }
    }

    // 5. Overhead gantry shadows on asphalt (before cars)
    for (const gantry of state.gantries) {
      this.drawGantryShadow(ctx, gantry.y);
    }

    // 6. Enemy vehicles
    for (const enemy of state.enemies) {
      this.drawEnemyVehicle(ctx, enemy);
    }

    // 7. Player vehicle
    this.drawPlayer(ctx, state.player, state.speedRatio, state.time);

    // 8. Roadside scenery props (trees, bushes, lamps)
    for (const prop of state.props) {
      this.drawSceneryProp(ctx, prop);
    }

    // 9. Particles (sparks, smoke, coin bursts, exhaust)
    this.drawParticles(ctx, state.particles);

    // 10. Overhead gantries (above vehicles & trees)
    for (const gantry of state.gantries) {
      this.drawGantry(ctx, gantry);
    }

    // 11. Subtle speed wind lines when moving fast
    if (state.speedRatio > 0.25) {
      this.drawSpeedLines(ctx, state.speedRatio, state.roadOffset);
    }

    // 12. Floating score popups
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // 13. Subtle golden-hour sunlit sheen across the whole frame
    this.drawAtmosphere(ctx, state.crashFlash);

    ctx.restore();
  }

  private drawShoulders(ctx: CanvasRenderingContext2D, offset: number): void {
    const scroll = offset % 96;
    ctx.save();
    ctx.translate(0, scroll - 96);
    if (this.grassPattern) {
      ctx.fillStyle = this.grassPattern;
    } else {
      ctx.fillStyle = '#3f5940';
    }
    ctx.fillRect(-30, 0, ROAD_LEFT + 30, GAME_HEIGHT + 192);
    ctx.fillRect(ROAD_RIGHT, 0, GAME_WIDTH - ROAD_RIGHT + 30, GAME_HEIGHT + 192);
    ctx.restore();

    // Alternating faint warm grass stripes
    const bandHeight = 140;
    const bandScroll = offset % (bandHeight * 2);
    ctx.fillStyle = 'rgba(255, 248, 210, 0.035)';
    for (let y = -bandHeight * 2 + bandScroll; y < GAME_HEIGHT + bandHeight; y += bandHeight * 2) {
      ctx.fillRect(-30, y, ROAD_LEFT + 30, bandHeight);
      ctx.fillRect(ROAD_RIGHT, y, GAME_WIDTH - ROAD_RIGHT + 30, bandHeight);
    }

    // Gravel dirt border strip right next to curb
    ctx.fillStyle = '#8b826d';
    ctx.fillRect(ROAD_LEFT - 18, -30, 18, GAME_HEIGHT + 60);
    ctx.fillRect(ROAD_RIGHT, -30, 18, GAME_HEIGHT + 60);

    // Gravel inner shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(ROAD_LEFT - 20, -30, 3, GAME_HEIGHT + 60);
    ctx.fillRect(ROAD_RIGHT + 17, -30, 3, GAME_HEIGHT + 60);
  }

  private drawRoad(ctx: CanvasRenderingContext2D, offset: number, speedRatio: number): void {
    // Base asphalt scrolling pattern
    const patScroll = offset % 180;
    ctx.save();
    ctx.translate(0, patScroll - 180);
    if (this.asphaltPattern) {
      ctx.fillStyle = this.asphaltPattern;
    } else {
      ctx.fillStyle = '#2a3038';
    }
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, GAME_HEIGHT + 360);
    ctx.restore();

    // Subtle dark tire-wear grooves down each of the 3 lanes
    for (const lx of LANE_X) {
      const grad = ctx.createLinearGradient(lx - 58, 0, lx + 58, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.22, 'rgba(10,12,15,0.2)');
      grad.addColorStop(0.32, 'rgba(10,12,15,0.02)');
      grad.addColorStop(0.68, 'rgba(10,12,15,0.02)');
      grad.addColorStop(0.78, 'rgba(10,12,15,0.2)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 58, -30, 116, GAME_HEIGHT + 60);
    }

    // Center asphalt crown soft sheen
    const sheen = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    sheen.addColorStop(0, 'rgba(0,0,0,0.24)');
    sheen.addColorStop(0.12, 'rgba(0,0,0,0)');
    sheen.addColorStop(0.5, 'rgba(255,244,214,0.04)');
    sheen.addColorStop(0.88, 'rgba(0,0,0,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = sheen;
    ctx.fillRect(ROAD_LEFT, -30, ROAD_WIDTH, GAME_HEIGHT + 60);

    // Rumble curbs (alternating racing crimson & cream white)
    const curbH = 56;
    const curbScroll = offset % (curbH * 2);
    for (let y = -curbH * 2 + curbScroll; y < GAME_HEIGHT + curbH; y += curbH) {
      const isRed = Math.floor((y - curbScroll + curbH * 20) / curbH) % 2 === 0;
      ctx.fillStyle = isRed ? '#c83e35' : '#eae6da';
      ctx.fillRect(ROAD_LEFT - 10, y, 12, curbH);
      ctx.fillRect(ROAD_RIGHT - 2, y, 12, curbH);
    }

    // Crisp outer solid white road lines
    ctx.fillStyle = 'rgba(241, 240, 232, 0.85)';
    ctx.fillRect(ROAD_LEFT + 12, -30, 6, GAME_HEIGHT + 60);
    ctx.fillRect(ROAD_RIGHT - 18, -30, 6, GAME_HEIGHT + 60);

    // Inner dashed lane dividers at X = 270 and X = 450
    const dashLen = 62;
    const dashGap = 72;
    const period = dashLen + dashGap;
    const dashScroll = offset % period;
    ctx.fillStyle = speedRatio > 0.65 ? 'rgba(255, 214, 102, 0.92)' : 'rgba(240, 238, 224, 0.82)';

    for (let y = -period + dashScroll; y < GAME_HEIGHT + period; y += period) {
      ctx.fillRect(270 - 4, y, 8, dashLen);
      ctx.fillRect(450 - 4, y, 8, dashLen);
    }

    // Subtle metallic highway guardrail strips just outside gravel
    ctx.fillStyle = '#c5c9cc';
    ctx.fillRect(ROAD_LEFT - 26, -30, 5, GAME_HEIGHT + 60);
    ctx.fillRect(ROAD_RIGHT + 21, -30, 5, GAME_HEIGHT + 60);
    ctx.fillStyle = '#73797d';
    ctx.fillRect(ROAD_LEFT - 26, -30, 2, GAME_HEIGHT + 60);
    ctx.fillRect(ROAD_RIGHT + 24, -30, 2, GAME_HEIGHT + 60);

    // Guardrail posts
    const postPeriod = 110;
    const postScroll = offset % postPeriod;
    ctx.fillStyle = '#52575b';
    for (let y = -postPeriod + postScroll; y < GAME_HEIGHT + postPeriod; y += postPeriod) {
      ctx.fillRect(ROAD_LEFT - 29, y, 8, 8);
      ctx.fillRect(ROAD_RIGHT + 21, y, 8, 8);
    }
  }

  private drawSkidMarks(ctx: CanvasRenderingContext2D, marks: SkidMark[]): void {
    for (const m of marks) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = `rgba(12, 12, 14, ${m.alpha.toFixed(3)})`;
      ctx.fillRect(-5, -m.length / 2, 10, m.length);
      ctx.restore();
    }
  }

  private drawCoin(ctx: CanvasRenderingContext2D, coin: Coin, time: number): void {
    const bob = Math.sin(time * 5 + coin.bobPhase) * 3;
    const spin = Math.cos(time * 4.5 + coin.spinPhase);
    const scaleX = Math.max(0.24, Math.abs(spin));
    const r = coin.radius;

    ctx.save();
    ctx.translate(coin.x, coin.y + bob);

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(5, 10 - bob * 0.5, r * 0.85 * scaleX, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft amber halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.45);
    halo.addColorStop(0, 'rgba(245, 158, 11, 0.32)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Coin body
    ctx.scale(scaleX, 1);
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(0.45, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rim
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner bevel ring
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // Center diamond emblem
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.38);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.38);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: PlayerState, speedRatio: number, time: number): void {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);

    if (player.vehicle === 'bike') {
      this.drawPlayerBike(ctx, speedRatio, time);
    } else {
      this.drawPlayerCar(ctx, speedRatio);
    }

    ctx.restore();
  }

  private drawPlayerCar(ctx: CanvasRenderingContext2D, speedRatio: number): void {
    const w = 74;
    const h = 136;

    // Headlight cones cast forward (upwards)
    const coneL = ctx.createLinearGradient(-22, -h / 2, -22, -h / 2 - 170);
    coneL.addColorStop(0, 'rgba(255, 247, 200, 0.32)');
    coneL.addColorStop(1, 'rgba(255, 247, 200, 0)');
    ctx.fillStyle = coneL;
    ctx.beginPath();
    ctx.moveTo(-29, -h / 2 + 4);
    ctx.lineTo(-48, -h / 2 - 170);
    ctx.lineTo(-2, -h / 2 - 170);
    ctx.lineTo(-14, -h / 2 + 4);
    ctx.closePath();
    ctx.fill();

    const coneR = ctx.createLinearGradient(22, -h / 2, 22, -h / 2 - 170);
    coneR.addColorStop(0, 'rgba(255, 247, 200, 0.32)');
    coneR.addColorStop(1, 'rgba(255, 247, 200, 0)');
    ctx.fillStyle = coneR;
    ctx.beginPath();
    ctx.moveTo(14, -h / 2 + 4);
    ctx.lineTo(2, -h / 2 - 170);
    ctx.lineTo(48, -h / 2 - 170);
    ctx.lineTo(29, -h / 2 + 4);
    ctx.closePath();
    ctx.fill();

    // Soft offset drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    this.roundRect(ctx, -w / 2 + 10, -h / 2 + 12, w, h, 18);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#111317';
    this.roundRect(ctx, -w / 2 - 5, -h / 2 + 20, 10, 26, 4);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 5, -h / 2 + 20, 10, 26, 4);
    ctx.fill();
    this.roundRect(ctx, -w / 2 - 5, h / 2 - 44, 10, 28, 4);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 5, h / 2 - 44, 10, 28, 4);
    ctx.fill();

    // Side mirrors
    ctx.fillStyle = '#b91c1c';
    this.roundRect(ctx, -w / 2 - 9, -22, 11, 7, 3);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 2, -22, 11, 7, 3);
    ctx.fill();

    // Chassis body
    const bodyGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    bodyGrad.addColorStop(0, '#991b1b');
    bodyGrad.addColorStop(0.28, '#ef4444');
    bodyGrad.addColorStop(0.55, '#dc2626');
    bodyGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = bodyGrad;
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 18);
    ctx.fill();

    // Subtle crisp outline
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Twin ivory racing stripes
    ctx.fillStyle = 'rgba(250, 248, 240, 0.9)';
    ctx.fillRect(-10, -h / 2 + 3, 7, h - 6);
    ctx.fillRect(3, -h / 2 + 3, 7, h - 6);

    // Front windshield
    const glassGrad = ctx.createLinearGradient(-26, -34, 26, -4);
    glassGrad.addColorStop(0, '#0f172a');
    glassGrad.addColorStop(0.55, '#1e293b');
    glassGrad.addColorStop(1, '#334155');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.lineTo(-29, -32);
    ctx.quadraticCurveTo(0, -40, 29, -32);
    ctx.lineTo(26, -12);
    ctx.closePath();
    ctx.fill();

    // Windshield specular glint
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-21, -15);
    ctx.lineTo(-23, -30);
    ctx.lineTo(-8, -33);
    ctx.lineTo(-10, -15);
    ctx.closePath();
    ctx.fill();

    // Rear window
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-24, 30);
    ctx.lineTo(24, 30);
    ctx.lineTo(20, 46);
    ctx.quadraticCurveTo(0, 50, -20, 46);
    ctx.closePath();
    ctx.fill();

    // Roof panel
    ctx.fillStyle = '#dc2626';
    this.roundRect(ctx, -23, -12, 46, 44, 8);
    ctx.fill();
    // Racing stripe across roof
    ctx.fillStyle = 'rgba(250, 248, 240, 0.9)';
    ctx.fillRect(-10, -12, 7, 44);
    ctx.fillRect(3, -12, 7, 44);

    // Rear spoiler wing
    ctx.fillStyle = '#18181b';
    this.roundRect(ctx, -w / 2 + 4, h / 2 - 14, w - 8, 8, 3);
    ctx.fill();

    // Headlight lenses
    ctx.fillStyle = '#fef9c3';
    this.roundRect(ctx, -w / 2 + 7, -h / 2 + 2, 16, 6, 3);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 23, -h / 2 + 2, 16, 6, 3);
    ctx.fill();

    // Rear glowing brake/taillights
    ctx.fillStyle = speedRatio > 0.5 ? '#ff5c5c' : '#fca5a5';
    this.roundRect(ctx, -w / 2 + 7, h / 2 - 6, 16, 4, 2);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 23, h / 2 - 6, 16, 4, 2);
    ctx.fill();
  }

  private drawPlayerBike(ctx: CanvasRenderingContext2D, speedRatio: number, time: number): void {
    // Headlight beam
    const beam = ctx.createLinearGradient(0, -52, 0, -220);
    beam.addColorStop(0, 'rgba(255, 249, 204, 0.36)');
    beam.addColorStop(1, 'rgba(255, 249, 204, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-10, -48);
    ctx.lineTo(-42, -220);
    ctx.lineTo(42, -220);
    ctx.lineTo(10, -48);
    ctx.closePath();
    ctx.fill();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(9, 10, 18, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front & rear tires
    ctx.fillStyle = '#111317';
    this.roundRect(ctx, -7, -56, 14, 30, 6);
    ctx.fill();
    this.roundRect(ctx, -9, 26, 18, 34, 7);
    ctx.fill();

    // Exhaust pipes
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(10, 14, 5, 32);

    // Bike body fairing
    const fairingGrad = ctx.createLinearGradient(-16, 0, 16, 0);
    fairingGrad.addColorStop(0, '#991b1b');
    fairingGrad.addColorStop(0.5, '#ef4444');
    fairingGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = fairingGrad;
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.quadraticCurveTo(20, -24, 16, 20);
    ctx.lineTo(10, 44);
    ctx.lineTo(-10, 44);
    ctx.lineTo(-16, 20);
    ctx.quadraticCurveTo(-20, -24, 0, -50);
    ctx.closePath();
    ctx.fill();

    // Handlebars
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -16);
    ctx.lineTo(26, -16);
    ctx.stroke();

    // Windshield visor
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -30, 11, Math.PI, 0);
    ctx.fill();

    // Headlight
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, -47, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rider jacket shoulders + arms gripping bars
    const sway = Math.sin(time * 12) * (0.6 + speedRatio * 0.6);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-17 + sway, 4);
    ctx.lineTo(-22, -14);
    ctx.moveTo(17 + sway, 4);
    ctx.lineTo(22, -14);
    ctx.stroke();

    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.ellipse(sway, 10, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rider stripe accent
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-3 + sway, -1, 6, 22);

    // Rider helmet
    const helmGrad = ctx.createRadialGradient(-4 + sway, -2, 2, sway, 3, 15);
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(0.65, '#e5e7eb');
    helmGrad.addColorStop(1, '#9ca3af');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(sway, 3, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Helmet visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(sway, -2, 10.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();

    // Taillight
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(-6, 42, 12, 4);
  }

  private drawEnemyVehicle(ctx: CanvasRenderingContext2D, car: EnemyCar): void {
    const { x, y, width: w, height: h, kind, color, accentColor } = car;

    ctx.save();
    ctx.translate(x, y);

    // Subtle oncoming headlight cones pointing down
    const beam = ctx.createLinearGradient(0, h / 2, 0, h / 2 + 88);
    beam.addColorStop(0, 'rgba(255, 245, 195, 0.22)');
    beam.addColorStop(1, 'rgba(255, 245, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, h / 2 - 4);
    ctx.lineTo(-w / 2 - 14, h / 2 + 88);
    ctx.lineTo(w / 2 + 14, h / 2 + 88);
    ctx.lineTo(w / 2 - 6, h / 2 - 4);
    ctx.closePath();
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    this.roundRect(ctx, -w / 2 + 10, -h / 2 + 12, w, h, kind === 'truck' ? 10 : 16);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#111317';
    this.roundRect(ctx, -w / 2 - 4, -h / 2 + 22, 8, 24, 3);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 4, -h / 2 + 22, 8, 24, 3);
    ctx.fill();
    this.roundRect(ctx, -w / 2 - 4, h / 2 - 46, 8, 24, 3);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 4, h / 2 - 46, 8, 24, 3);
    ctx.fill();

    if (kind === 'truck') {
      // Cab
      ctx.fillStyle = color;
      this.roundRect(ctx, -w / 2 + 3, h / 2 - 58, w - 6, 58, 12);
      ctx.fill();
      // Windshield facing DOWN (oncoming!)
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 11, h / 2 - 28);
      ctx.lineTo(w / 2 - 11, h / 2 - 28);
      ctx.lineTo(w / 2 - 8, h / 2 - 11);
      ctx.lineTo(-w / 2 + 8, h / 2 - 11);
      ctx.closePath();
      ctx.fill();

      // Cargo box
      const boxGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      boxGrad.addColorStop(0, '#cfd4d9');
      boxGrad.addColorStop(0.5, '#f2f4f5');
      boxGrad.addColorStop(1, '#bcc2c9');
      ctx.fillStyle = boxGrad;
      this.roundRect(ctx, -w / 2, -h / 2, w, h - 54, 6);
      ctx.fill();

      // Subtle cargo ribs
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      for (let ry = -h / 2 + 18; ry < h / 2 - 66; ry += 22) {
        ctx.fillRect(-w / 2 + 8, ry, w - 16, 4);
      }

      // Accent stripe
      ctx.fillStyle = accentColor;
      ctx.fillRect(-w / 2 + 2, -h / 2 + 12, w - 4, 8);
    } else {
      // Standard sedan / SUV / taxi / hatchback facing DOWN (oncoming)
      const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      grad.addColorStop(0, accentColor);
      grad.addColorStop(0.32, color);
      grad.addColorStop(0.7, color);
      grad.addColorStop(1, accentColor);
      ctx.fillStyle = grad;
      this.roundRect(ctx, -w / 2, -h / 2, w, h, kind === 'suv' ? 14 : 18);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Windshield (front faces bottom!)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 12, 10);
      ctx.lineTo(w / 2 - 12, 10);
      ctx.lineTo(w / 2 - 9, 34);
      ctx.quadraticCurveTo(0, 41, -w / 2 + 9, 34);
      ctx.closePath();
      ctx.fill();

      // Windshield sheen
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 16, 13);
      ctx.lineTo(-4, 13);
      ctx.lineTo(-10, 33);
      ctx.lineTo(-w / 2 + 13, 31);
      ctx.closePath();
      ctx.fill();

      // Rear window
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 14, -36);
      ctx.lineTo(w / 2 - 14, -36);
      ctx.lineTo(w / 2 - 12, -20);
      ctx.lineTo(-w / 2 + 12, -20);
      ctx.closePath();
      ctx.fill();

      // Roof
      ctx.fillStyle = color;
      this.roundRect(ctx, -w / 2 + 12, -22, w - 24, 34, 7);
      ctx.fill();

      if (kind === 'suv') {
        // Roof rails
        ctx.fillStyle = '#27272a';
        ctx.fillRect(-w / 2 + 15, -24, 4, 38);
        ctx.fillRect(w / 2 - 19, -24, 4, 38);
      }

      if (kind === 'taxi') {
        // Roof taxi sign
        ctx.fillStyle = '#111827';
        this.roundRect(ctx, -16, -9, 32, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        this.roundRect(ctx, -13, -7, 26, 6, 2);
        ctx.fill();
      }
    }

    // Front headlights at bottom edge
    ctx.fillStyle = '#fef9c3';
    this.roundRect(ctx, -w / 2 + 7, h / 2 - 6, 15, 5, 2);
    ctx.fill();
    this.roundRect(ctx, w / 2 - 22, h / 2 - 6, 15, 5, 2);
    ctx.fill();

    // Rear taillights at top edge
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-w / 2 + 8, -h / 2 + 2, 13, 4);
    ctx.fillRect(w / 2 - 21, -h / 2 + 2, 13, 4);

    ctx.restore();
  }

  private drawSceneryProp(ctx: CanvasRenderingContext2D, prop: SceneryProp): void {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.scale(prop.scale, prop.scale);

    if (prop.kind === 'tree') {
      // Offset sunlit shadow
      ctx.fillStyle = 'rgba(12, 24, 15, 0.34)';
      ctx.beginPath();
      ctx.arc(14, 16, 30, 0, Math.PI * 2);
      ctx.fill();

      // Tree crown layers
      const baseColor = prop.variant === 0 ? '#2f5233' : prop.variant === 1 ? '#3b643b' : '#2c4c38';
      const midColor = prop.variant === 0 ? '#427345' : prop.variant === 1 ? '#55874c' : '#3d6b4d';
      const hiColor = prop.variant === 0 ? '#6aa05a' : prop.variant === 1 ? '#79ad5c' : '#5f9468';

      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(-5, -5, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hiColor;
      ctx.beginPath();
      ctx.arc(-10, -10, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'bush') {
      ctx.fillStyle = 'rgba(12, 24, 15, 0.25)';
      ctx.beginPath();
      ctx.arc(6, 7, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#486b42';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6d9954';
      ctx.beginPath();
      ctx.arc(-4, -4, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'lamp') {
      // Highway street lamp extending slightly over curb
      const dir = prop.side === 'left' ? 1 : -1;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(dir > 0 ? 0 : -40, 6, 40, 5);

      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir * 38, 0);
      ctx.stroke();

      ctx.fillStyle = '#4b5563';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      // Lamp head
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(dir * 38, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawGantryShadow(ctx: CanvasRenderingContext2D, y: number): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(ROAD_LEFT - 20, y + 36, ROAD_WIDTH + 40, 26);
  }

  private drawGantry(ctx: CanvasRenderingContext2D, gantry: Gantry): void {
    const y = gantry.y;
    ctx.save();

    // Truss bridge spanning the highway
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(ROAD_LEFT - 32, y - 5, ROAD_WIDTH + 64, 10);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(ROAD_LEFT - 32, y - 7, ROAD_WIDTH + 64, 4);

    // Side pillars
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(ROAD_LEFT - 38, y - 14, 12, 28);
    ctx.fillRect(ROAD_RIGHT + 26, y - 14, 12, 28);

    // Classic green highway board sign
    const signW = 280;
    const signH = 44;
    const signX = GAME_WIDTH / 2 - signW / 2;
    const signY = y - signH / 2;

    ctx.fillStyle = '#14532d';
    this.roundRect(ctx, signX, signY, signW, signH, 6);
    ctx.fill();
    ctx.strokeStyle = '#f3f4f6';
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, signX + 3, signY + 3, signW - 6, signH - 6, 4);
    ctx.stroke();

    ctx.fillStyle = '#f9fafb';
    ctx.font = '700 21px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${gantry.label}  ·  KM ${gantry.km}`, GAME_WIDTH / 2, y + 1);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      if (p.kind === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, speedRatio: number, offset: number): void {
    const intensity = Math.min(1, (speedRatio - 0.25) / 0.75);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 250, 232, ${(0.12 + intensity * 0.16).toFixed(3)})`;
    ctx.lineWidth = 2;

    const count = 8;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? ROAD_LEFT + 18 + (i * 11) % 34 : ROAD_RIGHT - 18 - (i * 13) % 34;
      const lineY = ((offset * 1.9 + i * 240) % (GAME_HEIGHT + 220)) - 110;
      const len = 60 + intensity * 80;
      ctx.beginPath();
      ctx.moveTo(side, lineY);
      ctx.lineTo(side, lineY + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    for (const ft of texts) {
      const t = ft.life / ft.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale, ft.scale);
      ctx.globalAlpha = alpha;
      ctx.font = '800 32px "Barlow Condensed", "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D, crashFlash: number): void {
    // Subtle sunlit golden-hour warmth from top-left
    const sun = ctx.createRadialGradient(80, 120, 40, 200, 300, 960);
    sun.addColorStop(0, 'rgba(255, 224, 150, 0.08)');
    sun.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle edge vignette for focus
    const vig = ctx.createRadialGradient(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH * 0.48,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_HEIGHT * 0.68
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    if (crashFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${(crashFlash * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
