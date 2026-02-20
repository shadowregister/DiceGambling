import crypto from "crypto";
import { rollFromHash } from "./diceConstants";

type DiceDerivationInput = {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  diceCount?: number;
};

export function createServerSeed(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function hmacSha256(key: string, message: string): string {
  return crypto.createHmac("sha256", key).update(message).digest("hex");
}

export function deriveDice(input: DiceDerivationInput): number[] {
  const diceCount = input.diceCount ?? 5;
  const dice: number[] = [];

  for (let i = 0; i < diceCount; i += 1) {
    const message = `${input.clientSeed}:${input.nonce}:${i}`;
    const hash = hmacSha256(input.serverSeed, message);
    dice.push(rollFromHash(hash));
  }

  return dice;
}
