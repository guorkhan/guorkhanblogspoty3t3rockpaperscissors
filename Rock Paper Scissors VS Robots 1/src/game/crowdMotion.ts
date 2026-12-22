/**
 * Pure state machine for natural, grounded waiting-queue teammate cheering
 * and randomized success celebrations (zero nonstop vertical bobbing).
 */

export type IdleCheerAction = 'watch' | 'clap' | 'cheer_wave' | 'fist_pump';
export type SuccessAction = 'joy_jump' | 'joy_clap' | 'joy_pump';

export interface TeammateMotionState {
  idleAction: IdleCheerAction;
  idleTimer: number;
  idleDuration: number;
  idlePhase: number;
  successAction: SuccessAction | null;
  successDelay: number;
  successTimer: number;
  successDuration: number;
  successJumps: number;
}

export interface TeammateMotionSample {
  mode: IdleCheerAction | SuccessAction;
  /** Normalized progress 0..1 within the current action */
  progress: number;
  /** Elapsed local seconds inside the active gesture */
  localTime: number;
  /** Vertical jump height in world units (strictly 0 unless actively doing joy_jump) */
  jumpY: number;
  /** Smooth 0..1 intensity envelope for arms/torso gestures */
  envelope: number;
}

const IDLE_ACTIONS: readonly IdleCheerAction[] = [
  'watch',
  'clap',
  'cheer_wave',
  'fist_pump',
];

const SUCCESS_ACTIONS: readonly SuccessAction[] = [
  'joy_jump',
  'joy_clap',
  'joy_pump',
];

function smoothEnvelope(u: number, edge = 0.16): number {
  if (u <= 0 || u >= 1) return 0;
  const fadeIn = Math.min(1, u / edge);
  const fadeOut = Math.min(1, (1 - u) / edge);
  const sIn = fadeIn * fadeIn * (3 - 2 * fadeIn);
  const sOut = fadeOut * fadeOut * (3 - 2 * fadeOut);
  return Math.min(sIn, sOut);
}

function pickNextIdleAction(
  prev: IdleCheerAction,
  rng: () => number
): IdleCheerAction {
  // Calm watching is weighted higher so teammates look natural and attentive,
  // interspersed with organic clapping / cheering gestures instead of nonstop motion.
  if (prev !== 'watch' && rng() < 0.62) {
    return 'watch';
  }
  const choices = IDLE_ACTIONS.filter((a) => a !== prev);
  const idx = Math.floor(rng() * choices.length) % choices.length;
  return choices[idx];
}

function durationForIdleAction(action: IdleCheerAction, rng: () => number): number {
  switch (action) {
    case 'watch':
      return 2.4 + rng() * 2.6;
    case 'clap':
      return 1.6 + rng() * 1.4;
    case 'cheer_wave':
      return 1.5 + rng() * 1.2;
    case 'fist_pump':
      return 1.3 + rng() * 1.1;
  }
}

export function createTeammateMotionState(
  slotIndex: number,
  rng: () => number = Math.random
): TeammateMotionState {
  // Stagger initial actions so teammates start looking lively yet grounded
  const initialAction: IdleCheerAction =
    slotIndex % 3 === 1 ? 'clap' : slotIndex % 3 === 2 ? 'cheer_wave' : 'watch';
  const duration = durationForIdleAction(initialAction, rng);
  return {
    idleAction: initialAction,
    idleTimer: rng() * duration * 0.7,
    idleDuration: duration,
    idlePhase: rng() * Math.PI * 2,
    successAction: null,
    successDelay: 0,
    successTimer: 0,
    successDuration: 0,
    successJumps: 1,
  };
}

/**
 * Triggers a randomized joyful celebration (jump, energetic clap, or cheer pump)
 * for a teammate when their team answers correctly or wins an RPS clash.
 */
export function triggerTeammateSuccess(
  state: TeammateMotionState,
  rng: () => number = Math.random
): void {
  const r = rng();
  // ~45% joyful jump, ~35% excited applause, ~20% cheering fist pump
  const action: SuccessAction =
    r < 0.45 ? 'joy_jump' : r < 0.8 ? 'joy_clap' : 'joy_pump';

  state.successAction = action;
  state.successDelay = rng() * 0.2;
  state.successTimer = 0;
  state.successJumps = action === 'joy_jump' ? (rng() < 0.55 ? 2 : 1) : 1;
  state.successDuration =
    action === 'joy_jump'
      ? state.successJumps === 2
        ? 1.15 + rng() * 0.25
        : 0.72 + rng() * 0.18
      : 1.55 + rng() * 0.65;
}

export function stepTeammateMotion(
  state: TeammateMotionState,
  dt: number,
  rng: () => number = Math.random
): TeammateMotionSample {
  const safeDt = Math.max(0, Math.min(dt, 0.2));

  // 1. Active team-success celebration takes priority
  if (state.successAction !== null) {
    if (state.successDelay > 0) {
      state.successDelay = Math.max(0, state.successDelay - safeDt);
    } else {
      state.successTimer += safeDt;
      const u =
        state.successDuration > 0
          ? Math.min(1, state.successTimer / state.successDuration)
          : 1;

      if (u >= 1) {
        state.successAction = null;
        state.successTimer = 0;
        state.idleAction = 'watch';
        state.idleTimer = 0;
        state.idleDuration = durationForIdleAction('watch', rng);
      } else {
        let jumpY = 0;
        if (state.successAction === 'joy_jump') {
          const cyclePos = (u * state.successJumps) % 1;
          // Crisp gravity-like parabolic arc (4 * x * (1 - x)) landing cleanly at 0
          const peak = state.successJumps === 2 ? 0.34 : 0.42;
          jumpY = 4 * cyclePos * (1 - cyclePos) * peak;
        }
        return {
          mode: state.successAction,
          progress: u,
          localTime: state.successTimer,
          jumpY,
          envelope: smoothEnvelope(u, 0.12),
        };
      }
    }
  }

  // 2. Grounded waiting-queue cheering & attentive watching (strictly jumpY === 0!)
  state.idleTimer += safeDt;
  if (state.idleTimer >= state.idleDuration) {
    state.idleTimer = 0;
    state.idleAction = pickNextIdleAction(state.idleAction, rng);
    state.idleDuration = durationForIdleAction(state.idleAction, rng);
    state.idlePhase = rng() * Math.PI * 2;
  }

  const u =
    state.idleDuration > 0
      ? Math.min(1, state.idleTimer / state.idleDuration)
      : 0;

  return {
    mode: state.idleAction,
    progress: u,
    localTime: state.idleTimer + state.idlePhase * 0.25,
    jumpY: 0,
    envelope: state.idleAction === 'watch' ? 1 : smoothEnvelope(u, 0.18),
  };
}

export { IDLE_ACTIONS, SUCCESS_ACTIONS };
