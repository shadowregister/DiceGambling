import { DEFAULT_PAYOUTS, HAND_ORDER } from "@/lib/game/payouts";

const LABELS: Record<string, string> = {
  largeStraight: "Large Straight (1-2-3-4-5 or 2-3-4-5-6)",
  fiveOfAKind: "Five of a Kind",
  fourOfAKind: "Four of a Kind",
  fullHouse: "Full House",
  threeOfAKind: "Three of a Kind",
  nothing: "Pair / Two Pair / Nothing",
};

const ROW_STYLES: Record<string, string> = {
  largeStraight: "bg-gradient-to-r from-amber-500/20 to-amber-500/5",
  fiveOfAKind: "bg-white/5",
  fourOfAKind: "bg-white/5",
  fullHouse: "bg-emerald-500/10",
  threeOfAKind: "bg-white/5",
  nothing: "bg-white/5 text-white/50",
};

export function PayoutTable() {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-5 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
      <div className="mb-4 text-sm uppercase tracking-[0.35em] text-amber-300">
        Payout Table
      </div>
      <div className="space-y-2 text-sm">
        {HAND_ORDER.map((key) => {
          const payout = DEFAULT_PAYOUTS[key];
          return (
            <div
              key={key}
              className={`flex items-center justify-between rounded-lg px-3 py-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_16px_rgba(0,0,0,0.25)] ${ROW_STYLES[key]}`}
            >
              <span className="text-white/90">{LABELS[key]}</span>
              <span className="font-semibold text-amber-200">
                {payout.multiplier.toFixed(1)}x
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
