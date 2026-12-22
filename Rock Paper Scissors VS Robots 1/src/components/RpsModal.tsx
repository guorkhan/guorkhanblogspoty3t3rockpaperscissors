import React, { useEffect, useRef, useState } from 'react';
import { Check, Lock, Trophy } from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import {
  createSecretRpsButtonOrders,
  resolveSecretRpsClash,
  type SecretRpsOrders,
  type SecretRpsResolution,
} from '../game/rpsSecret';
import { soundEngine } from '../game/soundEngine';
import type { RpsMove, TeamSide } from '../game/types';
import { RpsHandsAnimation, RpsLineIcon, type HandStage } from './RpsHandsAnimation';

export const RPS_OPEN_GUARD_MS = 700;

interface RpsModalProps {
  onSelectWinner: (winner: TeamSide) => void;
}

const MOVE_LABEL: Record<RpsMove, string> = {
  rock: 'ROCK',
  paper: 'PAPER',
  scissors: 'SCISSORS',
};

/**
 * Exact triangular corner coordinates (percentage of the triangle box)
 * matching the classic black-triangle RPS layout:
 * - Index 0: Top corner
 * - Index 1: Bottom-left corner
 * - Index 2: Bottom-right corner
 */
const TRIANGLE_CORNER_POSITIONS: readonly { top: string; left: string; corner: string }[] = [
  { top: '42%', left: '50%', corner: 'top' },
  { top: '78%', left: '31.5%', corner: 'bottom-left' },
  { top: '78%', left: '68.5%', corner: 'bottom-right' },
];

export const RpsModal: React.FC<RpsModalProps> = ({ onSelectWinner }) => {
  const [orders, setOrders] = useState<SecretRpsOrders>(() =>
    createSecretRpsButtonOrders()
  );
  const [leftPick, setLeftPick] = useState<RpsMove | null>(null);
  const [rightPick, setRightPick] = useState<RpsMove | null>(null);
  const [handStage, setHandStage] = useState<HandStage>('idle');
  const [beatText, setBeatText] = useState<string>('READY!');
  const [resolution, setResolution] = useState<SecretRpsResolution | null>(null);
  const [isDrawRetry, setIsDrawRetry] = useState(false);

  const leftPickRef = useRef<RpsMove | null>(null);
  const rightPickRef = useRef<RpsMove | null>(null);
  const clashRunningRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  // Ignore accidental late answer taps for the first 700ms after the RPS modal opens
  const openedAtRef = useRef<number>(performance.now());
  const isOpenGuardActive = () => performance.now() - openedAtRef.current < RPS_OPEN_GUARD_MS;

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const schedule = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const triggerShowdown = (lMove: RpsMove, rMove: RpsMove) => {
    if (clashRunningRef.current) return;
    clashRunningRef.current = true;
    setIsDrawRetry(false);

    const outcome = resolveSecretRpsClash(lMove, rMove);
    setResolution(outcome);

    // 3 distinct shakes from the previously still hands, then stop cleanly on the revealed SVG poses
    setHandStage('shake1_up');
    setBeatText('1 · ROCK...');
    soundEngine.playTap();

    schedule(190, () => {
      setHandStage('shake1_down');
    });
    schedule(380, () => {
      setHandStage('shake2_up');
      setBeatText('2 · PAPER...');
      soundEngine.playTap();
    });
    schedule(570, () => {
      setHandStage('shake2_down');
    });
    schedule(760, () => {
      setHandStage('shake3_up');
      setBeatText('3 · SCISSORS...');
      soundEngine.playTap();
    });
    schedule(950, () => {
      setHandStage('shake3_down');
    });
    schedule(1100, () => {
      setHandStage('reveal');
      if (outcome.outcome === 'tie') {
        setBeatText('DRAW!');
        soundEngine.playTap();
        setIsDrawRetry(true);
        schedule(1200, () => {
          // Reshuffle both triangles with brand-new independent corner arrangements for the rematch
          leftPickRef.current = null;
          rightPickRef.current = null;
          clashRunningRef.current = false;
          setLeftPick(null);
          setRightPick(null);
          setResolution(null);
          setOrders(createSecretRpsButtonOrders());
          setHandStage('idle');
          setBeatText('READY!');
        });
      } else {
        setBeatText(outcome.outcome === 'left' ? 'WHITE WINS!' : 'RED WINS!');
        soundEngine.playCorrect();
        const winnerSide: TeamSide = outcome.outcome;
        schedule(1250, () => {
          onSelectWinner(winnerSide);
        });
      }
    });
  };

  const handleSecretPick = (side: TeamSide, move: RpsMove) => {
    if (isOpenGuardActive()) return;
    if (clashRunningRef.current) return;
    if (side === 'left' && leftPickRef.current !== null) return;
    if (side === 'right' && rightPickRef.current !== null) return;

    soundEngine.unlock();
    soundEngine.playTap();

    if (side === 'left') {
      leftPickRef.current = move;
      setLeftPick(move);
      if (rightPickRef.current === null) {
        setBeatText('WHITE READY!');
      }
    } else {
      rightPickRef.current = move;
      setRightPick(move);
      if (leftPickRef.current === null) {
        setBeatText('RED READY!');
      }
    }

    if (leftPickRef.current !== null && rightPickRef.current !== null) {
      triggerShowdown(leftPickRef.current, rightPickRef.current);
    }
  };

  const handleManualWinner = (winner: TeamSide) => {
    if (isOpenGuardActive()) return;
    if (clashRunningRef.current) return;
    clearTimers();
    onSelectWinner(winner);
  };

  const renderSecretTriangle = (
    side: TeamSide,
    moveOrder: readonly [RpsMove, RpsMove, RpsMove],
    picked: RpsMove | null
  ) => {
    const isLeft = side === 'left';
    const isLocked = picked !== null;
    const isPicking = handStage === 'idle';
    const strokeColor = isLeft ? '#f8fafc' : '#f87171';

    return (
      <div
        data-testid={`rps-secret-${side}`}
        data-order={moveOrder.join(',')}
        data-locked={isLocked ? 'true' : 'false'}
        className={`rps-secret-dock shrink-0 flex flex-col items-center gap-1 select-none ${
          isLeft
            ? 'order-2 justify-self-start min-[560px]:order-1'
            : 'order-3 justify-self-end min-[560px]:order-3'
        }`}
      >
        <span
          className={`font-display font-bold text-[10px] sm:text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900/90 border ${
            isLeft
              ? 'text-slate-100 border-white/75'
              : 'text-red-300 border-red-400/85'
          }`}
        >
          {isLeft ? 'WHITE' : 'RED'}
        </span>

        {/* Black Triangle Picker with 3 Corner Line-Art Icons */}
        <div className="rps-triangle-box relative w-[124px] h-[104px] min-[560px]:w-[132px] min-[560px]:h-[112px] sm:w-[148px] sm:h-[124px]">
          <svg
            viewBox="0 0 150 126"
            className="absolute inset-0 w-full h-full drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)] pointer-events-none"
            aria-hidden="true"
          >
            <polygon
              points="75,5 6,121 144,121"
              fill="#070b14"
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </svg>

          {!isLocked && isPicking ? (
            moveOrder.map((move, idx) => {
              const pos = TRIANGLE_CORNER_POSITIONS[idx];
              return (
                <button
                  key={`${side}-${move}-${idx}`}
                  type="button"
                  data-testid={`rps-secret-${side}-${move}`}
                  data-corner={pos.corner}
                  data-slot-index={idx}
                  aria-label={`${isLeft ? 'White' : 'Red'} team secret choice: ${MOVE_LABEL[move]}`}
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    e.stopPropagation();
                    handleSecretPick(side, move);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSecretPick(side, move);
                    }
                  }}
                  style={{ top: pos.top, left: pos.left }}
                  className="rps-triangle-btn absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full text-white hover:bg-white/15 active:scale-90 flex items-center justify-center transition-transform cursor-pointer"
                >
                  <RpsLineIcon move={move} className="rps-triangle-icon w-6 h-6 sm:w-7 sm:h-7" />
                </button>
              );
            })
          ) : (
            <div
              data-testid={`rps-secret-${side}-locked`}
              style={{ top: '65%', left: '50%' }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex flex-col items-center justify-center ${
                isLocked
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                  : 'bg-slate-800/80 border-slate-600 text-slate-400'
              }`}
            >
              {isLocked ? (
                <>
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
                  <span className="text-[8px] font-extrabold uppercase leading-none">OK</span>
                </>
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const controlledMoves = resolution
    ? { left: resolution.leftMove, right: resolution.rightMove }
    : { left: 'rock' as RpsMove, right: 'rock' as RpsMove };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rps-modal-title"
      data-testid="rps-modal"
      className="fixed top-0 left-0 right-0 z-50 grid grid-cols-2 grid-rows-[auto_auto] content-center min-[560px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[560px]:grid-rows-1 items-center gap-2 sm:gap-3 bg-slate-950/75 px-1.5 py-2 sm:px-3 sm:py-3"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      {/* FAR-LEFT EDGE: Discreet Triangular Secret RPS Picker for White Team */}
      {renderSecretTriangle('left', orders.leftOrder, leftPick)}

      {/* CENTER MODAL: Physical Winner Buttons + Controlled Illustrated SVG Hands Stage */}
      <div className="modal-rps-card animate-pop-in order-1 col-span-2 min-[560px]:col-span-1 min-[560px]:order-2 w-full max-w-3xl max-h-full mx-auto bg-white rounded-2xl sm:rounded-3xl border-[3px] sm:border-4 border-amber-400 shadow-2xl p-2.5 sm:p-5 text-center flex flex-col gap-2 sm:gap-3.5 overflow-hidden">
        {/* Header */}
        <div className="modal-rps-head flex flex-col items-center gap-0.5 sm:gap-1 shrink-0">
          <div className="modal-rps-badge inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-[10px] sm:text-xs uppercase tracking-wider">
            <span>Face-to-Face Clash!</span>
          </div>
          <h2
            id="rps-modal-title"
            className="font-display font-bold text-slate-900 leading-tight"
            style={{ fontSize: 'clamp(1.1rem, 3vw, 2.1rem)' }}
          >
            Rock Paper Scissors
          </h2>
          <p className="modal-sub text-slate-600 font-semibold text-[11px] sm:text-sm">
            {isDrawRetry
              ? 'DRAW! Triangle corners reshuffled — pick secretly again!'
              : handStage !== 'idle' && handStage !== 'reveal'
              ? '1... 2... 3... Clash!'
              : leftPick && !rightPick
              ? 'White Team is locked in! Waiting for Red Team...'
              : rightPick && !leftPick
              ? 'Red Team is locked in! Waiting for White Team...'
              : 'Pick secretly in your corner triangle OR play face-to-face & tap the winner!'}
          </p>
        </div>

        {/* 3-Column Stage: Manual Left Winner | Center SVG Hands Stage | Manual Right Winner */}
        <div className="modal-rps-grid grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1fr)] items-center gap-2 sm:gap-3 min-h-0">
          {/* WHITE TEAM (LEFT) WON BUTTON (Manual / Physical Play Preserved) */}
          <button
            type="button"
            disabled={handStage !== 'idle'}
            data-testid="rps-left-won"
            aria-label="White Team Won Rock Paper Scissors"
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              handleManualWinner('left');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleManualWinner('left');
              }
            }}
            className="modal-rps-btn order-2 md:order-1 min-h-[64px] md:min-h-[130px] px-2 sm:px-3.5 py-2 sm:py-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 hover:from-slate-50 hover:to-slate-200 active:translate-y-0.5 text-slate-900 border-2 border-slate-400 border-b-[5px] border-b-slate-500 shadow-lg flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <Trophy className="w-5 h-5 sm:w-8 sm:h-8 text-red-600 shrink-0" />
            <span
              className="font-display font-bold leading-tight tracking-wide text-slate-900"
              style={{ fontSize: 'clamp(0.88rem, 1.9vw, 1.32rem)' }}
            >
              WHITE TEAM WON!
            </span>
            <span className="modal-rps-sub text-[10px] sm:text-xs font-bold text-slate-600">
              White Team stays &amp; races on
            </span>
          </button>

          {/* CENTER STAGE: Custom Illustrated SVG Hands (Still until both pick -> 3 shakes -> stop & reveal!) */}
          <div className="modal-rps-anim col-span-2 md:col-span-1 order-1 md:order-2">
            <RpsHandsAnimation
              variant="modal"
              controlledStage={handStage}
              controlledMoves={controlledMoves}
              controlledRibbon={beatText}
              controlledOutcome={resolution?.outcome ?? null}
            />
          </div>

          {/* RED TEAM (RIGHT) WON BUTTON (Manual / Physical Play Preserved) */}
          <button
            type="button"
            disabled={handStage !== 'idle'}
            data-testid="rps-right-won"
            aria-label="Red Team Won Rock Paper Scissors"
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              handleManualWinner('right');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleManualWinner('right');
              }
            }}
            className="modal-rps-btn order-3 min-h-[64px] md:min-h-[130px] px-2 sm:px-3.5 py-2 sm:py-3 rounded-2xl bg-gradient-to-b from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 active:translate-y-0.5 text-white border-2 border-red-800 border-b-[5px] border-b-red-900 shadow-lg flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <Trophy className="w-5 h-5 sm:w-8 sm:h-8 text-amber-200 shrink-0" />
            <span
              className="font-display font-bold leading-tight tracking-wide"
              style={{ fontSize: 'clamp(0.88rem, 1.9vw, 1.32rem)' }}
            >
              RED TEAM WON!
            </span>
            <span className="modal-rps-sub text-[10px] sm:text-xs font-bold text-red-100">
              Red Team stays &amp; races on
            </span>
          </button>
        </div>
      </div>

      {/* FAR-RIGHT EDGE: Discreet Triangular Secret RPS Picker for Red Team */}
      {renderSecretTriangle('right', orders.rightOrder, rightPick)}
    </div>
  );
};
