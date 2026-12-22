import React, { useEffect, useRef } from 'react';
import { Crown, Home, Lock, Play, Star } from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import {
  ADVENTURE_LEVELS,
  getTotalAdventureStars,
  type AdventureLevelConfig,
  type AdventureProgress,
} from '../game/adventure';

interface AdventureMapScreenProps {
  progress: AdventureProgress;
  newlyUnlockedLevel: number | null;
  onStartLevel: (level: AdventureLevelConfig) => void;
  onBackHome: () => void;
}

/**
 * S-curve winding horizontal positions (%) for Levels 1..10 along the vertical map.
 * Produces an inviting Mario/Candy-Crush style road that fits both wide desktop & narrow mobile screens.
 */
const NODE_X_PCT = [24, 62, 76, 40, 22, 60, 76, 42, 24, 52];
const ROW_STEP = 136;
const TOP_PAD = 88;
const BOTTOM_PAD = 98;

export const AdventureMapScreen: React.FC<AdventureMapScreenProps> = ({
  progress,
  newlyUnlockedLevel,
  onStartLevel,
  onBackHome,
}) => {
  const totalStars = getTotalAdventureStars(progress);
  const maxStars = ADVENTURE_LEVELS.length * 3;
  const focusNodeRef = useRef<HTMLButtonElement | null>(null);

  const mapHeight = TOP_PAD + (ADVENTURE_LEVELS.length - 1) * ROW_STEP + BOTTOM_PAD;
  const points = ADVENTURE_LEVELS.map((_, idx) => ({
    x: NODE_X_PCT[idx] * 6, // SVG viewBox width = 600
    y: TOP_PAD + idx * ROW_STEP,
  }));

  // Auto-scroll smoothly to the highest unlocked (or newly unlocked) level on open
  useEffect(() => {
    const id = window.setTimeout(() => {
      focusNodeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(id);
  }, [progress.highestUnlockedLevel, newlyUnlockedLevel]);

  const buildSegmentPath = (fromIdx: number, toIdx: number): string => {
    const a = points[fromIdx];
    const b = points[toIdx];
    const midY = (a.y + b.y) * 0.5;
    return `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`;
  };

  return (
    <div
      data-testid="adventure-map-screen"
      className="app-shell adventure-map-shell"
    >
      {/* FIXED TOP HEADER (Always visible on Portrait, Landscape, & Address-Bar-Compressed Viewports) */}
      <header className="shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-slate-950/92 border-b-2 border-amber-400/80 shadow-lg">
        <button
          type="button"
          data-testid="adventure-home-btn"
          aria-label="Ana Sayfa"
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onBackHome();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onBackHome();
            }
          }}
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border-2 border-slate-300 border-b-4 border-b-slate-400 font-display font-bold text-xs sm:text-base active:translate-y-0.5 cursor-pointer"
        >
          <Home className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-blue-600" />
          <span>Ana Sayfa</span>
        </button>

        <div className="min-w-0 flex flex-col items-center text-center">
          <h1 className="font-display font-bold text-white tracking-wide leading-tight truncate text-sm sm:text-xl md:text-2xl">
            🤖 PLAY VS ROBOTS
          </h1>
          <span className="hidden xs:inline sm:inline text-[10px] sm:text-xs font-bold text-amber-200 tracking-wide">
            10-Level Adventure Map · Beat Each Bot to Unlock the Next!
          </span>
        </div>

        <div
          data-testid="adventure-total-stars"
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-amber-400 text-slate-950 border-2 border-white border-b-4 border-b-amber-600 font-display font-bold text-xs sm:text-base shadow-md tabular-nums shrink-0"
        >
          <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-700 text-amber-900 shrink-0" />
          <span>
            {totalStars} / {maxStars}
          </span>
        </div>
      </header>

      {/* SCROLLABLE WINDING 10-LEVEL ADVENTURE ROAD */}
      <main className="home-scroll-safe relative flex-1 min-h-0 w-full">
        {/* Decorative floating clouds & meadow hills (pure SVG, zero performance cost) */}
        <div className="relative mx-auto w-full max-w-2xl px-2 sm:px-6" style={{ height: `${mapHeight}px` }}>
          {/* Winding Road SVG Layer */}
          <svg
            viewBox={`0 0 600 ${mapHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {/* Soft decorative sky clouds & meadow accents */}
            <g fill="rgba(255,255,255,0.22)">
              <ellipse cx="490" cy="85" rx="64" ry="20" />
              <ellipse cx="520" cy="76" rx="34" ry="18" />
              <ellipse cx="92" cy="240" rx="58" ry="18" />
              <ellipse cx="122" cy="232" rx="30" ry="15" />
              <ellipse cx="515" cy="520" rx="60" ry="18" />
              <ellipse cx="86" cy="860" rx="56" ry="18" />
              <ellipse cx="505" cy="1120" rx="64" ry="20" />
            </g>

            {/* Outer warm road curb */}
            {ADVENTURE_LEVELS.slice(0, -1).map((lvl, idx) => (
              <path
                key={`road-border-${lvl.id}`}
                d={buildSegmentPath(idx, idx + 1)}
                fill="none"
                stroke="rgba(15, 23, 42, 0.28)"
                strokeWidth="30"
                strokeLinecap="round"
              />
            ))}

            {/* Base road surface */}
            {ADVENTURE_LEVELS.slice(0, -1).map((lvl, idx) => {
              const targetLevelId = lvl.id + 1;
              const isUnlockedSeg = targetLevelId <= progress.highestUnlockedLevel;
              return (
                <path
                  key={`road-base-${lvl.id}`}
                  d={buildSegmentPath(idx, idx + 1)}
                  fill="none"
                  stroke={isUnlockedSeg ? '#FEF3C7' : '#CBD5E1'}
                  strokeWidth="22"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Glowing unlocked path highlight + animated unlock beam */}
            {ADVENTURE_LEVELS.slice(0, -1).map((lvl, idx) => {
              const targetLevelId = lvl.id + 1;
              const isUnlockedSeg = targetLevelId <= progress.highestUnlockedLevel;
              const isNewlyUnlockedSeg = newlyUnlockedLevel === targetLevelId;
              if (!isUnlockedSeg) {
                return (
                  <path
                    key={`road-dash-${lvl.id}`}
                    d={buildSegmentPath(idx, idx + 1)}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="5"
                    strokeDasharray="10 12"
                    strokeLinecap="round"
                  />
                );
              }
              return (
                <path
                  key={`road-glow-${lvl.id}`}
                  d={buildSegmentPath(idx, idx + 1)}
                  fill="none"
                  stroke={isNewlyUnlockedSeg ? '#FACC15' : '#10B981'}
                  strokeWidth={isNewlyUnlockedSeg ? '10' : '8'}
                  strokeLinecap="round"
                  className={isNewlyUnlockedSeg ? 'animate-path-unlock' : ''}
                />
              );
            })}
          </svg>

          {/* 10 Interactive Level Nodes */}
          {ADVENTURE_LEVELS.map((level, idx) => {
            const unlocked = level.id <= progress.highestUnlockedLevel;
            const stars = progress.starsByLevel[level.id] ?? 0;
            const isCurrentFrontier = level.id === progress.highestUnlockedLevel;
            const isNewlyUnlocked = newlyUnlockedLevel === level.id;
            const leftPct = NODE_X_PCT[idx];
            const topPx = TOP_PAD + idx * ROW_STEP;
            const cardOnRight = leftPct <= 50;

            return (
              <div
                key={level.id}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPx}px`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 flex items-center"
              >
                <div className="relative flex flex-col items-center">
                  {/* Pulsing ring for current frontier or newly unlocked node */}
                  {(isCurrentFrontier || isNewlyUnlocked) && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-2 rounded-full border-4 border-amber-300 animate-ping opacity-60"
                    />
                  )}

                  <button
                    ref={isCurrentFrontier ? focusNodeRef : undefined}
                    type="button"
                    disabled={!unlocked}
                    data-testid={`adventure-level-${level.id}`}
                    data-unlocked={unlocked ? 'true' : 'false'}
                    data-stars={stars}
                    aria-label={
                      unlocked
                        ? `Play ${level.displayTitle}, ${level.modeBadge}, ${stars} of 3 stars`
                        : `${level.displayTitle} locked`
                    }
                    onClick={() => {
                      if (unlocked) onStartLevel(level);
                    }}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 border-b-[6px] flex flex-col items-center justify-center shadow-xl transition-transform ${
                      unlocked
                        ? level.isBoss
                          ? 'bg-gradient-to-b from-red-500 via-orange-500 to-amber-500 border-amber-200 border-b-red-800 text-white hover:scale-105 active:scale-95 cursor-pointer'
                          : isCurrentFrontier
                          ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-white border-b-emerald-800 text-white hover:scale-105 active:scale-95 cursor-pointer'
                          : 'bg-gradient-to-b from-blue-500 to-indigo-600 border-white border-b-indigo-800 text-white hover:scale-105 active:scale-95 cursor-pointer'
                        : 'bg-slate-300 border-slate-100 border-b-slate-500 text-slate-500 cursor-not-allowed opacity-90'
                    }`}
                  >
                    {!unlocked ? (
                      <>
                        <Lock className="w-5 h-5 sm:w-6 sm:h-6" />
                        <span className="font-display font-bold text-xs leading-none mt-0.5">
                          {level.id}
                        </span>
                      </>
                    ) : level.isBoss ? (
                      <>
                        <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-amber-200 fill-amber-300" />
                        <span className="font-display font-bold text-base sm:text-lg leading-none">
                          10
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-display font-bold text-xl sm:text-2xl leading-none">
                          {level.id}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                          {stars > 0 ? 'REPLAY' : 'PLAY'}
                        </span>
                      </>
                    )}
                  </button>

                  {/* 1-3 Golden Stars directly beneath each level circle */}
                  <div
                    className="mt-1 flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-950/75 border border-white/25 shadow-sm"
                    aria-hidden="true"
                  >
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                          s <= stars
                            ? 'fill-amber-400 text-amber-300'
                            : 'fill-slate-700 text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Compact Info Tag beside the node */}
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (unlocked) onStartLevel(level);
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 w-[142px] sm:w-[196px] text-left rounded-2xl border-2 px-2.5 py-1.5 shadow-lg transition-all ${
                    cardOnRight ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]'
                  } ${
                    unlocked
                      ? level.isBoss
                        ? 'bg-gradient-to-br from-slate-900 to-red-950 border-amber-400 text-white hover:scale-[1.02] cursor-pointer'
                        : 'bg-white/95 border-white text-slate-900 hover:bg-amber-50 hover:scale-[1.02] cursor-pointer'
                      : 'bg-slate-200/90 border-slate-300 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-display font-bold text-xs sm:text-sm truncate ${
                        level.isBoss && unlocked ? 'text-amber-300' : ''
                      }`}
                    >
                      {level.botName}
                    </span>
                    {unlocked && (
                      <Play className="w-3.5 h-3.5 shrink-0 fill-emerald-500 text-emerald-500" />
                    )}
                  </div>
                  <div
                    className={`text-[10px] sm:text-xs font-bold truncate mt-0.5 ${
                      level.isBoss && unlocked ? 'text-amber-100/90' : 'text-slate-600'
                    }`}
                  >
                    {level.modeBadge}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: unlocked ? level.accentHex : '#94A3B8' }}
                    />
                    <span
                      className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide ${
                        level.isBoss && unlocked ? 'text-red-300' : 'text-slate-500'
                      }`}
                    >
                      {level.difficultyLabel}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
