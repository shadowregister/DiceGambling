import type { Payout, PayoutTable } from "./types";

export function computeWinnings(dice: number[], bet: number, payouts: PayoutTable): {
  payout: Payout;
  winnings: number;
} {
  const payout = evaluateHand(dice, payouts);
  const winnings = bet * payout.multiplier;
  return { payout, winnings };
}

export function getCounts(dice: number[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const value of dice) {
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return counts;
}

export function evaluateHand(dice: number[], payouts: PayoutTable): Payout {
  const counts = getCounts(dice);
  const unique = Array.from(new Set(dice)).sort((a, b) => a - b);

  if (unique.length === 5 && unique[4] - unique[0] === 4) {
    return payouts.largeStraight;
  }
  const countValues = Object.values(counts);
  if (countValues.includes(5)) {
    return payouts.fiveOfAKind;
  }
  if (countValues.includes(4)) {
    return payouts.fourOfAKind;
  }
  if (countValues.includes(3) && countValues.includes(2)) {
    return payouts.fullHouse;
  }
  if (countValues.includes(3)) {
    return payouts.threeOfAKind;
  }

  return payouts.nothing;
}
