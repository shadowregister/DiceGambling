import type { HandKey, PayoutTable } from "./types";

export const HAND_ORDER: HandKey[] = [
  "largeStraight",
  "fiveOfAKind",
  "fourOfAKind",
  "fullHouse",
  "threeOfAKind",
  "nothing",
];

export const DEFAULT_PAYOUTS: PayoutTable = {
  largeStraight: { key: "largeStraight", name: "Large Straight", multiplier: 2.9 },
  fiveOfAKind: { key: "fiveOfAKind", name: "Five of a Kind", multiplier: 1.8 },
  fourOfAKind: { key: "fourOfAKind", name: "Four of a Kind", multiplier: 1.4 },
  fullHouse: { key: "fullHouse", name: "Full House", multiplier: 0.8 },
  threeOfAKind: { key: "threeOfAKind", name: "Three of a Kind", multiplier: 0.5 },
  nothing: { key: "nothing", name: "Nothing", multiplier: 0 },
};
