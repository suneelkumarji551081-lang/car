import { useEffect, useRef, useState } from 'react';
import {
  Bike,
  BookOpen,
  Car,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BlueprintModal } from './components/BlueprintModal';
import { HighwayGameEngine } from './game/engine';
import { BASE_ENEMY_SPEED, HudSnapshot, PlayerVehicle } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  scene: 'START',
  score: 0,
  bestScore: 0,
  isNewBest: false,
  coins: 0,
  nearMisses: 0,
  speedLevel: 0,
  speedKmh: 78,
  enemySpeed: BASE_ENEMY_SPEED,
  vehicle: 'car',
  muted: false,
  speedBanner: null,
  distanceKm: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HighwayGameEngine | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchMovedRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [guideOpen, setGuideOpen] = useState(false);
  const [isOfflineFile, setIsOfflineFile] = useState(false);

  useEffect(() => {
    setIsOfflineFile(window.location.protocol === 'file:');
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new HighwayGameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (guideOpen) {
        if (e.key === 'Escape') setGuideOpen(false);
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        engine.moveLeft();
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        engine.moveRight();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (hud.scene === 'START' || hud.scene === 'GAME_OVER') {
          e.preventDefault();
          engine.startGame();
        } else if (hud.scene === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (hud.scene === 'PLAYING' || hud.scene === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        engine.toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen, hud.scene]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.scene !== 'PLAYING') return;
    touchStartXRef.current = e.clientX;
    touchMovedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.scene !== 'PLAYING' || touchStartXRef.current === null) return;
    const dx = e.clientX - touchStartXRef.current;
    if (Math.abs(dx) > 36 && !touchMovedRef.current) {
      touchMovedRef.current = true;
      if (dx < 0) {
        engineRef.current?.moveLeft();
      } else {
        engineRef.current?.moveRight();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.scene !== 'PLAYING') {
      touchStartXRef.current = null;
      return;
    }
    if (!touchMovedRef.current && touchStartXRef.current !== null) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      if (relX < rect.width / 2) {
        engineRef.current?.moveLeft();
      } else {
        engineRef.current?.moveRight();
      }
    }
    touchStartXRef.current = null;
    touchMovedRef.current = false;
  };

  const selectVehicle = (v: PlayerVehicle) => {
    engineRef.current?.setVehicle(v);
  };

  return (
    <main className="relative flex h-[100dvh] w-full items-center justify-center bg-[#181e1c] overflow-hidden">
      {/* Subtle atmospheric backdrop gradient for wide laptop/desktop screens */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 30%, rgba(63, 89, 64, 0.28) 0%, rgba(24, 30, 28, 0.96) 62%)',
        }}
      />

      <div className="relative z-10 flex h-full w-full items-center justify-center lg:gap-10 lg:px-8">
        {/* Desktop left rail: Brand & Best Score (clean unboxed typography) */}
        <aside className="hidden lg:flex w-56 flex-col justify-between py-10 h-full max-h-[900px]">
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white leading-none">
                Highway Runner
              </h1>
              <p className="mt-2 text-xs text-[#9ca8a0]">
                3-Lane · 720 × 1280
              </p>
            </div>

            <div className="pt-5 border-t border-white/10 space-y-4">
              <div>
                <div className="text-xs text-[#9ca8a0]">हाई स्कोर</div>
                <div className="font-display text-4xl font-bold text-[#f59e0b] tabular-nums leading-tight">
                  {hud.bestScore}
                </div>
              </div>

              {hud.scene === 'PLAYING' || hud.scene === 'PAUSED' ? (
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <div className="text-xs text-[#9ca8a0]">सिक्के</div>
                    <div className="font-display text-2xl font-bold text-white tabular-nums">
                      {hud.coins}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#9ca8a0]">स्पीड</div>
                    <div className="font-display text-2xl font-bold text-white tabular-nums">
                      {hud.speedKmh} <span className="text-xs font-sans font-normal text-[#9ca8a0]">km/h</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5 text-xs text-[#9ca8a0]">
              <p className="text-white/80 font-medium">कंट्रोल्स</p>
              <p>← / → या A / D · लेन बदलें</p>
              <p>Space · शुरू / रीस्टार्ट</p>
              <p>P / Esc · पॉज़</p>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              {!isOfflineFile && (
                <a
                  href="/highway-runner.html"
                  download="highway-runner.html"
                  className="flex items-center gap-2 text-xs font-medium text-[#d7ddd8] hover:text-[#f59e0b] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  गेम डाउनलोड करें
                </a>
              )}
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="flex items-center gap-2 text-xs font-medium text-[#d7ddd8] hover:text-[#f59e0b] transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" />
                GDevelop गाइड
              </button>
            </div>
          </div>
        </aside>

        {/* Main 720x1280 portrait game frame */}
        <div
          className="relative aspect-[9/16] h-[100dvh] max-h-[100dvh] w-auto max-w-full lg:h-[min(94dvh,900px)] lg:max-h-[900px] lg:rounded-2xl overflow-hidden bg-[#2a3038] shadow-[0_24px_80px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <canvas
            ref={canvasRef}
            className="block h-full w-full touch-none"
            aria-label="Highway Runner 2D game canvas"
          />

          {/* Active Gameplay Top HUD (unobtrusive, zero-pill clean numerals) */}
          {(hud.scene === 'PLAYING' || hud.scene === 'PAUSED') && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-3.5 pb-6 bg-gradient-to-b from-black/60 via-black/25 to-transparent">
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-white/75 leading-none">
                  स्कोर
                </span>
                <span className="font-display text-4xl font-extrabold text-white tabular-nums leading-none drop-shadow-sm mt-0.5">
                  {hud.score}
                </span>
                <div className="mt-1 flex items-center gap-2 text-xs text-white/85 tabular-nums">
                  <span>सिक्के {hud.coins}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hud.speedKmh} km/h</span>
                </div>
              </div>

              <div
                className="pointer-events-auto flex items-center gap-1.5"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/45 text-white hover:bg-black/65 transition-colors backdrop-blur-xs"
                >
                  {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label={hud.scene === 'PAUSED' ? 'गेम जारी रखें' : 'गेम पॉज़ करें'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/45 text-white hover:bg-black/65 transition-colors backdrop-blur-xs"
                >
                  {hud.scene === 'PAUSED' ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                </button>
              </div>
            </div>
          )}

          {/* Speed Progression Flash Banner */}
          {hud.scene === 'PLAYING' && hud.speedBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center">
              <div className="font-display text-3xl font-extrabold tracking-wide text-[#fde047] drop-shadow-[0_3px_10px_rgba(0,0,0,0.75)]">
                {hud.speedBanner}
              </div>
            </div>
          )}

          {/* Subtle Mobile Touch Affordance Arrows at Bottom */}
          {hud.scene === 'PLAYING' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex items-center justify-between px-5 lg:hidden opacity-45">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white">
                <ChevronLeft className="h-6 w-6" />
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white">
                <ChevronRight className="h-6 w-6" />
              </div>
            </div>
          )}

          {/* START SCENE OVERLAY */}
          {hud.scene === 'START' && (
            <div className="absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-b from-black/70 via-black/35 to-black/80 px-6 py-8">
              <div className="flex items-start justify-between">
                <div className="text-xs font-medium text-white/85 tabular-nums">
                  {hud.bestScore > 0 ? `बेस्ट स्कोर · ${hud.bestScore}` : '3-लेन हाईवे'}
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/45 text-white hover:bg-black/65 transition-colors"
                >
                  {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
              </div>

              <div className="my-auto text-center space-y-2">
                <h2 className="font-display text-6xl sm:text-7xl font-extrabold tracking-tight text-white leading-[0.92] drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]">
                  Highway
                  <br />
                  Runner
                </h2>
                <p className="text-sm text-white/80">
                  ट्रैफिक से बचें, सिक्के जमा करें, हाई स्कोर तोड़ें
                </p>
              </div>

              <div className="space-y-4">
                {/* Interactive Car / Bike Selector */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/55 backdrop-blur-xs">
                  <button
                    type="button"
                    onClick={() => selectVehicle('car')}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      hud.vehicle === 'car'
                        ? 'bg-white text-[#181e1c]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <Car className="h-4 w-4" />
                    कार
                  </button>
                  <button
                    type="button"
                    onClick={() => selectVehicle('bike')}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      hud.vehicle === 'bike'
                        ? 'bg-white text-[#181e1c]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <Bike className="h-4 w-4" />
                    बाइक
                  </button>
                </div>

                {/* Primary Start CTA */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] px-6 py-4 font-display text-2xl font-extrabold tracking-wide text-[#181e1c] shadow-lg hover:bg-[#fbbf24] active:scale-[0.985] transition-all whitespace-nowrap shrink-0"
                >
                  <Play className="h-6 w-6 fill-current" />
                  खेल शुरू करें
                </button>

                <div className="flex items-center justify-between gap-2 text-xs text-white/75 px-1">
                  <span className="lg:hidden truncate">बाएं / दाएं टैप करें</span>
                  <span className="hidden lg:inline">← / → या A / D से लेन बदलें</span>
                  <div className="flex items-center gap-3 shrink-0 lg:hidden">
                    {!isOfflineFile && (
                      <a
                        href="/highway-runner.html"
                        download="highway-runner.html"
                        className="underline underline-offset-4 hover:text-[#fde68a] transition-colors whitespace-nowrap shrink-0"
                      >
                        डाउनलोड
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setGuideOpen(true)}
                      className="underline underline-offset-4 hover:text-[#fde68a] transition-colors whitespace-nowrap shrink-0"
                    >
                      GDevelop गाइड
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {hud.scene === 'PAUSED' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/65 px-8 backdrop-blur-xs">
              <div className="w-full max-w-xs space-y-6 text-center">
                <h2 className="font-display text-5xl font-extrabold text-white tracking-tight">
                  रुका हुआ
                </h2>
                <div className="flex items-center justify-center gap-3 text-sm text-white/80 tabular-nums">
                  <span>स्कोर {hud.score}</span>
                  <span aria-hidden="true">·</span>
                  <span>बेस्ट {hud.bestScore}</span>
                </div>
                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] px-6 py-3.5 font-display text-xl font-bold text-[#181e1c] hover:bg-[#fbbf24] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    जारी रखें
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-6 py-3 text-sm font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-4 w-4" />
                    फिर से शुरू करें
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToMenu()}
                    className="w-full py-2.5 text-sm font-medium text-white/75 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    मेन मेन्यू
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER SCENE OVERLAY */}
          {hud.scene === 'GAME_OVER' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/75 px-6 backdrop-blur-xs">
              <div className="w-full max-w-xs space-y-6 text-center">
                <div className="space-y-1">
                  <p className={`text-sm font-semibold ${hud.isNewBest ? 'text-[#fde047]' : 'text-[#fca5a5]'}`}>
                    {hud.isNewBest ? 'नया हाई स्कोर' : 'गेम ओवर'}
                  </p>
                  <h2 className="font-display text-7xl font-extrabold text-white tabular-nums leading-none">
                    {hud.score}
                  </h2>
                  <p className="text-xs text-white/75 tabular-nums pt-1">
                    बेस्ट स्कोर · {hud.bestScore}
                  </p>
                </div>

                {/* Unboxed Run Summary */}
                <div className="grid grid-cols-3 gap-2 py-4 border-y border-white/15 tabular-nums">
                  <div>
                    <div className="text-[11px] text-white/65">सिक्के</div>
                    <div className="font-display text-2xl font-bold text-[#fde047]">{hud.coins}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-white/65">क्लोज़ पास</div>
                    <div className="font-display text-2xl font-bold text-[#6ee7b7]">{hud.nearMisses}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-white/65">टॉप स्पीड</div>
                    <div className="font-display text-2xl font-bold text-white">{hud.speedKmh}</div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startGame()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] px-6 py-4 font-display text-2xl font-extrabold text-[#181e1c] shadow-lg hover:bg-[#fbbf24] active:scale-[0.985] transition-all whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-5 w-5" />
                    फिर खेलें
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToMenu()}
                    className="w-full rounded-xl bg-white/12 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
                  >
                    मेन मेन्यू
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop right rail: Quick vehicle switch + Mute + Reset */}
        <aside className="hidden lg:flex w-48 flex-col justify-between py-10 h-full max-h-[900px]">
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs text-[#9ca8a0]">वाहन चुनें</div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => selectVehicle('car')}
                  className={`flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    hud.vehicle === 'car'
                      ? 'bg-[#f59e0b] text-[#181e1c]'
                      : 'bg-white/5 text-[#d7ddd8] hover:bg-white/10'
                  }`}
                >
                  <Car className="h-4 w-4" />
                  कार
                </button>
                <button
                  type="button"
                  onClick={() => selectVehicle('bike')}
                  className={`flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    hud.vehicle === 'bike'
                      ? 'bg-[#f59e0b] text-[#181e1c]'
                      : 'bg-white/5 text-[#d7ddd8] hover:bg-white/10'
                  }`}
                >
                  <Bike className="h-4 w-4" />
                  बाइक
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="flex w-full items-center gap-2.5 rounded-lg bg-white/5 px-3.5 py-2.5 text-sm font-medium text-[#d7ddd8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {hud.muted ? 'साउंड बंद' : 'साउंड चालू'}
            </button>
          </div>

          <div className="text-xs text-[#7c877f] leading-relaxed">
            हर 50 पॉइंट पर स्पीड +50 बढ़ेगी। सिक्के +10 और क्लोज़ पास +5 देते हैं।
          </div>
        </aside>
      </div>

      <BlueprintModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
}
