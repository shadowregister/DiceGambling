import { evaluateHand } from "./evaluation";
import type { PayoutTable } from "./types";

type CachedState = {
  value: number;
  bestHoldMask: boolean[];
};

export type AnalysisResult = {
  rtp: number;
  houseEdge: number;
  evaluatedStates: number;
};

const OUTCOME_CACHE: Record<number, number[][]> = {};

function getOutcomeCache(count: number): number[][] {
  if (OUTCOME_CACHE[count]) {
    return OUTCOME_CACHE[count];
  }

  if (count === 0) {
    OUTCOME_CACHE[count] = [[]];
    return OUTCOME_CACHE[count];
  }

  const previous = getOutcomeCache(count - 1);
  const outcomes: number[][] = [];
  for (const prefix of previous) {
    for (let face = 1; face <= 6; face += 1) {
      outcomes.push([...prefix, face]);
    }
  }
  OUTCOME_CACHE[count] = outcomes;
  return outcomes;
}

function maskToBooleans(mask: number): boolean[] {
  const hold: boolean[] = [];
  for (let i = 0; i < 5; i += 1) {
    hold.push(Boolean(mask & (1 << i)));
  }
  return hold;
}

function applyOutcome(
  dice: number[],
  holdMask: boolean[],
  outcome: number[],
): number[] {
  const next = [...dice];
  let outcomeIndex = 0;
  for (let i = 0; i < dice.length; i += 1) {
    if (!holdMask[i]) {
      next[i] = outcome[outcomeIndex];
      outcomeIndex += 1;
    }
  }
  return next;
}

function expectedValueForState(
  dice: number[],
  rerollsLeft: number,
  payouts: PayoutTable,
  cache: Map<string, CachedState>,
): CachedState {
  const key = `${rerollsLeft}|${dice.join(",")}`;
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  if (rerollsLeft <= 0) {
    const payout = evaluateHand(dice, payouts).multiplier;
    const state = { value: payout, bestHoldMask: [false, false, false, false, false] };
    cache.set(key, state);
    return state;
  }

  let bestValue = -Infinity;
  let bestHoldMask = [false, false, false, false, false];

  for (let mask = 0; mask < 32; mask += 1) {
    const holdMask = maskToBooleans(mask);
    const unheldCount = holdMask.filter((held) => !held).length;
    const outcomes = getOutcomeCache(unheldCount);
    let totalValue = 0;

    for (const outcome of outcomes) {
      const nextDice = applyOutcome(dice, holdMask, outcome);
      const nextState = expectedValueForState(nextDice, rerollsLeft - 1, payouts, cache);
      totalValue += nextState.value;
    }

    const expected = totalValue / outcomes.length;
    if (expected > bestValue) {
      bestValue = expected;
      bestHoldMask = holdMask;
    }
  }

  const state = { value: bestValue, bestHoldMask };
  cache.set(key, state);
  return state;
}

export function createStrategyAnalyzer(payouts: PayoutTable) {
  const cache = new Map<string, CachedState>();

  function evaluate(dice: number[], rerollsLeft: number): CachedState {
    return expectedValueForState(dice, rerollsLeft, payouts, cache);
  }

  function analyzeRtp(): AnalysisResult {
    let total = 0;

    for (let d1 = 1; d1 <= 6; d1 += 1) {
      for (let d2 = 1; d2 <= 6; d2 += 1) {
        for (let d3 = 1; d3 <= 6; d3 += 1) {
          for (let d4 = 1; d4 <= 6; d4 += 1) {
            for (let d5 = 1; d5 <= 6; d5 += 1) {
              const dice = [d1, d2, d3, d4, d5];
              const state = evaluate(dice, 2);
              total += state.value;
            }
          }
        }
      }
    }

    const evaluatedStates = cache.size;
    const rtp = total / 7776;
    const houseEdge = 1 - rtp;

    return { rtp, houseEdge, evaluatedStates };
  }

  function recommendHold(dice: number[], rerollsLeft: number): CachedState {
    return evaluate(dice, rerollsLeft);
  }

  return { analyzeRtp, recommendHold, cacheSize: () => cache.size };
}
