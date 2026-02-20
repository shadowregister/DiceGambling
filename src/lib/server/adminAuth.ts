import crypto from "crypto";
import { cookies } from "next/headers";

const ADMIN_COOKIE = "dg_admin";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;

function getSecret(): string | null {
  return process.env.ADMIN_TOKEN ?? null;
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function adminEnabled(): boolean {
  return Boolean(getSecret());
}

export async function isAdmin(): Promise<boolean> {
  const secret = getSecret();
  if (!secret) {
    return false;
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!raw) {
    return false;
  }

  const [timestampStr, signature] = raw.split(".");
  if (!timestampStr || !signature) {
    return false;
  }

  const timestamp = Number(timestampStr);
  if (!Number.isFinite(timestamp)) {
    return false;
  }

  if (Date.now() - timestamp > SESSION_TTL_MS) {
    return false;
  }

  const expected = sign(timestampStr, secret);
  if (signature.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export async function setAdminSession(token: string): Promise<boolean> {
  const secret = getSecret();
  if (!secret || token !== secret) {
    return false;
  }

  const timestamp = Date.now().toString();
  const signature = sign(timestamp, secret);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, `${timestamp}.${signature}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    path: "/",
  });

  return true;
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
  });
}
