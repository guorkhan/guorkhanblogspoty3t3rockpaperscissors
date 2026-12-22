import React, { useEffect, useRef, useState } from 'react';
import {
  pickRobotRpsMove,
  resolvePreselectedRobotRps,
  type AdventureLevelConfig,
  type DigitalRpsRoundResult,
} from '../game/adventure';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import { createSecretRpsButtonOrders } from '../game/rpsSecret';
import { soundEngine } from '../game/soundEngine';
import type { RpsMove, TeamSide } from '../game/types';
import { RpsHandsAnimation, RpsLineIcon, type HandStage } from './RpsHandsAnimation';
import { RPS_OPEN_GUARD_MS } from './RpsModal';

interface RobotRpsModalProps {
  level: AdventureLevelConfig;
  onSelectWinner: (winner: TeamSide) => void;
}

const MOVE_LABEL: Record<RpsMove, string> = {
  rock: 'ROCK',
  paper: 'PAPER',
  scissors: 'SCISSORS',
};

const TRIANGLE_CORNER_POSITIONS: readonly { top: string; left: string; corner: string }[] = [
  { top: '42%', left: '50%', corner: 'top' },
  { top: '78%', left: '31.5%', corner: 'bottom-left' },
  { top: '78%', left: '68.5%', corner: 'bottom-right' },
];

function stripEmojis(text: string): string {
  return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
}

export const RobotRpsModal: React.FC<RobotRpsModalProps> = ({
  level,
  onSelectWinner,
}) => {
  const cleanBotName = stripEmojis(level.botName) || 'ROBOT';

  // Robot immediately commits to a hidden move the instant the modal opens
  const [robotMove, setRobotMove] = useState<RpsMove>(() => pickRobotRpsMove());
  const robotMoveRef = useRef<RpsMove>(robotMove);
  robotMoveRef.current = robotMove;

  // Randomized triangle corner layout for the player
  const [triangleOrder, setTriangleOrder] = useState<readonly [RpsMove, RpsMove, RpsMove]>(
    () => createSecretRpsButtonOrders().leftOrder
  );

  const [playerPick, setPlayerPick] = useState<RpsMove | null>(null);
  const [handStage, setHandStage] = useState<HandStage>('idle');
  const [beatText, setBeatText] = useState<string>('READY!');
  const [roundResult, setRoundResult] = useState<DigitalRpsRoundResult | null>(null);
  const [isDrawRetry, setIsDrawRetry] = useState(false);

  const clashRunningRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  // Ignore accidental late answer taps for the first 700ms after the RPS modal opens
  const openedAtRef = useRef<number>(performance.now());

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

  const handlePickMove = (move: RpsMove) => {
    if (performance.now() - openedAtRef.current < RPS_OPEN_GUARD_MS) return;
    if (clashRunningRef.current || handStage !== 'idle') return;

    clashRunningRef.current = true;
    soundEngine.unlock();
    soundEngine.playTap();
    setIsDrawRetry(false);
    setPlayerPick(move);

    // Compare player's pick against the move the robot ALREADY locked in before the player tapped
    const lockedRobotMove = robotMoveRef.current;
    const outcome = resolvePreselectedRobotRps(move, lockedRobotMove);
    setRoundResult(outcome);

    // Both fists start shaking 3 times, then stop cleanly on the revealed poses
    setHandStage('shake1_up');
    setBeatText('1 · ROCK...');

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
          // Robot immediately pre-picks a fresh move & reshuffles triangle corners for the rematch
          const nextBotMove = pickRobotRpsMove();
          robotMoveRef.current = nextBotMove;
          setRobotMove(nextBotMove);
          setTriangleOrder(createSecretRpsButtonOrders().leftOrder);
          setPlayerPick(null);
          setRoundResult(null);
          setHandStage('idle');
          setBeatText('READY!');
          clashRunningRef.current = false;
        });
      } else if (outcome.outcome === 'left') {
        setBeatText('YOU WIN!');
        soundEngine.playCorrect();
        schedule(1250, () => {
          onSelectWinner('left');
        });
      } else {
        setBeatText(`${cleanBotName.toUpperCase()} WINS!`);
        soundEngine.playWrong();
        schedule(1250, () => {
          onSelectWinner('right');
        });
      }
    });
  };

  const controlledMoves = roundResult
    ? { left: roundResult.humanMove, right: roundResult.robotMove }
    : { left: 'rock' as RpsMove, right: 'rock' as RpsMove };

  const isLocked = playerPick !== null;
  const isPicking = handStage === 'idle';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="robot-rps-title"
      data-testid="robot-rps-modal"
      data-robot-preselected="true"
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 animate-fade-in"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      <div className="modal-robot-rps animate-pop-in w-full max-w-2xl max-h-full bg-white rounded-2xl sm:rounded-3xl border-[3px] sm:border-4 border-amber-400 shadow-2xl overflow-hidden text-center flex flex-col">
        {/* Header (No Emojis / Icons) */}
        <div className="modal-rrps-head shrink-0 px-3 py-2 sm:px-5 sm:py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-orange-500 text-white flex items-center justify-center">
          <h2
            id="robot-rps-title"
            className="font-display font-bold tracking-wide text-base sm:text-2xl truncate"
          >
            ROCK PAPER SCISSORS · VS {cleanBotName.toUpperCase()}
          </h2>
        </div>

        <div className="modal-rrps-body p-2.5 sm:p-5 bg-[#FFFDF7] flex flex-col gap-2 sm:gap-3.5 overflow-hidden">
          {/* Status Prompt */}
          <p
            data-testid="robot-rps-status"
            className="modal-rrps-prompt font-display font-bold text-xs sm:text-base text-slate-700 leading-tight"
          >
            {isDrawRetry
              ? `DRAW! ${cleanBotName} picked again — choose from the triangle!`
              : handStage !== 'idle' && handStage !== 'reveal'
              ? '1... 2... 3... Clash!'
              : handStage === 'reveal' && roundResult
              ? roundResult.outcome === 'left'
                ? `YOU WIN! ${cleanBotName} goes back to START!`
                : roundResult.outcome === 'right'
                ? `${cleanBotName} WINS! Your next teammate steps up!`
                : 'DRAW! Pick again!'
              : `${cleanBotName} already chose! Tap your move in the triangle!`}
          </p>

          {/* Main 2-Part Arena: Left Black Triangle Selector | Right Animated Two-Hand Clash Stage */}
          <div className="grid grid-cols-1 min-[560px]:grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-5 min-h-0">
            {/* Player Black Triangle Picker */}
            <div
              data-testid="robot-rps-triangle"
              data-order={triangleOrder.join(',')}
              data-locked={isLocked ? 'true' : 'false'}
              className="rps-secret-dock shrink-0 flex flex-col items-center gap-1 select-none mx-auto"
            >
              <span className="font-display font-bold text-[10px] sm:text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-600 text-white border border-blue-300">
                YOUR CHOICE
              </span>

              <div className="rps-triangle-box relative w-[132px] h-[112px] sm:w-[154px] sm:h-[130px]">
                <svg
                  viewBox="0 0 150 126"
                  className="absolute inset-0 w-full h-full drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] pointer-events-none"
                  aria-hidden="true"
                >
                  <polygon
                    points="75,5 6,121 144,121"
                    fill="#070b14"
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                </svg>

                {!isLocked && isPicking ? (
                  triangleOrder.map((move, idx) => {
                    const pos = TRIANGLE_CORNER_POSITIONS[idx];
                    return (
                      <button
                        key={`${move}-${idx}`}
                        type="button"
                        data-testid={`rps-move-${move}`}
                        data-corner={pos.corner}
                        data-slot-index={idx}
                        aria-label={`Choose ${MOVE_LABEL[move]}`}
                        onPointerDown={(e) => {
                          if (!isPrimaryPointerEvent(e)) return;
                          e.preventDefault();
                          e.stopPropagation();
                          handlePickMove(move);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePickMove(move);
                          }
                        }}
                        style={{ top: pos.top, left: pos.left }}
                        className="rps-triangle-btn absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full text-white hover:bg-white/15 active:scale-90 flex items-center justify-center transition-transform cursor-pointer"
                      >
                        <RpsLineIcon
                          move={move}
                          className="rps-triangle-icon w-6 h-6 sm:w-7 sm:h-7"
                        />
                      </button>
                    );
                  })
                ) : (
                  <div
                    data-testid="robot-rps-player-locked"
                    style={{ top: '65%', left: '50%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 bg-emerald-500/25 border-emerald-400 text-emerald-300 flex items-center justify-center"
                  >
                    <span className="font-display font-extrabold text-[11px] uppercase leading-none">
                      OK
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Center/Right Illustrated Two-Hand Clash Stage (Still fists -> 3 shakes -> stop & reveal!) */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center justify-between px-2">
                <span className="font-display font-bold text-[11px] sm:text-xs uppercase tracking-wider text-blue-700">
                  YOU (BLUE)
                </span>
                <span className="font-display font-bold text-[11px] sm:text-xs uppercase tracking-wider text-orange-600 truncate">
                  {cleanBotName} · READY
                </span>
              </div>

              <RpsHandsAnimation
                variant="modal"
                controlledStage={handStage}
                controlledMoves={controlledMoves}
                controlledRibbon={beatText}
                controlledOutcome={roundResult?.outcome ?? null}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
