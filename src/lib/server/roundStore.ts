import crypto from "crypto";
import { DEFAULT_PAYOUTS } from "../game/payouts";
import { computeWinnings } from "../game/evaluation";
import { createServerSeed, deriveDice, sha256 } from "../game/provablyFair";
import type { RoundPublic, RoundResult, RoundState } from "../game/types";

const rounds = new Map<string, RoundState>();
const ROUND_TTL_MS = 1000 * 60 * 60;

function pruneRounds() {
  const now = Date.now();
  for (const [id, round] of rounds.entries()) {
    if (now - round.createdAt > ROUND_TTL_MS) {
      rounds.delete(id);
    }
  }
}

function createRoundId(): string {
  return crypto.randomBytes(12).toString("hex");
}

function toPublic(round: RoundState): RoundPublic {
  return {
    id: round.id,
    bet: round.bet,
    serverSeedHash: round.serverSeedHash,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    dice: round.dice,
    rerollsLeft: round.rerollsLeft,
  };
}

export function createRound(bet: number, clientSeed: string): RoundPublic {
  pruneRounds();
  const serverSeed = createServerSeed();
  const serverSeedHash = sha256(serverSeed);
  const id = createRoundId();
  const nonce = 0;
  const dice = deriveDice({ serverSeed, clientSeed, nonce, diceCount: 5 });

  const round: RoundState = {
    id,
    bet,
    serverSeed,
    serverSeedHash,
    clientSeed,
    nonce,
    dice,
    rerollsLeft: 2,
    createdAt: Date.now(),
    status: "active",
  };

  rounds.set(id, round);
  return toPublic(round);
}

export function rerollRound(id: string, held: boolean[]): RoundPublic {
  const round = rounds.get(id);
  if (!round || round.status !== "active") {
    throw new Error("Round not found or already finished.");
  }

  if (round.rerollsLeft <= 0) {
    throw new Error("No rerolls left.");
  }

  round.nonce += 1;
  round.rerollsLeft -= 1;

  const rerollDice = deriveDice({
    serverSeed: round.serverSeed,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    diceCount: 5,
  });

  const safeHeld = Array.from({ length: 5 }, (_, index) => Boolean(held[index]));
  round.dice = round.dice.map((value, index) => (safeHeld[index] ? value : rerollDice[index]));

  return toPublic(round);
}

export function standRound(id: string): RoundResult {
  const round = rounds.get(id);
  if (!round || round.status !== "active") {
    throw new Error("Round not found or already finished.");
  }

  const { payout, winnings } = computeWinnings(round.dice, round.bet, DEFAULT_PAYOUTS);
  round.status = "finished";

  const result: RoundResult = {
    ...toPublic(round),
    payout,
    winnings,
    serverSeed: round.serverSeed,
  };

  return result;
}
