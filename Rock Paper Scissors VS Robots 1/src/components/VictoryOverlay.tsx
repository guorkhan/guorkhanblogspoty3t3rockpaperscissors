import React from 'react';
import { ArrowRight, Home, Map, RotateCcw, Star, Trophy } from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import type { AdventureLevelConfig } from '../game/adventure';
import type { GameState } from '../game/types';

interface VictoryOverlayProps {
  state: GameState;
  onPlayAgain: () => void;
  onMainMenu: () => void;
  adventureLevel?: AdventureLevelConfig | null;
  earnedStars?: 0 | 1 | 2 | 3;
  onNextLevel?: () => void;
  onAdventureMap?: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 32 }, (_, idx) => {
  const colors = ['#0EA5E9', '#F97316', '#FACC15', '#10B981', '#EC4899', '#8B5CF6'];
  return {
    id: idx,
    left: `${(idx * 3.1 + 1.5) % 98}%`,
    color: colors[idx % colors.length],
    delay: `${(idx % 8) * 0.35}s`,
    dur: `${2.6 + (idx % 5) * 0.45}s`,
    width: idx % 2 === 0 ? 12 : 9,
    height: idx % 2 === 0 ? 18 : 12,
  };
});

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  state,
  onPlayAgain,
  onMainMenu,
  adventureLevel = null,
  earnedStars = 0,
  onNextLevel,
  onAdventureMap,
}) => {
  const isLeft = state.winner === 'left';
  const isAdventure = Boolean(adventureLevel);
  const humanWonAdventure = isAdventure && isLeft;
  const hasNextLevel = Boolean(
    humanWonAdventure && adventureLevel && adventureLevel.id < 10 && onNextLevel
  );

  const winnerName = isAdventure
    ? isLeft
      ? 'YOU WIN!'
      : `${adventureLevel!.botName.toUpperCase()} WINS!`
    : isLeft
    ? 'WHITE TEAM WINS!'
    : 'RED TEAM WINS!';

  const winnerStats = isLeft ? state.left : state.right;

  const headerClass = isAdventure
    ? isLeft
      ? 'bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white'
      : 'bg-gradient-to-br from-orange-600 via-orange-500 to-amber-500 text-white'
    : isLeft
    ? 'bg-gradient-to-br from-white via-slate-50 to-slate-200 text-slate-900 border-b-2 border-slate-200'
    : 'bg-gradient-to-br from-red-500 to-red-700 text-white';

  const subtitle = isAdventure
    ? humanWonAdventure
      ? earnedStars === 3
        ? `Perfect victory over ${adventureLevel!.botName}!`
        : earnedStars === 2
        ? `Great job beating ${adventureLevel!.botName}!`
        : `Level ${adventureLevel!.id} cleared!`
      : `${adventureLevel!.botName} reached the final hoop first. Try again!`
    : 'Reached the final hoop first!';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
      data-testid="victory-overlay"
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 animate-fade-in"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      {/* Pure CSS Confetti Rain */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 bottom-0 overflow-hidden"
        aria-hidden="true"
      >
        {CONFETTI_PIECES.map((c) => (
          <span
            key={c.id}
            className="animate-confetti absolute top-0 rounded-sm"
            style={
              {
                left: c.left,
                width: `${c.width}px`,
                height: `${c.height}px`,
                backgroundColor: c.color,
                '--delay': c.delay,
                '--dur': c.dur,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Focused Victory Card */}
      <div className="modal-victory-card animate-pop-in relative z-10 w-full max-w-lg max-h-full bg-white rounded-2xl sm:rounded-3xl border-[3px] sm:border-4 border-amber-400 shadow-2xl overflow-hidden text-center flex flex-col">
        <div className={`modal-victory-head shrink-0 px-3.5 py-2.5 sm:px-6 sm:py-5 ${headerClass}`}>
          <div className="modal-victory-trophy mx-auto w-10 h-10 sm:w-14 sm:h-14 rounded-2xl bg-amber-300 text-amber-900 flex items-center justify-center shadow-md mb-1 sm:mb-2">
            <Trophy className="w-6 h-6 sm:w-9 sm:h-9" />
          </div>
          <div className="min-w-0">
            <h2
              id="victory-heading"
              className="font-display font-bold tracking-wide leading-tight"
              style={{ fontSize: 'clamp(1.35rem, 3.4vw, 2.4rem)' }}
            >
              {winnerName}
            </h2>
            <p
              className={`modal-sub font-semibold text-xs sm:text-base mt-0.5 ${
                !isAdventure && isLeft ? 'text-slate-600' : 'text-white/95'
              }`}
            >
              {subtitle}
            </p>
          </div>

          {/* Golden Stars Display in Adventure Mode */}
          {isAdventure && (
            <div
              data-testid="adventure-victory-stars"
              data-earned-stars={earnedStars}
              className="modal-victory-stars mt-2 flex items-center justify-center gap-2 sm:gap-3"
              aria-label={`Earned ${earnedStars} out of 3 stars`}
            >
              {[1, 2, 3].map((s) => {
                const filled = humanWonAdventure && s <= earnedStars;
                return (
                  <Star
                    key={s}
                    className={`w-8 h-8 sm:w-11 sm:h-11 transition-transform ${
                      filled
                        ? 'fill-amber-300 text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.35)] scale-105'
                        : 'fill-slate-900/35 text-white/40'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-victory-body p-2.5 sm:p-5 bg-[#FFFDF7] flex flex-col gap-2.5 sm:gap-4">
          {/* Clean Tabular Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="modal-victory-stat bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-2 sm:p-3">
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">CORRECT</div>
              <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 tabular-nums mt-0.5 leading-none">
                {isAdventure ? state.left.correctCount : winnerStats.correctCount}
              </div>
            </div>
            <div className="modal-victory-stat bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-2 sm:p-3">
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">
                {isAdventure ? 'MISTAKES' : 'FACE-OFFS'}
              </div>
              <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 tabular-nums mt-0.5 leading-none">
                {isAdventure ? state.left.wrongCount : state.rpsRounds}
              </div>
            </div>
            <div className="modal-victory-stat bg-white rounded-xl sm:rounded-2xl border border-slate-200 p-2 sm:p-3">
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">RPS WINS</div>
              <div className="font-display font-bold text-lg sm:text-2xl text-slate-900 tabular-nums mt-0.5 leading-none">
                {isAdventure ? state.left.rpsWins : winnerStats.rpsWins}
              </div>
            </div>
          </div>

          {isAdventure ? (
            <div className={`modal-victory-actions flex flex-col gap-2 ${hasNextLevel ? 'has-next' : ''}`}>
              {hasNextLevel && (
                <button
                  type="button"
                  data-testid="adventure-next-level-btn"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onNextLevel?.();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNextLevel?.();
                    }
                  }}
                  className="modal-victory-btn w-full flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[52px] px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl sm:rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-white border-2 border-emerald-600 border-b-4 border-b-emerald-700 font-display font-bold text-sm sm:text-lg shadow-md cursor-pointer"
                >
                  <span>Next Level (Lvl {adventureLevel!.id + 1})</span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                </button>
              )}

              <div className="modal-victory-subgrid grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="adventure-replay-btn"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onPlayAgain();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlayAgain();
                    }
                  }}
                  className={`modal-victory-btn flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[48px] px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl sm:rounded-2xl font-display font-bold text-xs sm:text-base active:translate-y-0.5 cursor-pointer border-2 border-b-4 ${
                    hasNextLevel
                      ? 'bg-sky-500 hover:bg-sky-400 text-white border-sky-600 border-b-sky-700'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-600 border-b-emerald-700'
                  }`}
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Replay</span>
                </button>

                <button
                  type="button"
                  data-testid="adventure-map-btn"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onAdventureMap?.();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onAdventureMap?.();
                    }
                  }}
                  className="modal-victory-btn flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[48px] px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-0.5 text-slate-900 border-2 border-slate-300 border-b-4 border-b-slate-400 font-display font-bold text-xs sm:text-base cursor-pointer"
                >
                  <Map className="w-4 h-4 text-orange-600 shrink-0" />
                  <span>Map</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-start="true"
                onPointerDown={(e) => {
                  if (!isPrimaryPointerEvent(e)) return;
                  e.preventDefault();
                  onPlayAgain();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPlayAgain();
                  }
                }}
                className="modal-victory-btn flex items-center justify-center gap-2 min-h-[42px] sm:min-h-[52px] px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-white border-2 border-emerald-600 border-b-4 border-b-emerald-700 font-display font-bold text-sm sm:text-lg shadow-md cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>Play Again</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  if (!isPrimaryPointerEvent(e)) return;
                  e.preventDefault();
                  onMainMenu();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onMainMenu();
                  }
                }}
                className="modal-victory-btn flex items-center justify-center gap-2 min-h-[42px] sm:min-h-[52px] px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 active:translate-y-0.5 text-slate-900 border-2 border-slate-300 border-b-4 border-b-slate-400 font-display font-bold text-sm sm:text-lg cursor-pointer"
              >
                <Home className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>Main Menu</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
