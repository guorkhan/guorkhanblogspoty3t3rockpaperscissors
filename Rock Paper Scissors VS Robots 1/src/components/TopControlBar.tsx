import React from 'react';
import {
  Home,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import type { GameMode, GamePhase } from '../game/types';

interface TopControlBarProps {
  mode: GameMode;
  phase: GamePhase;
  muted: boolean;
  bgmMuted: boolean;
  isFullscreen: boolean;
  canFullscreen?: boolean;
  adventureLabel?: string | null;
  onHome: () => void;
  onOpenGrammar: () => void;
  onTogglePause: () => void;
  onReset: () => void;
  onToggleMute: () => void;
  onToggleBgmMute: () => void;
  onToggleFullscreen: () => void;
}

const MODE_LABELS: Record<GameMode, string> = {
  vocabulary: 'Mode 1 · Vocabulary',
  fill_blanks: 'Mode 2 · Fill in the Blanks',
  word_order: 'Mode 3 · Word Order',
};

export const TopControlBar: React.FC<TopControlBarProps> = ({
  mode,
  phase,
  muted,
  bgmMuted,
  isFullscreen,
  canFullscreen = true,
  adventureLabel = null,
  onHome,
  onOpenGrammar,
  onTogglePause,
  onReset,
  onToggleMute,
  onToggleBgmMute,
  onToggleFullscreen,
}) => {
  const isPaused = phase === 'paused';
  const canPause = phase === 'playing' || phase === 'paused';

  const btnBase =
    'tcb-btn inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default';

  return (
    <div
      role="toolbar"
      aria-label="Game controls"
      className="tcb-bar bar-h w-full shrink-0 bg-slate-900 text-white px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 border-b border-slate-700 z-30 overflow-hidden"
    >
      {/* Left: Compact Brand & Mode Name */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="tcb-brand font-display font-bold text-xs sm:text-base tracking-wide text-amber-300 truncate">
          {adventureLabel ? `🤖 ${adventureLabel}` : 'Rock Paper Scissors'}
        </span>
        <span className="tcb-label hidden md:inline text-slate-500" aria-hidden="true">
          /
        </span>
        <span className="tcb-label hidden md:inline text-xs sm:text-sm font-semibold text-slate-200 truncate">
          {MODE_LABELS[mode]}
        </span>
      </div>

      {/* Right: Classroom Controls + Bright Grammar Button */}
      <div className="tcb-actions flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          data-testid="topbar-grammar-btn"
          aria-label="GRAMMAR"
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onOpenGrammar();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenGrammar();
            }
          }}
          className={`${btnBase} bg-gradient-to-b from-amber-300 to-orange-400 hover:from-amber-200 hover:to-orange-300 text-slate-950 border border-amber-100 shadow-sm font-display`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            📖
          </span>
          <span className="tcb-label hidden sm:inline">GRAMMAR</span>
        </button>

        <button
          type="button"
          aria-label="Home"
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onHome();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onHome();
            }
          }}
          className={`${btnBase} bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700`}
        >
          <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="tcb-label hidden sm:inline">Home</span>
        </button>

        <button
          type="button"
          disabled={!canPause}
          aria-label={isPaused ? 'Resume' : 'Pause'}
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            if (canPause) onTogglePause();
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && canPause) {
              e.preventDefault();
              onTogglePause();
            }
          }}
          className={`${btnBase} ${
            isPaused
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
          }`}
        >
          {isPaused ? (
            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          ) : (
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          )}
          <span className="tcb-label hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          aria-label="Reset"
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onReset();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onReset();
            }
          }}
          className={`${btnBase} bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700`}
        >
          <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="tcb-label hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          aria-label={bgmMuted ? 'Turn music on' : 'Turn music off'}
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onToggleBgmMute();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleBgmMute();
            }
          }}
          className={`${btnBase} ${
            bgmMuted
              ? 'bg-slate-800/70 text-slate-400 border border-slate-700 hover:bg-slate-700'
              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/30'
          }`}
        >
          <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="tcb-label hidden lg:inline">{bgmMuted ? 'Music Off' : 'Music'}</span>
        </button>

        <button
          type="button"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onToggleMute();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleMute();
            }
          }}
          className={`${btnBase} ${
            muted
              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
          }`}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          )}
          <span className="tcb-label hidden lg:inline">{muted ? 'Muted' : 'Sound'}</span>
        </button>

        {canFullscreen && (
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              onToggleFullscreen();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleFullscreen();
              }
            }}
            className={`${btnBase} bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            )}
            <span className="tcb-label hidden lg:inline">
              {isFullscreen ? 'Exit' : 'Fullscreen'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
