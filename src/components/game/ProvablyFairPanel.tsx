"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { deriveDiceBrowser, sha256Hex } from "@/lib/game/provablyFairBrowser";

export type RollHistoryItem = {
  nonce: number;
  dice: number[];
  heldMask: boolean[];
};

type ProvablyFairPanelProps = {
  clientSeed: string;
  onClientSeedChange: (value: string) => void;
  canEditSeed: boolean;
  serverSeedHash?: string | null;
  serverSeed?: string | null;
  rollHistory: RollHistoryItem[];
};

type VerificationStatus = "idle" | "valid" | "invalid" | "error";

export function ProvablyFairPanel({
  clientSeed,
  onClientSeedChange,
  canEditSeed,
  serverSeedHash,
  serverSeed,
  rollHistory,
}: ProvablyFairPanelProps) {
  const [statusMap, setStatusMap] = useState<Record<number, VerificationStatus>>({});
  const [hashStatus, setHashStatus] = useState<VerificationStatus>("idle");

  const hasReveal = Boolean(serverSeed && serverSeedHash);

  const verifyServerSeed = async () => {
    if (!serverSeed || !serverSeedHash) return;
    try {
      const computed = await sha256Hex(serverSeed);
      setHashStatus(computed === serverSeedHash ? "valid" : "invalid");
    } catch {
      setHashStatus("error");
    }
  };

  const verifyRoll = async (index: number) => {
    if (!serverSeed) return;
    const roll = rollHistory[index];
    if (!roll) return;

    try {
      const derived = await deriveDiceBrowser(serverSeed, clientSeed, roll.nonce, 5);
      let expected = derived;

      if (index > 0) {
        const previous = rollHistory[index - 1];
        expected = previous.dice.map((value, idx) => (roll.heldMask[idx] ? value : derived[idx]));
      }

      const matches = expected.every((value, idx) => value === roll.dice[idx]);
      setStatusMap((prev) => ({ ...prev, [index]: matches ? "valid" : "invalid" }));
    } catch {
      setStatusMap((prev) => ({ ...prev, [index]: "error" }));
    }
  };

  const sortedHistory = useMemo(() => [...rollHistory].sort((a, b) => a.nonce - b.nonce), [rollHistory]);

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3">
          <label className="text-xs uppercase tracking-[0.25em] text-white/60">Client Seed</label>
          <input
            value={clientSeed}
            onChange={(event) => onClientSeedChange(event.target.value)}
            disabled={!canEditSeed}
            className={clsx(
              "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white",
              !canEditSeed && "opacity-60",
            )}
          />
          <div className="text-xs text-white/50">
            Your seed is combined with the server seed and a nonce for each roll.
          </div>
        </div>
        <div className="space-y-3">
          <div className="text-xs uppercase tracking-[0.25em] text-white/60">Server Seed Hash</div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/80">
            {serverSeedHash ?? "Awaiting round"}
          </div>
          {serverSeed && (
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.25em] text-white/60">Server Seed</div>
              <div className="rounded-lg border border-amber-300/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                {serverSeed}
              </div>
              <button
                type="button"
                onClick={verifyServerSeed}
                className="rounded-full border border-amber-300/40 px-3 py-1 text-xs uppercase tracking-[0.2em] text-amber-200"
              >
                Verify Hash
              </button>
              {hashStatus !== "idle" && (
                <div className={clsx("text-xs", hashStatus === "valid" ? "text-emerald-300" : "text-red-300")}>
                  {hashStatus === "valid" ? "Hash matches" : "Hash mismatch"}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/60">Roll History</div>
        {sortedHistory.length === 0 ? (
          <div className="text-xs text-white/50">No rolls yet.</div>
        ) : (
          <div className="space-y-2">
            {sortedHistory.map((roll, index) => (
              <div key={roll.nonce} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                <div className="text-xs text-white/70">
                  Nonce {roll.nonce} - Dice {roll.dice.join("-")}
                </div>
                {hasReveal && (
                  <button
                    type="button"
                    onClick={() => verifyRoll(index)}
                    className="rounded-full border border-white/20 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white/70"
                  >
                    Verify
                  </button>
                )}
                {statusMap[index] && (
                  <span
                    className={clsx(
                      "ml-3 text-[10px] uppercase tracking-[0.2em]",
                      statusMap[index] === "valid" ? "text-emerald-300" : "text-red-300",
                    )}
                  >
                    {statusMap[index] === "valid" ? "Valid" : "Invalid"}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
