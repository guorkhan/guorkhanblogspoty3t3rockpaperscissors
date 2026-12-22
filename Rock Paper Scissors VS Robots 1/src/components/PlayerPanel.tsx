import React, { useRef } from 'react';
import { Check, Lock, Timer, X } from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import { formatWordForSlot } from '../game/questions';
import type { PlayerState, TeamSide } from '../game/types';
import { ClothingIllustration } from './ClothingIllustration';

interface PlayerPanelProps {
  player: PlayerState;
  blueTheme?: boolean;
  imageStatusMap: Record<string, 'loading' | 'loaded' | 'error'>;
  onImageError: (url: string) => void;
  onSelectChoice: (side: TeamSide, option: string) => void;
  onSelectWordTile: (side: TeamSide, tokenId: string) => void;
  onReturnWordTile: (side: TeamSide, tokenId: string) => void;
  onWordTapSound: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const SPARKLE_OFFSETS = [
  { tx: '-56px', ty: '-44px', color: '#10B981' },
  { tx: '58px', ty: '-40px', color: '#FACC15' },
  { tx: '-46px', ty: '34px', color: '#38BDF8' },
  { tx: '48px', ty: '36px', color: '#F472B6' },
  { tx: '0px', ty: '-58px', color: '#34D399' },
  { tx: '-68px', ty: '0px', color: '#FBBF24' },
  { tx: '68px', ty: '0px', color: '#A855F7' },
  { tx: '24px', ty: '-52px', color: '#FB923C' },
];

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  player,
  blueTheme = false,
  imageStatusMap,
  onImageError,
  onSelectChoice,
  onSelectWordTile,
  onReturnWordTile,
  onWordTapSound,
}) => {
  const isLeft = player.side === 'left';
  // Per-tile debounce map (~140ms) for Mode 3 word tiles so rapid taps on DIFFERENT tiles are never blocked
  const lastTileTapMapRef = useRef<Map<string, number>>(new Map());

  const isLocked = player.status !== 'active';
  const isPenalty = player.status === 'penalty';
  const isCollisionLocked = player.status === 'collision_locked';
  const isCorrectFeedback = player.status === 'correct_feedback';
  const isJumping = player.status === 'jumping';

  const penaltySeconds = isPenalty ? Math.max(1, Math.ceil(player.phaseRemainingMs / 1000)) : 0;
  const penaltyFraction =
    isPenalty && player.phaseTotalMs > 0
      ? Math.max(0, Math.min(1, player.phaseRemainingMs / player.phaseTotalMs))
      : 0;

  const teamStyles =
    isLeft && blueTheme
      ? {
          bg: 'bg-transparent',
          panelFrame: 'border-t-0',
          optionBase:
            'bg-white border-blue-300 border-b-[5px] border-b-blue-500 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_10px_rgba(15,23,42,0.22)] hover:bg-blue-50 active:translate-y-[3px] active:border-b-2',
          letterBadge: 'bg-blue-100 text-blue-700 border-blue-200',
          slotTray: 'border-blue-400 bg-white/95 shadow-md',
          tilePlaced:
            'bg-blue-600 text-white border-blue-700 border-b-[4px] border-b-blue-800 shadow-sm',
          wordTileBase:
            'bg-white border-blue-300 border-b-[5px] border-b-blue-500 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_8px_rgba(15,23,42,0.22)] hover:bg-blue-50 active:translate-y-[3px] active:border-b-2',
          frameBorder: 'border-blue-400',
        }
      : isLeft
      ? {
          bg: 'bg-transparent',
          panelFrame: 'border-t-0',
          optionBase:
            'bg-white border-slate-300 border-b-[5px] border-b-slate-400 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_10px_rgba(15,23,42,0.22)] hover:bg-slate-50 active:translate-y-[3px] active:border-b-2',
          letterBadge: 'bg-slate-100 text-slate-800 border-slate-300',
          slotTray: 'border-slate-300 bg-white/95 shadow-md',
          tilePlaced:
            'bg-slate-800 text-white border-slate-900 border-b-[4px] border-b-slate-950 shadow-sm',
          wordTileBase:
            'bg-white border-slate-300 border-b-[5px] border-b-slate-400 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_8px_rgba(15,23,42,0.22)] hover:bg-slate-50 active:translate-y-[3px] active:border-b-2',
          frameBorder: 'border-slate-300',
        }
      : {
          bg: 'bg-transparent',
          panelFrame: 'border-t-0',
          optionBase:
            'bg-white border-red-300 border-b-[5px] border-b-red-500 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_10px_rgba(15,23,42,0.22)] hover:bg-red-50 active:translate-y-[3px] active:border-b-2',
          letterBadge: 'bg-red-100 text-red-700 border-red-200',
          slotTray: 'border-red-400 bg-white/95 shadow-md',
          tilePlaced:
            'bg-red-600 text-white border-red-700 border-b-[4px] border-b-red-800 shadow-sm',
          wordTileBase:
            'bg-white border-red-300 border-b-[5px] border-b-red-500 text-slate-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_8px_rgba(15,23,42,0.22)] hover:bg-red-50 active:translate-y-[3px] active:border-b-2',
          frameBorder: 'border-red-400',
        };

  const isTileDebounced = (tokenId: string): boolean => {
    const now = performance.now();
    const map = lastTileTapMapRef.current;
    const prev = map.get(tokenId);
    if (prev !== undefined && now - prev < 140) {
      return true;
    }
    map.set(tokenId, now);
    if (map.size > 40) {
      for (const [k, t] of map) {
        if (now - t > 1000) map.delete(k);
      }
    }
    return false;
  };

  const triggerChoice = (option: string) => {
    if (isLocked) return;
    onSelectChoice(player.side, option);
  };

  const triggerWordSelect = (tokenId: string) => {
    if (isLocked) return;
    if (isTileDebounced(tokenId)) return;
    onWordTapSound();
    onSelectWordTile(player.side, tokenId);
  };

  const triggerWordReturn = (tokenId: string) => {
    if (isLocked) return;
    if (isTileDebounced(tokenId)) return;
    onWordTapSound();
    onReturnWordTile(player.side, tokenId);
  };

  const q = player.question;

  // Symmetric ergonomic alignment:
  // Left Team -> Left outer 63% = controls (left-aligned), Right inner 37% = illustration (at center divider)
  // Right Team -> Left inner 37% = illustration (at center divider), Right outer 63% = controls (right-aligned)
  const alignText = isLeft ? 'text-left' : 'text-right';
  const alignJustify = isLeft ? 'justify-start' : 'justify-end';

  const renderIllustrationCard = () => (
    <div
      data-testid={`illustration-card-${player.side}`}
      className={`pp-illus flex items-center justify-center bg-white rounded-2xl border-2 border-b-4 ${teamStyles.frameBorder} shadow-sm overflow-hidden relative`}
    >
      {q.kind === 'vocabulary' ? (
        imageStatusMap[q.imageUrl] === 'error' ? (
          <div className="w-full h-full flex items-center justify-center">
            <ClothingIllustration itemKey={q.itemKey} color={q.fallbackColor} />
          </div>
        ) : (
          <img
            src={q.imageUrl}
            alt="Clothing vocabulary item"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => onImageError(q.imageUrl)}
            className="max-h-full max-w-full object-contain p-2 pointer-events-none"
          />
        )
      ) : q.imageUrl && imageStatusMap[q.imageUrl] !== 'error' ? (
        <img
          src={q.imageUrl}
          alt={q.subject}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => onImageError(q.imageUrl!)}
          className="max-h-full max-w-full object-contain p-1.5 pointer-events-none"
        />
      ) : (
        <ClothingIllustration illustration={q.illustration} />
      )}

      {isCorrectFeedback && (
        <div
          key={player.sparkleNonce}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {SPARKLE_OFFSETS.map((sp, idx) => (
            <span
              key={idx}
              className="animate-sparkle absolute w-4 h-4 rounded-sm rotate-45 shadow-xs"
              style={
                {
                  backgroundColor: sp.color,
                  '--tx': sp.tx,
                  '--ty': sp.ty,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-testid={`player-panel-${player.side}`}
      data-status={player.status}
      className={`relative flex flex-col h-full w-full overflow-hidden ${isLeft ? 'pp-left' : 'pp-right'} ${teamStyles.bg} ${teamStyles.panelFrame} select-none`}
      style={{ padding: 'var(--panel-pad)' }}
    >
      {/* Ergonomic Side-by-Side 2-Column Body (Illustrations meet at center, controls sit on outer edges) */}
      <div
        key={`${q.id}-${player.shakeNonce}`}
        className={`pp-body relative flex-1 min-h-0 ${
          player.shakeNonce > 0 && isPenalty ? 'animate-panel-shake' : ''
        }`}
      >
        {/* OUTER 63% INTERACTIVE QUESTION & CHOICES COLUMN */}
        <div className="pp-controls">
          {/* MODE 1: VOCABULARY */}
          {q.kind === 'vocabulary' && (
            <div className="pp-options">
              {q.options.map((opt, idx) => {
                const isSelected = player.selectedOption === opt;
                const isGreen = isSelected && (isCorrectFeedback || isJumping);
                const isRed = isSelected && isPenalty;

                let btnClass = teamStyles.optionBase;
                if (isGreen) {
                  btnClass =
                    'bg-emerald-500 border-emerald-600 border-b-[6px] border-b-emerald-700 text-white shadow-[0_0_20px_rgba(16,185,129,0.55)] scale-[1.02]';
                } else if (isRed) {
                  btnClass =
                    'bg-red-500 border-red-600 border-b-[6px] border-b-red-700 text-white shadow-md';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isLocked}
                    data-correct={opt === q.correctAnswer ? 'true' : 'false'}
                    aria-label={`${isLeft ? 'Left' : 'Right'} team answer: ${opt}`}
                    onPointerDown={(e) => {
                      if (!isPrimaryPointerEvent(e)) return;
                      e.preventDefault();
                      triggerChoice(opt);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerChoice(opt);
                      }
                    }}
                    className={`pp-opt relative flex items-center justify-center gap-2 px-2 sm:px-3 py-1.5 rounded-2xl border-2 font-display font-bold transition-all duration-100 cursor-pointer disabled:cursor-default ${btnClass}`}
                  >
                    {isGreen ? (
                      <Check className="w-5 h-5 shrink-0 stroke-[3.5]" />
                    ) : isRed ? (
                      <X className="w-5 h-5 shrink-0 stroke-[3.5]" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg border text-[10px] sm:text-sm font-extrabold flex items-center justify-center shrink-0 ${teamStyles.letterBadge}`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                    )}
                    <span className="min-w-0 text-center leading-tight break-words">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* MODE 2: FILL IN THE BLANKS */}
          {q.kind === 'fill_blanks' && (
            <>
              <div
                className={`pp-sentence shrink-0 bg-white rounded-2xl border-2 border-b-4 border-slate-200 px-3 py-2 font-extrabold text-slate-900 shadow-xs leading-snug ${alignText}`}
              >
                <span>{q.beforeBlank}</span>
                <span
                  className={`inline-flex items-center justify-center min-w-[4em] px-2.5 py-0.5 mx-1 rounded-xl border-2 border-b-4 font-display font-bold transition-all duration-150 ${
                    isCorrectFeedback || isJumping
                      ? 'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700 shadow-[0_0_16px_rgba(16,185,129,0.5)] scale-105'
                      : isPenalty && player.selectedOption
                      ? 'bg-red-100 text-red-700 border-red-400 border-b-red-500'
                      : 'bg-amber-50 text-amber-800 border-dashed border-amber-400 border-b-amber-500'
                  }`}
                >
                  {isCorrectFeedback || isJumping
                    ? q.correctAnswer
                    : isPenalty && player.selectedOption
                    ? player.selectedOption
                    : '_____'}
                </span>
                <span>{q.afterBlank}</span>
              </div>

              <div className="pp-options">
                {q.options.map((opt, idx) => {
                  const isSelected = player.selectedOption === opt;
                  const isGreen = isSelected && (isCorrectFeedback || isJumping);
                  const isRed = isSelected && isPenalty;

                  let btnClass = teamStyles.optionBase;
                  if (isGreen) {
                    btnClass =
                      'bg-emerald-500 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white shadow-[0_0_20px_rgba(16,185,129,0.55)] scale-[1.02]';
                  } else if (isRed) {
                    btnClass =
                      'bg-red-500 border-red-600 border-b-[5px] border-b-red-700 text-white shadow-md';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isLocked}
                      data-correct={opt === q.correctAnswer ? 'true' : 'false'}
                      aria-label={`${isLeft ? 'Left' : 'Right'} team option: ${opt}`}
                      onPointerDown={(e) => {
                        if (!isPrimaryPointerEvent(e)) return;
                        e.preventDefault();
                        triggerChoice(opt);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerChoice(opt);
                        }
                      }}
                      className={`pp-opt relative flex items-center justify-center gap-2 px-2 sm:px-3 py-1.5 rounded-2xl border-2 font-display font-bold transition-all duration-100 cursor-pointer disabled:cursor-default ${btnClass}`}
                    >
                      {isGreen ? (
                        <Check className="w-5 h-5 shrink-0 stroke-[3.5]" />
                      ) : isRed ? (
                        <X className="w-5 h-5 shrink-0 stroke-[3.5]" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg border text-[10px] sm:text-sm font-extrabold flex items-center justify-center shrink-0 ${teamStyles.letterBadge}`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>
                      )}
                      <span className="min-w-0 text-center leading-tight break-words">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* MODE 3: WORD ORDER (Natural Sentence Line + Anti-Cheat Lowercase Bank + Tap Word to Return) */}
          {q.kind === 'word_order' && (
            <>
              {/* Top: Natural Sentence Writing Line (No pill chrome, no undo icon; tap any placed word to return it) */}
              <div
                data-testid={`answer-row-${player.side}`}
                className={`pp-tray shrink-0 rounded-2xl border-2 border-b-4 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-baseline justify-start gap-x-1.5 sm:gap-x-2 gap-y-1 min-h-[calc(var(--tile-h)+14px)] transition-colors ${
                  player.wordOrderResult === 'correct'
                    ? 'bg-emerald-50 border-emerald-500 border-b-emerald-600 shadow-[0_0_18px_rgba(16,185,129,0.35)]'
                    : player.wordOrderResult === 'wrong'
                    ? 'bg-red-50 border-red-500 border-b-red-600'
                    : teamStyles.slotTray
                }`}
              >
                {q.expectedWords.map((_, slotIdx) => {
                  const tokenId = player.placedTokenIds[slotIdx];
                  const token = tokenId
                    ? q.shuffledTokens.find((t) => t.id === tokenId)
                    : undefined;

                  if (!token) {
                    return (
                      <span
                        key={`empty-${slotIdx}`}
                        aria-hidden="true"
                        className="pp-blank-line inline-block w-7 sm:w-11 h-[1.15em] border-b-[2.5px] border-dashed border-slate-300/95 align-baseline"
                      />
                    );
                  }

                  const formattedText = formatWordForSlot(token.text, slotIdx === 0);
                  const isLastSlot = slotIdx === q.expectedWords.length - 1;
                  const displayLabel = isLastSlot ? `${formattedText}.` : formattedText;

                  const wordColorClass =
                    player.wordOrderResult === 'correct'
                      ? 'text-emerald-700 border-emerald-400'
                      : player.wordOrderResult === 'wrong'
                      ? 'text-red-700 border-red-400'
                      : isLeft && blueTheme
                      ? 'text-slate-900 border-blue-300 hover:bg-blue-50 hover:border-blue-500'
                      : isLeft
                      ? 'text-slate-900 border-slate-300 hover:bg-amber-50 hover:border-amber-500'
                      : 'text-slate-900 border-red-300 hover:bg-red-50 hover:border-red-500';

                  return (
                    <button
                      key={token.id}
                      type="button"
                      disabled={isLocked}
                      data-testid={`placed-word-${player.side}-${slotIdx}`}
                      aria-label={`${isLeft ? 'Left' : 'Right'} team remove word: ${displayLabel}`}
                      onPointerDown={(e) => {
                        if (!isPrimaryPointerEvent(e)) return;
                        e.preventDefault();
                        triggerWordReturn(token.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerWordReturn(token.id);
                        }
                      }}
                      className={`pp-sentence-word inline-flex items-baseline px-1 py-0.5 rounded-md border-b-2 font-display font-bold leading-snug transition-colors active:scale-95 cursor-pointer disabled:cursor-default ${wordColorClass}`}
                    >
                      {displayLabel}
                    </button>
                  );
                })}
                {player.placedTokenIds.length < q.expectedWords.length && (
                  <span
                    aria-hidden="true"
                    className="pp-sentence-word font-display font-bold text-slate-300 select-none leading-snug"
                  >
                    .
                  </span>
                )}
              </div>

              {/* Bottom: Anti-Cheat Shuffled Word Bank (All lowercase except 'I', ZERO periods) */}
              <div
                data-testid={`word-bank-${player.side}`}
                className={`pp-bank-wrap shrink-0 flex flex-wrap items-center ${alignJustify} gap-1.5 sm:gap-2 py-0.5`}
              >
                {q.shuffledTokens.map((tok) => {
                  const isPlaced = player.placedTokenIds.includes(tok.id);
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      disabled={isLocked || isPlaced}
                      aria-label={`${isLeft ? 'Left' : 'Right'} team word tile: ${tok.text}`}
                      onPointerDown={(e) => {
                        if (!isPrimaryPointerEvent(e)) return;
                        e.preventDefault();
                        if (!isPlaced) triggerWordSelect(tok.id);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !isPlaced) {
                          e.preventDefault();
                          triggerWordSelect(tok.id);
                        }
                      }}
                      className={`pp-bank px-2.5 sm:px-3.5 rounded-xl border-2 font-display font-bold transition-all duration-100 ${
                        isPlaced
                          ? 'opacity-30 bg-slate-200 border-slate-300 border-b-2 text-slate-400 cursor-default translate-y-[2px]'
                          : `${teamStyles.wordTileBase} cursor-pointer`
                      }`}
                    >
                      {tok.text}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* INNER 37% LARGE ILLUSTRATION CARD (Meets opponent's illustration right at center line!) */}
        {renderIllustrationCard()}
      </div>

      {/* 5-SECOND PENALTY LOCK OVERLAY (Only covers the penalized player) */}
      {isPenalty && (
        <div
          role="status"
          aria-live="polite"
          data-testid={`penalty-overlay-${player.side}`}
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-red-950/80 text-white p-4 animate-pop-in"
        >
          <div className="pp-penalty-ring relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center mb-2">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="rgba(220, 38, 38, 0.35)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#FDE047"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 42}
                strokeDashoffset={2 * Math.PI * 42 * (1 - penaltyFraction)}
              />
            </svg>
            <span
              className="absolute font-display font-bold tabular-nums text-white"
              style={{ fontSize: 'clamp(1.65rem, 4.2vw, 3.2rem)' }}
            >
              {penaltySeconds}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 font-display font-bold text-sm sm:text-xl tracking-wide text-amber-200">
            <Timer className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>TRY AGAIN SOON!</span>
          </div>
          <p className="pp-penalty-sub text-xs sm:text-sm text-white/85 font-semibold mt-1">
            Wait {penaltySeconds} {penaltySeconds === 1 ? 'second' : 'seconds'} for a new question
          </p>
        </div>
      )}

      {/* COLLISION LOCK OVERLAY (Instant freeze when opponent reaches face-off / win first) */}
      {isCollisionLocked && (
        <div
          role="status"
          data-testid={`collision-lock-${player.side}`}
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/65 text-white p-4 animate-pop-in"
        >
          <div className="bg-amber-400 text-slate-950 rounded-2xl px-5 py-3 flex items-center gap-2.5 shadow-lg border-2 border-b-[5px] border-amber-600">
            <Lock className="w-6 h-6 shrink-0" />
            <span className="font-display font-bold text-lg sm:text-xl tracking-wide">
              FACE-OFF INCOMING!
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
