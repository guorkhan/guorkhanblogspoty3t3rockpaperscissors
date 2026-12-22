import React, { useEffect, useState } from 'react';
import { nextRpsPair } from '../game/questions';
import type { RpsMove } from '../game/types';

export type HandStage =
  | 'idle'
  | 'shake1_up'
  | 'shake1_down'
  | 'shake2_up'
  | 'shake2_down'
  | 'shake3_up'
  | 'shake3_down'
  | 'reveal';

const MOVE_META: Record<RpsMove, { label: string; badge: string }> = {
  rock: { label: 'ROCK', badge: 'bg-slate-800 text-amber-200 border-slate-600' },
  paper: { label: 'PAPER', badge: 'bg-sky-700 text-white border-sky-400' },
  scissors: { label: 'SCISSORS', badge: 'bg-rose-600 text-white border-rose-300' },
};

/**
 * Crisp minimalist white/currentColor line-art icons matching the triangular RPS design
 * (Rock stone, folded Paper sheet, open Scissors — zero emoji glyphs).
 */
export const RpsLineIcon: React.FC<{ move: RpsMove; className?: string }> = ({
  move,
  className = 'w-6 h-6',
}) => {
  if (move === 'rock') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 44 C8 38, 10 25, 18 19 C25 13, 34 11, 39 17 C46 18, 55 24, 54 34 C53 45, 45 52, 32 52 C21 52, 17 48, 14 44 Z"
          stroke="currentColor"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="42" cy="25" r="2.2" fill="currentColor" />
        <circle cx="24" cy="43" r="2.1" fill="currentColor" />
        <circle cx="29" cy="44" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  if (move === 'paper') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M15 9 H39 L50 20 V55 H15 V9 Z"
          stroke="currentColor"
          strokeWidth="4.8"
          strokeLinejoin="round"
        />
        <path
          d="M39 9 V20 H50"
          stroke="currentColor"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Two open scissor blades */}
      <path
        d="M34 32 L10 47 L28 36 Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M34 32 L22 56 L30 37 Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Connecting shanks */}
      <line x1="33" y1="31" x2="40" y2="21" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="34" y1="33" x2="46" y2="33" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      {/* Finger rings */}
      <circle cx="43" cy="16" r="7" stroke="currentColor" strokeWidth="4.6" />
      <circle cx="52" cy="33" r="7" stroke="currentColor" strokeWidth="4.6" />
      {/* Pivot screw */}
      <circle cx="33" cy="32" r="2.2" fill="#0f172a" />
    </svg>
  );
};

interface AnimatedHandProps {
  side: 'left' | 'right';
  pose: RpsMove;
  stage: HandStage;
  variant: 'modal' | 'hero';
}

/**
 * Articulated cartoon hand SVG facing inward toward the center:
 * - Left hand faces RIGHT (blue team sleeve)
 * - Right hand faces LEFT (orange team sleeve, horizontally mirrored)
 * Supports unmistakable clenched fist (Rock), 5 splayed fingers (Paper),
 * and V-shape index + middle fingers with curled ring/pinky (Scissors).
 */
const AnimatedRpsHand: React.FC<AnimatedHandProps> = ({ side, pose, stage, variant }) => {
  const isLeft = side === 'left';
  const isHero = variant === 'hero';

  const sleeveMain = isLeft ? '#0284C7' : '#EA580C';
  const sleeveDark = isLeft ? '#0369A1' : '#C2410C';
  const cuffStripe = isLeft ? '#7DD3FC' : '#FDBA74';

  const skin = isLeft ? '#FCD5B5' : '#F5C49E';
  const skinShade = isLeft ? '#E8AF84' : '#DD9C6D';
  const outline = '#1E293B';

  const liftPx = isHero ? 12 : 17;
  const dropPx = isHero ? 7 : 11;
  const thrustPx = isHero ? 6 : 9;

  let transformStyle = 'translateY(0px) rotate(0deg) scale(1)';
  if (stage === 'shake1_up' || stage === 'shake2_up' || stage === 'shake3_up') {
    transformStyle = isLeft
      ? `translateY(-${liftPx}px) rotate(-15deg) scale(1.02)`
      : `translateY(-${liftPx}px) rotate(15deg) scale(1.02)`;
  } else if (stage === 'shake1_down' || stage === 'shake2_down' || stage === 'shake3_down') {
    transformStyle = isLeft
      ? `translateY(${dropPx}px) rotate(11deg) scale(0.98)`
      : `translateY(${dropPx}px) rotate(-11deg) scale(0.98)`;
  } else if (stage === 'reveal') {
    transformStyle = isLeft
      ? `translateX(${thrustPx}px) translateY(2px) rotate(4deg) scale(1.07)`
      : `translateX(-${thrustPx}px) translateY(2px) rotate(-4deg) scale(1.07)`;
  }

  const effectivePose: RpsMove = stage === 'reveal' ? pose : 'rock';

  const sizeClass = isHero
    ? 'w-[86px] h-[66px] sm:w-[116px] sm:h-[88px]'
    : 'rps-modal-hand w-[104px] h-[86px] sm:w-[148px] sm:h-[120px]';

  return (
    <div
      data-testid={variant === 'modal' ? `rps-hand-${side}` : undefined}
      data-pose={effectivePose}
      className={`relative flex items-center justify-center ${sizeClass}`}
      style={{
        transform: transformStyle,
        transition:
          stage === 'idle'
            ? 'transform 180ms ease-out'
            : stage === 'reveal'
            ? 'transform 170ms cubic-bezier(0.22, 1.32, 0.36, 1)'
            : 'transform 155ms ease-in-out',
      }}
    >
      <svg
        viewBox="0 0 210 160"
        className={
          isHero
            ? 'w-full h-full drop-shadow-[0_6px_8px_rgba(30,20,8,0.42)]'
            : 'w-full h-full drop-shadow-[0_6px_10px_rgba(15,23,42,0.28)]'
        }
        style={isLeft ? undefined : { transform: 'scaleX(-1)' }}
        aria-hidden="true"
      >
        {/* Forearm Sleeve */}
        <path
          d="M4 54 L58 56 L58 112 L4 114 Z"
          fill={sleeveMain}
          stroke={outline}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <rect x="4" y="96" width="54" height="16" fill={sleeveDark} />
        <rect
          x="44"
          y="56"
          width="14"
          height="56"
          rx="4"
          fill="#FFFFFF"
          stroke={outline}
          strokeWidth="4"
        />
        <line x1="51" y1="62" x2="51" y2="106" stroke={cuffStripe} strokeWidth="4" strokeLinecap="round" />

        {/* Wrist */}
        <rect
          x="56"
          y="62"
          width="24"
          height="44"
          rx="8"
          fill={skin}
          stroke={outline}
          strokeWidth="4"
        />

        {/* ROCK: Tightly clenched fist with thumb wrapped firmly across front */}
        {effectivePose === 'rock' && (
          <g>
            <rect
              x="72"
              y="46"
              width="76"
              height="74"
              rx="26"
              fill={skin}
              stroke={outline}
              strokeWidth="4.5"
            />
            <rect x="112" y="46" width="40" height="20" rx="10" fill={skin} stroke={outline} strokeWidth="4" />
            <rect x="116" y="64" width="42" height="20" rx="10" fill={skin} stroke={outline} strokeWidth="4" />
            <rect x="114" y="82" width="40" height="19" rx="9.5" fill={skin} stroke={outline} strokeWidth="4" />
            <rect x="108" y="99" width="36" height="18" rx="9" fill={skinShade} stroke={outline} strokeWidth="4" />
            <path
              d="M84 54 C92 38, 124 38, 132 54 C138 66, 128 78, 114 76 L92 72 C84 70, 80 62, 84 54 Z"
              fill={skin}
              stroke={outline}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path d="M90 86 Q104 82 114 86" fill="none" stroke={skinShade} strokeWidth="3.2" strokeLinecap="round" />
          </g>
        )}

        {/* PAPER: Wide open palm with all 5 fingers clearly splayed outward */}
        {effectivePose === 'paper' && (
          <g>
            <path
              d="M72 56 C76 44, 108 44, 122 52 L130 108 C118 118, 84 118, 72 104 Z"
              fill={skin}
              stroke={outline}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M84 54 L106 24 C112 16, 125 22, 120 33 L106 58 Z"
              fill={skin}
              stroke={outline}
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <rect
              x="116"
              y="40"
              width="76"
              height="17"
              rx="8.5"
              transform="rotate(-11 116 48)"
              fill={skin}
              stroke={outline}
              strokeWidth="4"
            />
            <rect
              x="120"
              y="60"
              width="82"
              height="18"
              rx="9"
              transform="rotate(-2 120 69)"
              fill={skin}
              stroke={outline}
              strokeWidth="4"
            />
            <rect
              x="118"
              y="81"
              width="74"
              height="17"
              rx="8.5"
              transform="rotate(6 118 89)"
              fill={skin}
              stroke={outline}
              strokeWidth="4"
            />
            <rect
              x="112"
              y="99"
              width="62"
              height="16"
              rx="8"
              transform="rotate(15 112 107)"
              fill={skinShade}
              stroke={outline}
              strokeWidth="4"
            />
            <path d="M92 66 Q104 82 95 100" fill="none" stroke={skinShade} strokeWidth="3.2" strokeLinecap="round" />
          </g>
        )}

        {/* SCISSORS: Index & middle fingers extended in sharp V-shape, ring & pinky curled under thumb */}
        {effectivePose === 'scissors' && (
          <g>
            <rect
              x="72"
              y="52"
              width="66"
              height="66"
              rx="22"
              fill={skin}
              stroke={outline}
              strokeWidth="4.5"
            />
            <rect
              x="116"
              y="48"
              width="80"
              height="19"
              rx="9.5"
              transform="rotate(-21 116 58)"
              fill={skin}
              stroke={outline}
              strokeWidth="4.2"
            />
            <rect
              x="118"
              y="72"
              width="82"
              height="19"
              rx="9.5"
              transform="rotate(11 118 81)"
              fill={skin}
              stroke={outline}
              strokeWidth="4.2"
            />
            <rect x="108" y="88" width="38" height="17" rx="8.5" fill={skinShade} stroke={outline} strokeWidth="4" />
            <rect x="102" y="102" width="34" height="16" rx="8" fill={skinShade} stroke={outline} strokeWidth="4" />
            <path
              d="M84 74 C96 66, 122 72, 126 86 C128 96, 118 104, 104 102 L86 96 C78 92, 78 80, 84 74 Z"
              fill={skin}
              stroke={outline}
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
};

interface RpsHandsAnimationProps {
  variant: 'modal' | 'hero';
  /** When provided, disables the endless auto-loop and drives the exact hands stage externally. */
  controlledStage?: HandStage;
  controlledMoves?: { left: RpsMove; right: RpsMove };
  controlledRibbon?: string;
  controlledOutcome?: 'left' | 'right' | 'tie' | null;
}

export const RpsHandsAnimation: React.FC<RpsHandsAnimationProps> = ({
  variant,
  controlledStage,
  controlledMoves,
  controlledRibbon,
  controlledOutcome = null,
}) => {
  const isControlled = controlledStage !== undefined;
  const [autoStage, setAutoStage] = useState<HandStage>('shake1_up');
  const [autoPair, setAutoPair] = useState<{ left: RpsMove; right: RpsMove }>(() => nextRpsPair(null));
  const [autoBeatLabel, setAutoBeatLabel] = useState<string>('ROCK...');

  // Endless decorative 1-2-3 Rock-Paper-Scissors animation loop (ONLY when uncontrolled, e.g. Hero)
  useEffect(() => {
    if (isControlled) return;
    let active = true;
    let timerId = 0;

    const runCycle = (prevPair: { left: RpsMove; right: RpsMove }) => {
      if (!active) return;

      const schedule = (ms: number, fn: () => void) => {
        timerId = window.setTimeout(() => {
          if (active) fn();
        }, ms);
      };

      setAutoStage('shake1_up');
      setAutoBeatLabel('ROCK...');
      schedule(200, () => {
        setAutoStage('shake1_down');
        schedule(200, () => {
          setAutoStage('shake2_up');
          setAutoBeatLabel('PAPER...');
          schedule(200, () => {
            setAutoStage('shake2_down');
            schedule(200, () => {
              setAutoStage('shake3_up');
              setAutoBeatLabel('SCISSORS...');
              schedule(220, () => {
                const next = nextRpsPair(prevPair);
                setAutoPair(next);
                setAutoStage('reveal');
                setAutoBeatLabel('SHOOT!');
                schedule(1150, () => {
                  runCycle(next);
                });
              });
            });
          });
        });
      });
    };

    runCycle(autoPair);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isControlled]);

  const stage: HandStage = isControlled ? controlledStage : autoStage;
  const leftMove: RpsMove = controlledMoves?.left ?? autoPair.left;
  const rightMove: RpsMove = controlledMoves?.right ?? autoPair.right;
  const beatLabel: string = controlledRibbon ?? autoBeatLabel;
  const isReveal = stage === 'reveal';

  if (variant === 'hero') {
    return (
      <div
        data-testid="title-rps-hands"
        data-stage={stage}
        data-left-move={leftMove}
        data-right-move={rightMove}
        className="relative flex items-center justify-center gap-1.5 sm:gap-3 select-none"
        aria-hidden="true"
      >
        <AnimatedRpsHand side="left" pose={leftMove} stage={stage} variant="hero" />

        <div
          className={`shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-display font-bold text-xs sm:text-sm border-[3px] shadow-[0_4px_10px_rgba(15,23,42,0.35)] transition-transform duration-150 ${
            isReveal
              ? 'bg-amber-400 text-slate-950 border-white scale-115'
              : 'bg-slate-900/90 text-amber-300 border-amber-300/90 scale-100'
          }`}
        >
          VS
        </div>

        <AnimatedRpsHand side="right" pose={rightMove} stage={stage} variant="hero" />
      </div>
    );
  }

  const ribbonTone =
    isReveal && controlledOutcome === 'left'
      ? 'bg-emerald-600 text-white'
      : isReveal && controlledOutcome === 'right'
      ? 'bg-red-600 text-white'
      : isReveal && controlledOutcome === 'tie'
      ? 'bg-amber-400 text-slate-950'
      : 'bg-slate-900 text-amber-300';

  return (
    <div
      data-testid="rps-hands-stage"
      data-stage={stage}
      data-left-move={leftMove}
      data-right-move={rightMove}
      className="rps-modal-stage relative rounded-2xl bg-gradient-to-b from-amber-50 via-orange-50/70 to-amber-100/80 border-2 border-amber-300 px-2 py-2 sm:px-3 sm:py-3.5 flex flex-col items-center justify-center overflow-hidden shadow-inner"
    >
      {/* Countdown / Outcome Ribbon */}
      <div
        data-testid={isReveal && controlledOutcome ? 'rps-secret-outcome' : 'rps-stage-ribbon'}
        className={`mb-1 inline-flex items-center justify-center px-3 py-0.5 rounded-full font-display font-bold text-[11px] sm:text-sm tracking-wider shadow-xs transition-colors duration-150 ${ribbonTone}`}
      >
        {beatLabel}
      </div>

      {/* Facing Blue & Orange Illustrated SVG Hands */}
      <div className="relative w-full flex items-center justify-center gap-1 sm:gap-2">
        <AnimatedRpsHand side="left" pose={leftMove} stage={stage} variant="modal" />

        <div
          className={`shrink-0 w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-display font-bold text-xs sm:text-sm border-2 shadow-sm transition-transform duration-150 ${
            isReveal
              ? 'bg-amber-400 text-slate-950 border-amber-600 scale-115'
              : 'bg-amber-400 text-slate-950 border-white scale-100'
          }`}
        >
          VS
        </div>

        <AnimatedRpsHand side="right" pose={rightMove} stage={stage} variant="modal" />
      </div>

      {/* Live Reveal Badges (crisp SVG line icons + text, zero emojis) */}
      <div className="mt-2 w-full flex items-center justify-between px-2 sm:px-4 min-h-[28px]">
        <span
          data-testid="rps-reveal-left"
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-opacity duration-150 ${
            isReveal ? `${MOVE_META[leftMove].badge} opacity-100` : 'opacity-0'
          }`}
        >
          <RpsLineIcon move={leftMove} className="w-3.5 h-3.5 shrink-0" />
          <span>{MOVE_META[leftMove].label}</span>
        </span>

        <span
          data-testid="rps-reveal-right"
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-opacity duration-150 ${
            isReveal ? `${MOVE_META[rightMove].badge} opacity-100` : 'opacity-0'
          }`}
        >
          <span>{MOVE_META[rightMove].label}</span>
          <RpsLineIcon move={rightMove} className="w-3.5 h-3.5 shrink-0" />
        </span>
      </div>
    </div>
  );
};
