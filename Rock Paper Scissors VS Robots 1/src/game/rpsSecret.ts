import { evaluateRpsOutcome } from './questions';
import type { RpsMove, TeamSide } from './types';

export interface SecretRpsOrders {
  leftOrder: readonly [RpsMove, RpsMove, RpsMove];
  rightOrder: readonly [RpsMove, RpsMove, RpsMove];
}

export interface SecretRpsResolution {
  leftMove: RpsMove;
  rightMove: RpsMove;
  outcome: TeamSide | 'tie';
}

const ALL_PERMUTATIONS: readonly (readonly [RpsMove, RpsMove, RpsMove])[] = [
  ['rock', 'paper', 'scissors'],
  ['rock', 'scissors', 'paper'],
  ['paper', 'rock', 'scissors'],
  ['paper', 'scissors', 'rock'],
  ['scissors', 'rock', 'paper'],
  ['scissors', 'paper', 'rock'],
];

function ordersMatch(
  a: readonly [RpsMove, RpsMove, RpsMove],
  b: readonly [RpsMove, RpsMove, RpsMove]
): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

/**
 * Generates independent random Rock/Paper/Scissors button orders for the
 * left and right edge docks, guaranteeing that the right player's layout
 * never mirrors the left player's layout so neither player can infer a pattern.
 */
export function createSecretRpsButtonOrders(
  rng: () => number = Math.random
): SecretRpsOrders {
  const leftIdx = Math.floor(rng() * ALL_PERMUTATIONS.length) % ALL_PERMUTATIONS.length;
  const leftOrder = ALL_PERMUTATIONS[leftIdx];

  const distinctRightCandidates = ALL_PERMUTATIONS.filter(
    (perm) => !ordersMatch(perm, leftOrder)
  );
  const rightIdx =
    Math.floor(rng() * distinctRightCandidates.length) % distinctRightCandidates.length;
  const rightOrder = distinctRightCandidates[rightIdx];

  return {
    leftOrder: [...leftOrder] as [RpsMove, RpsMove, RpsMove],
    rightOrder: [...rightOrder] as [RpsMove, RpsMove, RpsMove],
  };
}

/**
 * Evaluates two locked-in secret picks from Left (White Team) and Right (Red Team).
 */
export function resolveSecretRpsClash(
  leftMove: RpsMove,
  rightMove: RpsMove
): SecretRpsResolution {
  return {
    leftMove,
    rightMove,
    outcome: evaluateRpsOutcome(leftMove, rightMove),
  };
}
