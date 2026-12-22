import { buildQuestionById, buildShuffledDeck, type RandomFn } from './questions';
import { DEFAULT_HOOP_COUNT } from './trackConfig';
import type {
  GameEvent,
  GameMode,
  GamePhase,
  GameState,
  HoopCount,
  PlayerState,
  SentenceTopic,
  TeamSide,
} from './types';

export const CORRECT_FEEDBACK_MS = 1500;
export const JUMP_DURATION_MS = 1000;
export const PENALTY_MS = 5000;
export const EXIT_ANIM_MS = 1650;
export const SPAWN_ANIM_MS = 700;
/** Celebration time (trophy lift & cheering) shown BEFORE the results popup opens. */
export const VICTORY_CELEBRATION_MS = 5000;

export { DEFAULT_HOOP_COUNT };
export const TOTAL_HOOPS = 11;
export const LEFT_START_POS = 0;
export const RIGHT_START_POS = 12;
export const LEFT_WIN_POS = 11;
export const RIGHT_WIN_POS = 1;
export const TEAM_ROSTER_SIZE = 5;

export function getRightStartPos(hoopCount: HoopCount): number {
  return hoopCount + 1;
}

export function getLeftWinPos(hoopCount: HoopCount): number {
  return hoopCount;
}

function drawNextQuestion(
  mode: GameMode,
  topic: SentenceTopic,
  deck: string[],
  lastQuestionId: string | undefined,
  rng: RandomFn
): { questionId: string; remainingDeck: string[] } {
  const sourceDeck =
    deck.length > 0 ? [...deck] : buildShuffledDeck(mode, topic, lastQuestionId, rng);
  const [questionId, ...remainingDeck] = sourceDeck;
  return { questionId, remainingDeck };
}

function createInitialPlayer(
  side: TeamSide,
  mode: GameMode,
  topic: SentenceTopic,
  rng: RandomFn,
  hoopCount: HoopCount
): PlayerState {
  const initialDeck = buildShuffledDeck(mode, topic, undefined, rng);
  const { questionId, remainingDeck } = drawNextQuestion(
    mode,
    topic,
    initialDeck,
    undefined,
    rng
  );
  return {
    side,
    pos: side === 'left' ? LEFT_START_POS : getRightStartPos(hoopCount),
    targetPos: null,
    status: 'active',
    phaseRemainingMs: 0,
    phaseTotalMs: 0,
    jumpProgress: 0,
    selectedOption: null,
    placedTokenIds: [],
    wordOrderResult: 'idle',
    shakeNonce: 0,
    sparkleNonce: 0,
    activeAvatarIdx: 0,
    exitingAvatarIdx: null,
    exitingFromPos: null,
    exitRemainingMs: 0,
    spawnRemainingMs: 0,
    question: buildQuestionById(mode, questionId, rng),
    deck: remainingDeck,
    correctCount: 0,
    wrongCount: 0,
    rpsWins: 0,
  };
}

export function createInitialGameState(
  mode: GameMode,
  phase: GamePhase = 'title',
  rng: RandomFn = Math.random,
  topic: SentenceTopic = 'all',
  hoopCount: HoopCount = DEFAULT_HOOP_COUNT
): GameState {
  return {
    mode,
    topic,
    hoopCount,
    phase,
    collisionLock: false,
    winner: null,
    left: createInitialPlayer('left', mode, topic, rng, hoopCount),
    right: createInitialPlayer('right', mode, topic, rng, hoopCount),
    rpsRounds: 0,
    elapsedMs: 0,
    events: [],
  };
}

function getEffectivePos(player: PlayerState): number {
  return player.targetPos !== null ? player.targetPos : player.pos;
}

function assignFreshQuestion(
  player: PlayerState,
  mode: GameMode,
  topic: SentenceTopic,
  rng: RandomFn
): PlayerState {
  const { questionId, remainingDeck } = drawNextQuestion(
    mode,
    topic,
    player.deck,
    player.question.id,
    rng
  );
  return {
    ...player,
    status: 'active',
    targetPos: null,
    phaseRemainingMs: 0,
    phaseTotalMs: 0,
    jumpProgress: 0,
    selectedOption: null,
    placedTokenIds: [],
    wordOrderResult: 'idle',
    question: buildQuestionById(mode, questionId, rng),
    deck: remainingDeck,
  };
}

function applyCorrectSubmission(
  state: GameState,
  side: TeamSide,
  selectedOption: string | null
): GameState {
  const actor = state[side];
  const opponentSide: TeamSide = side === 'left' ? 'right' : 'left';
  const opponent = state[opponentSide];

  const nextPos = side === 'left' ? actor.pos + 1 : actor.pos - 1;
  const oppEffectivePos = getEffectivePos(opponent);

  // Check if this move reaches the opponent's final hoop (instant win after jump)
  // OR puts both athletes into adjacent hoops inside the 1..N track (collision lock -> RPS)
  const leftWinPos = getLeftWinPos(state.hoopCount);
  const willWin = side === 'left' ? nextPos === leftWinPos : nextPos === RIGHT_WIN_POS;
  const willMeetAdjacent =
    side === 'left'
      ? oppEffectivePos <= leftWinPos && oppEffectivePos - nextPos === 1
      : oppEffectivePos >= RIGHT_WIN_POS && nextPos - oppEffectivePos === 1;

  const triggerCollisionLock = willWin || willMeetAdjacent;

  const updatedActor: PlayerState = {
    ...actor,
    status: 'correct_feedback',
    targetPos: nextPos,
    phaseRemainingMs: CORRECT_FEEDBACK_MS,
    phaseTotalMs: CORRECT_FEEDBACK_MS,
    jumpProgress: 0,
    selectedOption,
    wordOrderResult: actor.question.kind === 'word_order' ? 'correct' : 'idle',
    sparkleNonce: actor.sparkleNonce + 1,
    correctCount: actor.correctCount + 1,
  };

  let updatedOpponent = opponent;
  if (triggerCollisionLock) {
    // IMMEDIATELY lock the opponent if they haven't already earned a jump,
    // and clear any active 5s penalty so no race condition or lingering penalty occurs.
    if (opponent.status === 'active' || opponent.status === 'penalty') {
      updatedOpponent = {
        ...opponent,
        status: 'collision_locked',
        phaseRemainingMs: 0,
        phaseTotalMs: 0,
        selectedOption: null,
        wordOrderResult: 'idle',
      };
    }
  }

  const events: GameEvent[] = [{ type: 'correct', side }];

  return {
    ...state,
    collisionLock: state.collisionLock || triggerCollisionLock,
    [side]: updatedActor,
    [opponentSide]: updatedOpponent,
    events,
  };
}

function applyWrongSubmission(
  state: GameState,
  side: TeamSide,
  selectedOption: string | null
): GameState {
  const actor = state[side];
  const updatedActor: PlayerState = {
    ...actor,
    status: 'penalty',
    targetPos: null,
    phaseRemainingMs: PENALTY_MS,
    phaseTotalMs: PENALTY_MS,
    selectedOption,
    wordOrderResult: actor.question.kind === 'word_order' ? 'wrong' : 'idle',
    shakeNonce: actor.shakeNonce + 1,
    wrongCount: actor.wrongCount + 1,
  };

  return {
    ...state,
    [side]: updatedActor,
    events: [{ type: 'wrong', side }],
  };
}

/**
 * Handles a multiple-choice answer in Mode 1 (Vocabulary) or Mode 2 (Fill in the Blanks).
 */
export function submitMultipleChoice(
  state: GameState,
  side: TeamSide,
  option: string
): GameState {
  if (state.phase !== 'playing') return { ...state, events: [] };
  const player = state[side];
  if (player.status !== 'active') return { ...state, events: [] };
  if (player.question.kind === 'word_order') return { ...state, events: [] };

  const isCorrect = option === player.question.correctAnswer;
  if (isCorrect) {
    return applyCorrectSubmission(state, side, option);
  }
  return applyWrongSubmission(state, side, option);
}

/**
 * Mode 3 (Word Order): Tap a word tile from the bottom bank to place it in the answer row.
 * When the final word is placed, automatically evaluates without a Check button.
 */
export function selectWordTile(
  state: GameState,
  side: TeamSide,
  tokenId: string
): GameState {
  if (state.phase !== 'playing') return { ...state, events: [] };
  const player = state[side];
  if (player.status !== 'active') return { ...state, events: [] };
  if (player.question.kind !== 'word_order') return { ...state, events: [] };
  const wordOrderQ = player.question;
  if (player.placedTokenIds.includes(tokenId)) return { ...state, events: [] };

  const validToken = wordOrderQ.shuffledTokens.find((t) => t.id === tokenId);
  if (!validToken) return { ...state, events: [] };

  const nextPlaced = [...player.placedTokenIds, tokenId];
  const updatedPlayer: PlayerState = {
    ...player,
    placedTokenIds: nextPlaced,
    wordOrderResult: 'idle',
  };

  const interimState: GameState = {
    ...state,
    [side]: updatedPlayer,
    events: [],
  };

  // Auto-evaluate immediately when all words are placed (comparing normalized bank tokens)
  if (nextPlaced.length === wordOrderQ.expectedWords.length) {
    const tokenMap = new Map(wordOrderQ.shuffledTokens.map((t) => [t.id, t.text]));
    const builtWords = nextPlaced.map((id) => tokenMap.get(id) ?? '');
    const isCorrect = builtWords.every(
      (word, idx) => word === wordOrderQ.expectedWords[idx]
    );
    if (isCorrect) {
      return applyCorrectSubmission(interimState, side, null);
    }
    return applyWrongSubmission(interimState, side, null);
  }

  return interimState;
}

/**
 * Mode 3 (Word Order): Tap a placed word tile in the answer row to send it back to the bank.
 */
export function returnWordTile(
  state: GameState,
  side: TeamSide,
  tokenId: string
): GameState {
  if (state.phase !== 'playing') return { ...state, events: [] };
  const player = state[side];
  if (player.status !== 'active') return { ...state, events: [] };
  if (player.question.kind !== 'word_order') return { ...state, events: [] };
  if (!player.placedTokenIds.includes(tokenId)) return { ...state, events: [] };

  return {
    ...state,
    [side]: {
      ...player,
      placedTokenIds: player.placedTokenIds.filter((id) => id !== tokenId),
      wordOrderResult: 'idle',
    },
    events: [],
  };
}

/**
 * Advances all active timers by `dtMs` milliseconds while `phase === 'playing'`.
 */
export function tickGame(
  state: GameState,
  dtMs: number,
  rng: RandomFn = Math.random
): GameState {
  if (state.phase !== 'playing' || dtMs <= 0) {
    return state.events.length > 0 ? { ...state, events: [] } : state;
  }

  const events: GameEvent[] = [];

  const stepPlayer = (player: PlayerState): { next: PlayerState; justLanded: boolean } => {
    let next = player;
    let justLanded = false;

    // Tick auxiliary exit/spawn cosmetic timers
    if (next.exitRemainingMs > 0) {
      const rem = Math.max(0, next.exitRemainingMs - dtMs);
      next = {
        ...next,
        exitRemainingMs: rem,
        exitingFromPos: rem === 0 ? null : next.exitingFromPos,
        exitingAvatarIdx: rem === 0 ? null : next.exitingAvatarIdx,
      };
    }
    if (next.spawnRemainingMs > 0) {
      next = {
        ...next,
        spawnRemainingMs: Math.max(0, next.spawnRemainingMs - dtMs),
      };
    }

    if (next.status === 'correct_feedback') {
      const remaining = next.phaseRemainingMs - dtMs;
      if (remaining <= 0) {
        // Transition into 1-second parabolic jump!
        const carry = Math.min(JUMP_DURATION_MS, Math.abs(remaining));
        const jumpRemaining = Math.max(0, JUMP_DURATION_MS - carry);
        events.push({ type: 'jump_start', side: next.side });
        next = {
          ...next,
          status: 'jumping',
          phaseRemainingMs: jumpRemaining,
          phaseTotalMs: JUMP_DURATION_MS,
          jumpProgress: Math.min(1, carry / JUMP_DURATION_MS),
        };
      } else {
        next = {
          ...next,
          phaseRemainingMs: remaining,
        };
      }
    } else if (next.status === 'jumping') {
      const remaining = next.phaseRemainingMs - dtMs;
      if (remaining <= 0) {
        const landedPos = next.targetPos ?? next.pos;
        justLanded = true;
        next = {
          ...next,
          pos: landedPos,
          targetPos: null,
          phaseRemainingMs: 0,
          phaseTotalMs: 0,
          jumpProgress: 0,
        };
      } else {
        next = {
          ...next,
          phaseRemainingMs: remaining,
          jumpProgress: Math.min(1, 1 - remaining / JUMP_DURATION_MS),
        };
      }
    } else if (next.status === 'penalty') {
      const remaining = next.phaseRemainingMs - dtMs;
      if (remaining <= 0) {
        next = assignFreshQuestion(next, state.mode, state.topic, rng);
      } else {
        next = {
          ...next,
          phaseRemainingMs: remaining,
        };
      }
    }

    return { next, justLanded };
  };

  const leftStep = stepPlayer(state.left);
  const rightStep = stepPlayer(state.right);

  let left = leftStep.next;
  let right = rightStep.next;
  let phase: GamePhase = state.phase;
  let winner = state.winner;
  let collisionLock = state.collisionLock;
  let rpsRounds = state.rpsRounds;

  // 1. Check Win Condition first (reaching opponent's final hoop)
  const leftWinPos = getLeftWinPos(state.hoopCount);
  if (left.pos === leftWinPos) {
    phase = 'victory';
    winner = 'left';
    collisionLock = true;
    events.push({ type: 'victory', winner: 'left' });
  } else if (right.pos === RIGHT_WIN_POS) {
    phase = 'victory';
    winner = 'right';
    collisionLock = true;
    events.push({ type: 'victory', winner: 'right' });
  } else {
    // 2. Check RPS Face-off (0 empty hoops between them inside hoops 1..N)
    const bothInHoops = left.pos >= 1 && right.pos <= leftWinPos;
    const isAdjacent = right.pos - left.pos === 1;
    const leftStillInMotion =
      !leftStep.justLanded &&
      (left.status === 'correct_feedback' || left.status === 'jumping');
    const rightStillInMotion =
      !rightStep.justLanded &&
      (right.status === 'correct_feedback' || right.status === 'jumping');
    const neitherInMotion = !leftStillInMotion && !rightStillInMotion;

    if (bothInHoops && isAdjacent && neitherInMotion) {
      phase = 'rps';
      collisionLock = true;
      rpsRounds += 1;
      // Immediately clear any active 5s penalty on both players when RPS opens
      left = {
        ...left,
        status: 'collision_locked',
        phaseRemainingMs: 0,
        phaseTotalMs: 0,
        selectedOption: null,
        wordOrderResult: 'idle',
      };
      right = {
        ...right,
        status: 'collision_locked',
        phaseRemainingMs: 0,
        phaseTotalMs: 0,
        selectedOption: null,
        wordOrderResult: 'idle',
      };
      events.push({ type: 'rps_open' });
    } else {
      // 3. Assign fresh questions to whoever just finished landing (unless waiting for opponent to land into RPS)
      if (leftStep.justLanded) {
        if (collisionLock && rightStillInMotion) {
          left = { ...left, status: 'collision_locked' };
        } else {
          left = assignFreshQuestion(left, state.mode, state.topic, rng);
        }
      }
      if (rightStep.justLanded) {
        if (collisionLock && leftStillInMotion) {
          right = { ...right, status: 'collision_locked' };
        } else {
          right = assignFreshQuestion(right, state.mode, state.topic, rng);
        }
      }
    }
  }

  return {
    ...state,
    phase,
    winner,
    collisionLock,
    rpsRounds,
    elapsedMs: state.elapsedMs + dtMs,
    left,
    right,
    events,
  };
}

/**
 * Resolves the Rock-Paper-Scissors popup when the winning student taps their team button.
 * - Winner stays on their current hoop with a fresh active question.
 * - Loser's student avatar walks/runs off from their current hoop while the next teammate
 *   in the team queue steps forward onto the Start Launch Pad (0 or 12) with a fresh question.
 */
export function resolveRpsWinner(
  state: GameState,
  winnerSide: TeamSide,
  rng: RandomFn = Math.random
): GameState {
  if (state.phase !== 'rps') return { ...state, events: [] };

  const loserSide: TeamSide = winnerSide === 'left' ? 'right' : 'left';
  const winnerPlayer = state[winnerSide];
  const loserPlayer = state[loserSide];

  const loserOldPos = loserPlayer.pos;
  const loserResetPos =
    loserSide === 'left' ? LEFT_START_POS : getRightStartPos(state.hoopCount);
  const outgoingAvatarIdx = loserPlayer.activeAvatarIdx;
  const incomingAvatarIdx = (loserPlayer.activeAvatarIdx + 1) % TEAM_ROSTER_SIZE;

  const updatedWinner: PlayerState = {
    ...assignFreshQuestion(winnerPlayer, state.mode, state.topic, rng),
    rpsWins: winnerPlayer.rpsWins + 1,
  };

  const updatedLoser: PlayerState = {
    ...assignFreshQuestion(loserPlayer, state.mode, state.topic, rng),
    pos: loserResetPos,
    activeAvatarIdx: incomingAvatarIdx,
    exitingAvatarIdx: outgoingAvatarIdx,
    exitingFromPos: loserOldPos,
    exitRemainingMs: EXIT_ANIM_MS,
    spawnRemainingMs: SPAWN_ANIM_MS,
  };

  return {
    ...state,
    phase: 'playing',
    collisionLock: false,
    [winnerSide]: updatedWinner,
    [loserSide]: updatedLoser,
    events: [{ type: 'rps_resolved', winner: winnerSide, loser: loserSide }],
  };
}

export function togglePauseState(state: GameState): GameState {
  if (state.phase === 'playing') {
    return { ...state, phase: 'paused', events: [] };
  }
  if (state.phase === 'paused') {
    return { ...state, phase: 'playing', events: [] };
  }
  return state;
}
