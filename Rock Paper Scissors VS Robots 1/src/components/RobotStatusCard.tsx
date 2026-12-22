import React from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Swords } from 'lucide-react';
import type { AdventureLevelConfig, RobotAiState } from '../game/adventure';
import type { HoopCount, PlayerState } from '../game/types';
import { DEFAULT_HOOP_COUNT } from '../game/trackConfig';

interface RobotStatusCardProps {
  level: AdventureLevelConfig;
  robotPlayer: PlayerState;
  robotAi: RobotAiState;
  hoopCount?: HoopCount;
}

export const RobotStatusCard: React.FC<RobotStatusCardProps> = ({
  level,
  robotPlayer,
  robotAi,
  hoopCount = DEFAULT_HOOP_COUNT,
}) => {
  const isPenalty = robotPlayer.status === 'penalty';
  const isCorrect =
    robotPlayer.status === 'correct_feedback' || robotPlayer.status === 'jumping';
  const isCollision = robotPlayer.status === 'collision_locked';

  const penaltySec = isPenalty
    ? Math.max(1, Math.ceil(robotPlayer.phaseRemainingMs / 1000))
    : 0;

  const progressPct = isPenalty
    ? Math.max(
        0,
        Math.min(
          100,
          robotPlayer.phaseTotalMs > 0
            ? (robotPlayer.phaseRemainingMs / robotPlayer.phaseTotalMs) * 100
            : 0
        )
      )
    : isCorrect
    ? 100
    : Math.max(
        0,
        Math.min(
          100,
          robotAi.thinkTotalMs > 0
            ? (robotAi.thinkElapsedMs / robotAi.thinkTotalMs) * 100
            : 0
        )
      );

  const ledColor = isPenalty
    ? '#EF4444'
    : isCorrect
    ? '#34D399'
    : isCollision
    ? '#FACC15'
    : level.visorHex;

  const statusLabel = isPenalty
    ? `Penalty ${penaltySec}s`
    : isCorrect
    ? 'Jumping!'
    : isCollision
    ? 'Face-Off!'
    : 'Thinking...';

  const bubbleText = isPenalty
    ? robotAi.mood === 'penalty'
      ? robotAi.message
      : `Error! ${penaltySec}s lock!`
    : isCorrect
    ? robotAi.mood === 'correct'
      ? robotAi.message
      : 'Correct! Beep!'
    : isCollision
    ? 'RPS Clash! Ready!'
    : robotAi.message;

  const rightStart = hoopCount + 1;
  const hoopNumber =
    robotPlayer.pos === rightStart ? 0 : Math.max(0, rightStart - robotPlayer.pos);

  return (
    <aside
      aria-label={`${level.botName} opponent status`}
      data-testid="robot-status-card"
      data-robot-status={robotPlayer.status}
      className="robot-card h-full w-full flex flex-col justify-between bg-slate-900/94 text-white rounded-2xl border-2 border-orange-400/90 border-b-4 border-b-orange-700 shadow-xl overflow-hidden select-none p-2 sm:p-3 gap-1.5 sm:gap-2"
    >
      {/* Top Row: Robot SVG Avatar + Name + Level */}
      <div className="robot-card-head flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="robot-avatar-box shrink-0 w-10 h-10 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-orange-400/80 flex items-center justify-center shadow-inner">
          <svg
            viewBox="0 0 64 64"
            className="w-8 h-8 sm:w-12 sm:h-12"
            aria-hidden="true"
          >
            {/* Antenna */}
            <line x1="32" y1="6" x2="32" y2="16" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="6" r="4.5" fill={ledColor} />
            {/* Ear pods */}
            <rect x="6" y="25" width="7" height="14" rx="3" fill="#EA580C" />
            <rect x="51" y="25" width="7" height="14" rx="3" fill="#EA580C" />
            {/* Metallic Orange Helmet Head */}
            <rect x="12" y="16" width="40" height="36" rx="11" fill="#F97316" stroke="#FED7AA" strokeWidth="2.5" />
            {/* Dark Cyber Visor */}
            <rect x="17" y="24" width="30" height="13" rx="6" fill="#0F172A" />
            {/* Glowing LED Eyes */}
            <circle cx="25" cy="30.5" r="3.6" fill={ledColor} />
            <circle cx="39" cy="30.5" r="3.6" fill={ledColor} />
            {/* Voice Grille */}
            <rect x="22" y="42" width="20" height="4.5" rx="2.2" fill="#334155" />
            <rect x="25" y="43.3" width="14" height="2" rx="1" fill={ledColor} opacity="0.85" />
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded-md bg-orange-500 text-white font-display font-bold text-[10px] sm:text-xs leading-none shrink-0">
              LVL {level.id}
            </span>
            <span
              data-testid="robot-hoop-counter"
              className="text-[10px] sm:text-xs font-extrabold text-orange-200 tabular-nums truncate"
            >
              HOOP {hoopNumber}/{hoopCount}
            </span>
          </div>
          <h2 className="font-display font-bold text-sm sm:text-lg text-white leading-tight truncate mt-0.5">
            {level.botName}
          </h2>
          <p className="robot-card-sub hidden sm:block text-[11px] font-semibold text-slate-300 truncate">
            {level.modeBadge}
          </p>
        </div>
      </div>

      {/* Middle: Witty Speech Bubble */}
      <div
        data-testid="robot-status-message"
        className={`robot-card-msg flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs sm:text-sm font-bold leading-snug ${
          isPenalty
            ? 'bg-red-950/90 border-red-400 text-red-100'
            : isCorrect
            ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
            : isCollision
            ? 'bg-amber-950/90 border-amber-400 text-amber-100'
            : 'bg-slate-800/95 border-slate-600 text-sky-100'
        }`}
      >
        {isPenalty ? (
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
        ) : isCorrect ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
        ) : isCollision ? (
          <Swords className="w-4 h-4 shrink-0 text-amber-300" />
        ) : (
          <Cpu className="w-4 h-4 shrink-0 text-sky-300" />
        )}
        <span className="truncate">{bubbleText}</span>
      </div>

      {/* Bottom: Live Thinking / Penalty Progress Bar */}
      <div className="robot-card-bar flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold uppercase tracking-wider">
          <span className={isPenalty ? 'text-red-300' : isCorrect ? 'text-emerald-300' : 'text-orange-200'}>
            {statusLabel}
          </span>
          <span className="tabular-nums text-slate-300">
            {isPenalty ? `${penaltySec}s` : `${Math.round(progressPct)}%`}
          </span>
        </div>
        <div className="w-full h-2.5 sm:h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-75 ${
              isPenalty
                ? 'bg-gradient-to-r from-red-500 to-rose-400'
                : isCorrect
                ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                : 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </aside>
  );
};
