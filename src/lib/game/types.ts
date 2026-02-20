export type HandKey =
  | "largeStraight"
  | "fiveOfAKind"
  | "fourOfAKind"
  | "fullHouse"
  | "threeOfAKind"
  | "nothing";

export type Payout = {
  key: HandKey;
  name: string;
  multiplier: number;
};

export type PayoutTable = Record<HandKey, Payout>;

export type RoundState = {
  id: string;
  bet: number;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  dice: number[];
  rerollsLeft: number;
  createdAt: number;
  status: "active" | "finished";
};

export type RoundPublic = {
  id: string;
  bet: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  dice: number[];
  rerollsLeft: number;
  roundToken: string;
};

export type RoundResult = RoundPublic & {
  payout: Payout;
  winnings: number;
  serverSeed: string;
};
