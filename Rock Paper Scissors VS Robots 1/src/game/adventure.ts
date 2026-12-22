import type { GameMode, RpsMove, SentenceTopic } from './types';
import { evaluateRpsOutcome, type RandomFn } from './questions';

export interface AdventureLevelConfig {
  id: number;
  botName: string;
  displayTitle: string;
  mode: GameMode;
  topic: SentenceTopic;
  modeBadge: string;
  difficultyLabel: string;
  minThinkMs: number;
  maxThinkMs: number;
  /** Probability [0..1] that the robot picks a wrong answer (and gets 5s penalty) */
  errorRate: number;
  /** Good-tempo ceiling (ms) for earning 3 stars (with <= 1 wrong answer) */
  threeStarMaxMs: number;
  accentHex: string;
  visorHex: string;
  isBoss?: boolean;
  tagline: string;
}

export const ADVENTURE_LEVELS: readonly AdventureLevelConfig[] = [
  {
    id: 1,
    botName: 'Rusty Bot',
    displayTitle: 'Level 1 — Rusty Bot',
    mode: 'vocabulary',
    topic: 'all',
    modeBadge: 'Vocabulary',
    difficultyLabel: 'Very Easy',
    minThinkMs: 8500,
    maxThinkMs: 10000,
    errorRate: 0.35,
    threeStarMaxMs: 110000,
    accentHex: '#F97316',
    visorHex: '#38BDF8',
    tagline: 'A sleepy practice bot warming up its circuits!',
  },
  {
    id: 2,
    botName: 'Sparky Bot',
    displayTitle: 'Level 2 — Sparky Bot',
    mode: 'vocabulary',
    topic: 'all',
    modeBadge: 'Vocabulary',
    difficultyLabel: 'Easy',
    minThinkMs: 7000,
    maxThinkMs: 8500,
    errorRate: 0.28,
    threeStarMaxMs: 100000,
    accentHex: '#FB923C',
    visorHex: '#FACC15',
    tagline: 'Quick sparks, but still makes silly mistakes!',
  },
  {
    id: 3,
    botName: 'Stitch Bot',
    displayTitle: 'Level 3 — Stitch Bot',
    mode: 'fill_blanks',
    topic: 'clothes_have',
    modeBadge: 'Fill Blanks · Have/Has got',
    difficultyLabel: 'Easy-Medium',
    minThinkMs: 7000,
    maxThinkMs: 8500,
    errorRate: 0.25,
    threeStarMaxMs: 105000,
    accentHex: '#10B981',
    visorHex: '#34D399',
    tagline: 'Loves stitching have got & has got sentences!',
  },
  {
    id: 4,
    botName: 'Fashion Bot',
    displayTitle: 'Level 4 — Fashion Bot',
    mode: 'fill_blanks',
    topic: 'clothes_wearing',
    modeBadge: 'Fill Blanks · Wearing',
    difficultyLabel: 'Medium',
    minThinkMs: 6000,
    maxThinkMs: 7500,
    errorRate: 0.22,
    threeStarMaxMs: 100000,
    accentHex: '#EC4899',
    visorHex: '#F472B6',
    tagline: 'Always scanning who is wearing what!',
  },
  {
    id: 5,
    botName: 'Mirror Bot',
    displayTitle: 'Level 5 — Mirror Bot',
    mode: 'fill_blanks',
    topic: 'appearance',
    modeBadge: 'Fill Blanks · Hair & Eyes',
    difficultyLabel: 'Medium',
    minThinkMs: 5500,
    maxThinkMs: 7000,
    errorRate: 0.2,
    threeStarMaxMs: 95000,
    accentHex: '#0EA5E9',
    visorHex: '#7DD3FC',
    tagline: 'Spots curly hair and blue eyes in a flash!',
  },
  {
    id: 6,
    botName: 'Shuffle Bot',
    displayTitle: 'Level 6 — Shuffle Bot',
    mode: 'word_order',
    topic: 'clothes_have',
    modeBadge: 'Word Order · Have/Has got',
    difficultyLabel: 'Medium',
    minThinkMs: 8000,
    maxThinkMs: 10000,
    errorRate: 0.22,
    threeStarMaxMs: 135000,
    accentHex: '#8B5CF6',
    visorHex: '#C4B5FD',
    tagline: 'Builds sentences brick by brick!',
  },
  {
    id: 7,
    botName: 'Turbo Tailor',
    displayTitle: 'Level 7 — Turbo Tailor',
    mode: 'vocabulary',
    topic: 'all',
    modeBadge: 'Vocab Speed Round',
    difficultyLabel: 'Fast',
    minThinkMs: 4500,
    maxThinkMs: 6000,
    errorRate: 0.15,
    threeStarMaxMs: 85000,
    accentHex: '#EAB308',
    visorHex: '#FDE047',
    tagline: 'High-speed clothing vocabulary sprint!',
  },
  {
    id: 8,
    botName: 'Cyber Stylist',
    displayTitle: 'Level 8 — Cyber Stylist',
    mode: 'word_order',
    topic: 'clothes_wearing',
    modeBadge: 'Word Order · Wearing',
    difficultyLabel: 'Challenging',
    minThinkMs: 7000,
    maxThinkMs: 9000,
    errorRate: 0.16,
    threeStarMaxMs: 130000,
    accentHex: '#06B6D4',
    visorHex: '#22D3EE',
    tagline: 'Sharp word-order skills with wearing sentences!',
  },
  {
    id: 9,
    botName: 'Cortex Bot',
    displayTitle: 'Level 9 — Cortex Bot',
    mode: 'fill_blanks',
    topic: 'all',
    modeBadge: 'Fill Blanks · All Mixed',
    difficultyLabel: 'Hard',
    minThinkMs: 4500,
    maxThinkMs: 6000,
    errorRate: 0.12,
    threeStarMaxMs: 90000,
    accentHex: '#6366F1',
    visorHex: '#A5B4FC',
    tagline: 'All topics combined at pro speed!',
  },
  {
    id: 10,
    botName: 'OMEGA-BOT 👑',
    displayTitle: 'FINAL BOSS: OMEGA-BOT 👑',
    mode: 'word_order',
    topic: 'all',
    modeBadge: 'Word Order · All Mixed',
    difficultyLabel: 'FINAL BOSS',
    minThinkMs: 6000,
    maxThinkMs: 7500,
    errorRate: 0.1,
    threeStarMaxMs: 125000,
    accentHex: '#DC2626',
    visorHex: '#FACC15',
    isBoss: true,
    tagline: 'The ultimate champion! Stay focused to claim the crown!',
  },
];

export function getAdventureLevel(levelId: number): AdventureLevelConfig {
  return ADVENTURE_LEVELS.find((l) => l.id === levelId) ?? ADVENTURE_LEVELS[0];
}

export interface AdventureProgress {
  highestUnlockedLevel: number;
  starsByLevel: Record<number, 1 | 2 | 3>;
}

const ADVENTURE_STORAGE_KEY = 'hula_hoop_adventure_progress_v1';

export function createDefaultAdventureProgress(): AdventureProgress {
  return {
    highestUnlockedLevel: 1,
    starsByLevel: {},
  };
}

export function sanitizeAdventureProgress(raw: unknown): AdventureProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultAdventureProgress();
  }
  const parsed = raw as Partial<AdventureProgress>;
  const rawHighest = Number(parsed.highestUnlockedLevel);
  const highest = Number.isFinite(rawHighest)
    ? Math.max(1, Math.min(ADVENTURE_LEVELS.length, Math.floor(rawHighest)))
    : 1;
  const cleanStars: Record<number, 1 | 2 | 3> = {};
  if (
    parsed.starsByLevel &&
    typeof parsed.starsByLevel === 'object' &&
    !Array.isArray(parsed.starsByLevel)
  ) {
    for (const [k, v] of Object.entries(parsed.starsByLevel)) {
      const lid = Number(k);
      const stars = Number(v);
      if (
        Number.isInteger(lid) &&
        lid >= 1 &&
        lid <= ADVENTURE_LEVELS.length &&
        (stars === 1 || stars === 2 || stars === 3)
      ) {
        cleanStars[lid] = stars;
      }
    }
  }
  return {
    highestUnlockedLevel: highest,
    starsByLevel: cleanStars,
  };
}

export function loadAdventureProgress(): AdventureProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultAdventureProgress();
    }
    const raw = window.localStorage.getItem(ADVENTURE_STORAGE_KEY);
    if (!raw) return createDefaultAdventureProgress();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeAdventureProgress(parsed);
  } catch {
    try {
      window.localStorage.removeItem(ADVENTURE_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup restrictions
    }
    return createDefaultAdventureProgress();
  }
}

export function saveAdventureProgress(progress: AdventureProgress): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ADVENTURE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / private-mode restrictions gracefully
  }
}

/**
 * Fair & clear star criteria:
 * - 0 stars: lost the match
 * - 3 stars: beat the robot with <= 1 wrong answer AND good tempo (elapsedMs <= level.threeStarMaxMs)
 * - 2 stars: beat the robot with <= 2 wrong answers (or <= 1 wrong answer if slower than 3-star tempo)
 * - 1 star: beat the robot and completed the level
 */
export function computeAdventureStars(
  humanWon: boolean,
  humanWrongCount: number,
  elapsedMs: number,
  level: AdventureLevelConfig
): 0 | 1 | 2 | 3 {
  if (!humanWon) return 0;
  if (humanWrongCount <= 1 && elapsedMs <= level.threeStarMaxMs) {
    return 3;
  }
  if (humanWrongCount <= 2) {
    return 2;
  }
  return 1;
}

export function recordLevelVictory(
  progress: AdventureProgress,
  levelId: number,
  earnedStars: 1 | 2 | 3
): { nextProgress: AdventureProgress; newlyUnlockedLevel: number | null } {
  const prevStars = progress.starsByLevel[levelId] ?? 0;
  const bestStars = Math.max(prevStars, earnedStars) as 1 | 2 | 3;
  const shouldUnlockNext =
    levelId >= progress.highestUnlockedLevel && levelId < ADVENTURE_LEVELS.length;
  const newlyUnlockedLevel = shouldUnlockNext ? levelId + 1 : null;

  return {
    nextProgress: {
      highestUnlockedLevel: shouldUnlockNext
        ? levelId + 1
        : progress.highestUnlockedLevel,
      starsByLevel: {
        ...progress.starsByLevel,
        [levelId]: bestStars,
      },
    },
    newlyUnlockedLevel,
  };
}

export function getTotalAdventureStars(progress: AdventureProgress): number {
  return Object.values(progress.starsByLevel).reduce((sum, s) => sum + s, 0);
}

// ---------------------------------------------------------------------------
// Robot AI Runtime State (Pure & Unit-Testable)
// ---------------------------------------------------------------------------

export interface RobotAiState {
  thinkTotalMs: number;
  thinkElapsedMs: number;
  message: string;
  mood: 'thinking' | 'correct' | 'penalty' | 'rps';
}

const THINKING_MESSAGES = [
  'Scanning...',
  'Analyzing...',
  'Calculating...',
  'Beep boop...',
  'Reading clue...',
];

const CORRECT_MESSAGES = [
  'Correct! Beep!',
  'Target locked! +1',
  'Circuit boost!',
  'Bzzzt! Nice!',
];

const PENALTY_MESSAGES = [
  'Error! 5s penalty!',
  'Short circuit! 5s!',
  'Oops! Rebooting...',
  'Glitch! 5s lock!',
];

export function rollThinkDurationMs(
  level: AdventureLevelConfig,
  rng: RandomFn = Math.random
): number {
  const span = Math.max(200, level.maxThinkMs - level.minThinkMs);
  return Math.round(level.minThinkMs + rng() * span);
}

export function createRobotAiState(
  level: AdventureLevelConfig,
  rng: RandomFn = Math.random
): RobotAiState {
  return {
    thinkTotalMs: rollThinkDurationMs(level, rng),
    thinkElapsedMs: 0,
    message: THINKING_MESSAGES[Math.floor(rng() * THINKING_MESSAGES.length)] ?? 'Scanning...',
    mood: 'thinking',
  };
}

export function pickRobotMessage(
  kind: 'thinking' | 'correct' | 'penalty',
  rng: RandomFn = Math.random
): string {
  const list =
    kind === 'correct'
      ? CORRECT_MESSAGES
      : kind === 'penalty'
      ? PENALTY_MESSAGES
      : THINKING_MESSAGES;
  return list[Math.floor(rng() * list.length)] ?? list[0];
}

export function rollRobotAnswerIsCorrect(
  level: AdventureLevelConfig,
  rng: RandomFn = Math.random
): boolean {
  return rng() >= level.errorRate;
}

// ---------------------------------------------------------------------------
// Interactive Digital Rock-Paper-Scissors vs Robot
// ---------------------------------------------------------------------------

const RPS_MOVES: readonly RpsMove[] = ['rock', 'paper', 'scissors'];

export function pickRobotRpsMove(rng: RandomFn = Math.random): RpsMove {
  return RPS_MOVES[Math.floor(rng() * RPS_MOVES.length)] ?? 'rock';
}

export interface DigitalRpsRoundResult {
  humanMove: RpsMove;
  robotMove: RpsMove;
  outcome: 'left' | 'right' | 'tie';
}

export function resolvePreselectedRobotRps(
  humanMove: RpsMove,
  preselectedRobotMove: RpsMove
): DigitalRpsRoundResult {
  const outcome = evaluateRpsOutcome(humanMove, preselectedRobotMove);
  return { humanMove, robotMove: preselectedRobotMove, outcome };
}

export function resolveDigitalRpsRound(
  humanMove: RpsMove,
  rng: RandomFn = Math.random
): DigitalRpsRoundResult {
  const robotMove = pickRobotRpsMove(rng);
  return resolvePreselectedRobotRps(humanMove, robotMove);
}
