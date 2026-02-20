import { NextResponse } from "next/server";
import crypto from "crypto";
import { createRound } from "@/lib/server/roundStore";
import { isRateLimited, getClientIp } from "@/lib/server/rateLimit";

const MAX_BET = 10_000;

function ensureClientSeed(seed?: string): string {
  if (seed && seed.trim().length > 0) {
    return seed.trim();
  }
  return crypto.randomBytes(8).toString("hex");
}

export async function POST(request: Request) {
  if (isRateLimited(getClientIp(request))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.bet !== "number") {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const bet = Number(body.bet);
  if (!Number.isFinite(bet) || bet <= 0) {
    return NextResponse.json({ error: "Bet must be a positive number." }, { status: 400 });
  }

  if (bet > MAX_BET) {
    return NextResponse.json({ error: `Bet cannot exceed $${MAX_BET}.` }, { status: 400 });
  }

  const clientSeed = ensureClientSeed(body.clientSeed);
  const round = createRound(bet, clientSeed);
  return NextResponse.json(round);
}
