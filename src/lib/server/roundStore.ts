import crypto from "crypto";
import { DEFAULT_PAYOUTS } from "../game/payouts";
import { computeWinnings } from "../game/evaluation";
import { createServerSeed, deriveDice, sha256 } from "../game/provablyFair";
import type { RoundPublic, RoundResult, RoundState } from "../game/types";

/* ---------- token encryption ---------- */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const secret = process.env.ADMIN_TOKEN ?? "dice-royale-default-secret-key-32";
  return crypto.createHash("sha256").update(secret).digest();
}

function encrypt(data: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(data, "utf8", "base64");
  encrypted += cipher.final("base64");
  const tag = cipher.getAuthTag();

  const combined = Buffer.concat([iv, tag, Buffer.from(encrypted, "base64")]);
  return combined.toString("base64url");
}

function decrypt(token: string): string {
  const key = getEncryptionKey();
  const combined = Buffer.from(token, "base64url");

  const iv = combined.subarray(0, IV_LENGTH);
  const tag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encrypted);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString("utf8");
}

function encryptRound(round: RoundState): string {
  return encrypt(JSON.stringify(round));
}

function decryptRound(token: string): RoundState {
  const json = decrypt(token);
  return JSON.parse(json) as RoundState;
}

/* ---------- helpers ---------- */

function createRoundId(): string {
  return crypto.randomBytes(12).toString("hex");
}

function toPublic(round: RoundState, token: string): RoundPublic {
  return {
    id: round.id,
    bet: round.bet,
    serverSeedHash: round.serverSeedHash,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    dice: round.dice,
    rerollsLeft: round.rerollsLeft,
    roundToken: token,
  };
}

/* ---------- public API ---------- */

export function createRound(bet: number, clientSeed: string): RoundPublic {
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

  const token = encryptRound(round);
  return toPublic(round, token);
}

export function rerollRound(token: string, held: boolean[]): RoundPublic {
  const round = decryptRound(token);

  if (round.status !== "active") {
    throw new Error("Round already finished.");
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

  const newToken = encryptRound(round);
  return toPublic(round, newToken);
}

export function standRound(token: string): RoundResult {
  const round = decryptRound(token);

  if (round.status !== "active") {
    throw new Error("Round already finished.");
  }

  const { payout, winnings } = computeWinnings(round.dice, round.bet, DEFAULT_PAYOUTS);
  round.status = "finished";

  const finishedToken = encryptRound(round);

  return {
    ...toPublic(round, finishedToken),
    payout,
    winnings,
    serverSeed: round.serverSeed,
  };
}
