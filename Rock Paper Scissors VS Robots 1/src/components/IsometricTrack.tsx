import React, { useEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { GamePhase, HoopCount, PlayerState, TeamSide } from '../game/types';
import { DEFAULT_HOOP_COUNT } from '../game/trackConfig';
import { ConfettiCanvasOverlay } from './ConfettiCanvasOverlay';
import { ArenaScene } from './three/ArenaScene';

interface IsometricTrackProps {
  left: PlayerState;
  right: PlayerState;
  phase: GamePhase;
  winner: TeamSide | null;
  hoopCount?: HoopCount;
  hideHud?: boolean;
  adventureMode?: boolean;
  robotName?: string;
  robotVisorHex?: number;
}

export const IsometricTrack: React.FC<IsometricTrackProps> = ({
  left,
  right,
  phase,
  winner,
  hoopCount = DEFAULT_HOOP_COUNT,
  hideHud = false,
  adventureMode = false,
  robotName = 'ROBOT',
  robotVisorHex,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaScene | null>(null);
  const initialPropsRef = useRef({
    left,
    right,
    phase,
    winner,
    hoopCount,
    adventureMode,
    robotVisorHex,
  });
  const [webglFailed, setWebglFailed] = useState(false);

  // Mount Three.js WebGL arena ONCE (never tear down on HUD/state updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let arena: ArenaScene;
    try {
      arena = new ArenaScene(container, initialPropsRef.current);
    } catch (err) {
      // Very old browsers / blocked WebGL: keep the quiz playable with a friendly fallback.
      console.warn('3D arena could not start:', err);
      setWebglFailed(true);
      return;
    }
    sceneRef.current = arena;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      arena.resize(rect.width, rect.height);
    };
    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(container);
    }
    // Fallbacks for browsers without ResizeObserver & for mobile rotation / visualViewport address-bar changes
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
      arena.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Push live gameplay snapshots into Three.js ref without recreating WebGL context
  useEffect(() => {
    sceneRef.current?.updateProps({
      left,
      right,
      phase,
      winner,
      hoopCount,
      adventureMode,
      robotVisorHex,
    });
  }, [left, right, phase, winner, hoopCount, adventureMode, robotVisorHex]);

  const rightStart = hoopCount + 1;
  const leftPenaltySec =
    left.status === 'penalty' ? Math.max(1, Math.ceil(left.phaseRemainingMs / 1000)) : 0;
  const rightPenaltySec =
    right.status === 'penalty' ? Math.max(1, Math.ceil(right.phaseRemainingMs / 1000)) : 0;

  const celebrating = phase === 'victory' && winner !== null;
  const winnerIsLeft = winner === 'left';

  const chip =
    'flex items-center gap-1 sm:gap-2 bg-white/95 px-2 sm:px-3.5 py-0.5 sm:py-1.5 rounded-lg sm:rounded-xl border-2 shadow-md whitespace-nowrap';

  const bannerText = adventureMode
    ? winnerIsLeft
      ? 'YOU WIN!'
      : `${robotName.toUpperCase()} WINS!`
    : winnerIsLeft
    ? 'WHITE TEAM WINS!'
    : 'RED TEAM WINS!';

  return (
    <section
      aria-label="3D Hula Hoop Sports Arena"
      data-testid="isometric-track"
      data-hoop-count={hoopCount}
      data-left-pos={left.pos}
      data-right-pos={right.pos}
      className="relative w-full h-full overflow-hidden bg-[#D6862C]"
    >
      {/* Dedicated Empty WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Lightweight 2D Canvas Confetti Rain during 5s Victory Trophy Lift */}
      <ConfettiCanvasOverlay active={celebrating} />

      {webglFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center px-4 text-white bg-gradient-to-b from-slate-800 to-slate-950">
          <Trophy className="w-8 h-8 text-amber-300" />
          <p className="font-display font-bold text-base sm:text-xl">Rock Paper Scissors Race</p>
          <p className="text-xs sm:text-sm font-semibold text-white/85 max-w-md">
            3D view is not available in this browser, but the race still works —{' '}
            {adventureMode ? 'You are' : 'White Team is'} at{' '}
            {left.pos === 0 ? 'START' : `hoop ${left.pos}/${hoopCount}`},{' '}
            {adventureMode ? robotName : 'Red Team'} is at{' '}
            {right.pos === rightStart ? 'START' : `hoop ${rightStart - right.pos}/${hoopCount}`}.
          </p>
        </div>
      )}

      {/* Clean Corner Team HUD Readouts (No backdrop-blur over WebGL!) */}
      {!hideHud && (
        <div className="pointer-events-none absolute top-1.5 sm:top-2.5 left-1.5 right-1.5 sm:left-3 sm:right-3 flex items-center justify-between text-[10px] sm:text-sm font-bold z-10">
          {adventureMode ? (
            <div className={`${chip} text-blue-950 border-blue-500`}>
              <span
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-blue-600 border-2 border-white shadow-xs shrink-0"
                aria-hidden="true"
              />
              <span className="font-display tracking-wide text-blue-700">YOU</span>
              <span className="text-blue-200" aria-hidden="true">·</span>
              <span data-testid="hud-left-hoop" className="text-slate-950 tabular-nums font-extrabold">
                {left.pos === 0 ? 'START' : `HOOP ${left.pos}/${hoopCount}`}
              </span>
              {leftPenaltySec > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-red-600 text-white text-[10px] sm:text-xs tabular-nums">
                  {leftPenaltySec}s
                </span>
              )}
            </div>
          ) : (
            <div className={`${chip} text-slate-900 border-slate-400`}>
              <span
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-white border-2 border-red-600 shrink-0"
                aria-hidden="true"
              />
              <span className="font-display tracking-wide text-slate-800">WHITE</span>
              <span className="hidden sm:inline font-display tracking-wide text-slate-800 -ml-1">
                TEAM
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span data-testid="hud-left-hoop" className="text-slate-950 tabular-nums font-extrabold">
                {left.pos === 0 ? 'START' : `HOOP ${left.pos}/${hoopCount}`}
              </span>
              {leftPenaltySec > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-red-600 text-white text-[10px] sm:text-xs tabular-nums">
                  {leftPenaltySec}s
                </span>
              )}
            </div>
          )}

          {adventureMode ? (
            <div className={`${chip} text-orange-950 border-orange-500`}>
              {rightPenaltySec > 0 && (
                <span className="mr-0.5 px-1.5 py-0.5 rounded-md bg-red-600 text-white text-[10px] sm:text-xs tabular-nums">
                  {rightPenaltySec}s
                </span>
              )}
              <span data-testid="hud-right-hoop" className="text-slate-950 tabular-nums font-extrabold">
                {right.pos === rightStart ? 'START' : `HOOP ${rightStart - right.pos}/${hoopCount}`}
              </span>
              <span className="text-orange-300" aria-hidden="true">·</span>
              <span className="font-display tracking-wide text-orange-600 max-w-[110px] sm:max-w-none truncate">
                🤖 {robotName}
              </span>
            </div>
          ) : (
            <div className={`${chip} text-red-950 border-red-600`}>
              {rightPenaltySec > 0 && (
                <span className="mr-0.5 px-1.5 py-0.5 rounded-md bg-red-600 text-white text-[10px] sm:text-xs tabular-nums">
                  {rightPenaltySec}s
                </span>
              )}
              <span data-testid="hud-right-hoop" className="text-slate-950 tabular-nums font-extrabold">
                {right.pos === rightStart ? 'START' : `HOOP ${rightStart - right.pos}/${hoopCount}`}
              </span>
              <span className="text-red-300" aria-hidden="true">·</span>
              <span className="font-display tracking-wide text-red-600">RED</span>
              <span className="hidden sm:inline font-display tracking-wide text-red-600 -ml-1">
                TEAM
              </span>
              <span
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-600 border-2 border-white shadow-xs shrink-0"
                aria-hidden="true"
              />
            </div>
          )}
        </div>
      )}

      {/* Trophy-celebration banner (shown while the 3D team celebrates, before the results pop-up) */}
      {celebrating && (
        <div
          data-testid="celebration-banner"
          className="celebration-banner pointer-events-none absolute left-0 right-0 top-9 sm:top-14 flex justify-center z-10"
        >
          <div
            key={String(winner)}
            className={`animate-banner-in flex items-center gap-2 sm:gap-3 px-3 sm:px-6 py-1 sm:py-2 rounded-full border-2 sm:border-4 shadow-xl ${
              adventureMode
                ? winnerIsLeft
                  ? 'bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 border-amber-300 text-white'
                  : 'bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 border-slate-900 text-white'
                : winnerIsLeft
                ? 'bg-gradient-to-r from-white via-slate-50 to-slate-100 border-red-600 text-slate-900'
                : 'bg-gradient-to-r from-red-600 to-red-700 border-amber-300 text-white'
            }`}
          >
            <Trophy
              className={`w-5 h-5 sm:w-8 sm:h-8 shrink-0 ${
                adventureMode || !winnerIsLeft ? 'text-amber-300' : 'text-amber-500'
              }`}
            />
            <span
              className="font-display font-bold tracking-wide whitespace-nowrap"
              style={{ fontSize: 'clamp(0.85rem, 2.8vw, 1.9rem)' }}
            >
              {bannerText}
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
