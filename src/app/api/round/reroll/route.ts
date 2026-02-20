import { NextResponse } from "next/server";
import { rerollRound } from "@/lib/server/roundStore";
import { isRateLimited, getClientIp } from "@/lib/server/rateLimit";

export async function POST(request: Request) {
  if (isRateLimited(getClientIp(request))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.roundToken !== "string" || !Array.isArray(body.held)) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  try {
    const round = rerollRound(body.roundToken, body.held.map(Boolean));
    return NextResponse.json(round);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reroll.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
