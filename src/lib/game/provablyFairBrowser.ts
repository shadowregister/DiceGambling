import { rollFromHash } from "./diceConstants";

const textEncoder = new TextEncoder();

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256Hex(input: string): Promise<string> {
  const data = textEncoder.encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return toHex(hash);
}

export async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const keyData = textEncoder.encode(key);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const data = textEncoder.encode(message);
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, data);
  return toHex(signature);
}

export async function deriveDiceBrowser(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  diceCount = 5,
): Promise<number[]> {
  const dice: number[] = [];

  for (let i = 0; i < diceCount; i += 1) {
    const message = `${clientSeed}:${nonce}:${i}`;
    const hash = await hmacSha256Hex(serverSeed, message);
    dice.push(rollFromHash(hash));
  }

  return dice;
}
