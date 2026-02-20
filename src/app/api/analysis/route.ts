import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/server/adminAuth";
import { DEFAULT_PAYOUTS } from "@/lib/game/payouts";
import { createStrategyAnalyzer } from "@/lib/game/markov";
import { evaluateHand } from "@/lib/game/evaluation";
import type { HandKey, PayoutTable } from "@/lib/game/types";

function parsePayouts(input: unknown): PayoutTable {
  if (!input || typeof input !== "object") {
    return DEFAULT_PAYOUTS;
  }

  const payload = input as Record<string, { multiplier?: number; name?: string }>;
  const safe = (value: unknown, fallback: number) => {
    const next = Number(value);
    return Number.isFinite(next) ? next : fallback;
  };
  return {
    largeStraight: {
      key: "largeStraight",
      name: payload.largeStraight?.name ?? DEFAULT_PAYOUTS.largeStraight.name,
      multiplier: safe(
        payload.largeStraight?.multiplier,
        DEFAULT_PAYOUTS.largeStraight.multiplier,
      ),
    },
    fiveOfAKind: {
      key: "fiveOfAKind",
      name: payload.fiveOfAKind?.name ?? DEFAULT_PAYOUTS.fiveOfAKind.name,
      multiplier: safe(payload.fiveOfAKind?.multiplier, DEFAULT_PAYOUTS.fiveOfAKind.multiplier),
    },
    fourOfAKind: {
      key: "fourOfAKind",
      name: payload.fourOfAKind?.name ?? DEFAULT_PAYOUTS.fourOfAKind.name,
      multiplier: safe(payload.fourOfAKind?.multiplier, DEFAULT_PAYOUTS.fourOfAKind.multiplier),
    },
    fullHouse: {
      key: "fullHouse",
      name: payload.fullHouse?.name ?? DEFAULT_PAYOUTS.fullHouse.name,
      multiplier: safe(payload.fullHouse?.multiplier, DEFAULT_PAYOUTS.fullHouse.multiplier),
    },
    threeOfAKind: {
      key: "threeOfAKind",
      name: payload.threeOfAKind?.name ?? DEFAULT_PAYOUTS.threeOfAKind.name,
      multiplier: safe(payload.threeOfAKind?.multiplier, DEFAULT_PAYOUTS.threeOfAKind.multiplier),
    },
    nothing: {
      key: "nothing",
      name: payload.nothing?.name ?? DEFAULT_PAYOUTS.nothing.name,
      multiplier: safe(payload.nothing?.multiplier, DEFAULT_PAYOUTS.nothing.multiplier),
    },
  };
}

function randomDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function rollDice(count: number): number[] {
  return Array.from({ length: count }, () => randomDie());
}

function applyHold(dice: number[], holdMask: boolean[]): number[] {
  const outcome = rollDice(dice.length);
  return dice.map((value, index) => (holdMask[index] ? value : outcome[index]));
}

function simulateGames(
  payouts: PayoutTable,
  analyzer: ReturnType<typeof createStrategyAnalyzer>,
  simulations: number,
) {
  const counts: Record<HandKey, number> = {
    largeStraight: 0,
    fiveOfAKind: 0,
    fourOfAKind: 0,
    fullHouse: 0,
    threeOfAKind: 0,
    nothing: 0,
  };

  let totalReturn = 0;

  for (let i = 0; i < simulations; i += 1) {
    let dice = rollDice(5);
    let rerollsLeft = 2;

    while (rerollsLeft > 0) {
      const strategy = analyzer.recommendHold(dice, rerollsLeft);
      dice = applyHold(dice, strategy.bestHoldMask);
      rerollsLeft -= 1;
    }

    const payout = evaluateHand(dice, payouts);
    counts[payout.key] += 1;
    totalReturn += payout.multiplier;
  }

  const probabilities: Record<HandKey, number> = {
    largeStraight: counts.largeStraight / simulations,
    fiveOfAKind: counts.fiveOfAKind / simulations,
    fourOfAKind: counts.fourOfAKind / simulations,
    fullHouse: counts.fullHouse / simulations,
    threeOfAKind: counts.threeOfAKind / simulations,
    nothing: counts.nothing / simulations,
  };

  return {
    simulatedRtp: totalReturn / simulations,
    probabilities,
  };
}

export async function POST(request: Request) {
  const authed = await isAdmin();
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const payouts = parsePayouts(body?.payouts);
  const analyzer = createStrategyAnalyzer(payouts);
  const analysis = analyzer.analyzeRtp();

  const sampleDice = Array.isArray(body?.sampleDice) ? body.sampleDice.map(Number) : null;
  const rerollsLeft = Number.isFinite(body?.rerollsLeft) ? Number(body.rerollsLeft) : 2;

  const recommendation = sampleDice && sampleDice.length === 5
    ? analyzer.recommendHold(sampleDice, rerollsLeft)
    : null;

  const simulations = Number.isFinite(body?.simulations) ? Number(body.simulations) : 20000;
  const simulation = simulateGames(payouts, analyzer, Math.max(1000, Math.min(200000, simulations)));

  return NextResponse.json({
    analysis,
    recommendation,
    simulation,
  });
}
