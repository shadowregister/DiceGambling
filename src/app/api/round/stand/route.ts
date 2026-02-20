import { NextResponse } from "next/server";
import { standRound } from "@/lib/server/roundStore";
import { isRateLimited, getClientIp } from "@/lib/server/rateLimit";

export async function POST(request: Request) {
  if (isRateLimited(getClientIp(request))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.roundToken !== "string") {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  try {
    const result = standRound(body.roundToken);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to stand.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
