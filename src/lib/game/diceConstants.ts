export const MAX_UINT32 = 0xffffffff;
export const DICE_SIDES = 6;
export const LIMIT = Math.floor(MAX_UINT32 / DICE_SIDES) * DICE_SIDES;

export function rollFromHash(hash: string): number {
  for (let i = 0; i + 8 <= hash.length; i += 8) {
    const segment = hash.slice(i, i + 8);
    const value = Number.parseInt(segment, 16);
    if (value < LIMIT) {
      return (value % DICE_SIDES) + 1;
    }
  }

  const fallback = Number.parseInt(hash.slice(0, 8), 16);
  return (fallback % DICE_SIDES) + 1;
}
