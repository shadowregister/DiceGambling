"use client";

import { useState } from "react";
import clsx from "clsx";
import { DEFAULT_PAYOUTS, HAND_ORDER } from "@/lib/game/payouts";
import type { HandKey } from "@/lib/game/types";

const DEFAULT_SIMULATIONS = 20000;

const LABELS: Record<HandKey, string> = {
  largeStraight: "Large Straight",
  fiveOfAKind: "Five of a Kind",
  fourOfAKind: "Four of a Kind",
  fullHouse: "Full House",
  threeOfAKind: "Three of a Kind",
  nothing: "Nothing",
};

type AnalysisResponse = {
  analysis: {
    rtp: number;
    houseEdge: number;
    evaluatedStates: number;
  };
  recommendation: {
    value: number;
    bestHoldMask: boolean[];
  } | null;
  simulation: {
    simulatedRtp: number;
    probabilities: Record<HandKey, number>;
  };
};

function toEditablePayouts() {
  return HAND_ORDER.reduce((acc, key) => {
    acc[key] = {
      name: DEFAULT_PAYOUTS[key].name,
      multiplier: DEFAULT_PAYOUTS[key].multiplier,
    };
    return acc;
  }, {} as Record<HandKey, { name: string; multiplier: number }>);
}

export function AdminDashboard() {
  const [payouts, setPayouts] = useState(toEditablePayouts());
  const [sampleDice, setSampleDice] = useState<number[]>([1, 2, 3, 4, 5]);
  const [rerollsLeft, setRerollsLeft] = useState(2);
  const [simulations, setSimulations] = useState(DEFAULT_SIMULATIONS);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payouts,
          sampleDice,
          rerollsLeft,
          simulations,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to run analysis.");
        return;
      }

      setAnalysis(payload);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  const holdRecommendation = analysis?.recommendation?.bestHoldMask
    ?.map((held, index) => (held ? index + 1 : null))
    .filter((value) => value !== null)
    .join(", ");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
        <div className="text-xs uppercase tracking-[0.35em] text-white/60">Payout Configuration</div>
        <div className="mt-4 grid gap-3">
          {HAND_ORDER.map((key) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <div className="text-sm text-white/80">{LABELS[key]}</div>
              <input
                type="number"
                step="0.1"
                value={payouts[key].multiplier}
                onChange={(event) =>
                  setPayouts((prev) => ({
                    ...prev,
                    [key]: { ...prev[key], multiplier: Number(event.target.value) },
                  }))
                }
                className="w-24 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-right text-sm text-white"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
        <div className="text-xs uppercase tracking-[0.35em] text-white/60">Markov Strategy Analyzer</div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <div className="text-xs text-white/50">Sample Dice</div>
            <div className="mt-2 flex gap-2">
              {sampleDice.map((value, index) => (
                <input
                  key={index}
                  type="number"
                  min={1}
                  max={6}
                  value={value}
                  onChange={(event) =>
                    setSampleDice((prev) =>
                      prev.map((die, idx) => (idx === index ? Number(event.target.value) : die)),
                    )
                  }
                  className="w-12 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-center text-sm text-white"
                />
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-white/50">Rerolls Remaining</div>
            <input
              type="number"
              min={0}
              max={2}
              value={rerollsLeft}
              onChange={(event) => setRerollsLeft(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-sm text-white"
            />
            <div className="mt-3 text-xs text-white/50">Simulation Count</div>
            <input
              type="number"
              min={1000}
              max={200000}
              value={simulations}
              onChange={(event) => setSimulations(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-sm text-white"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={runAnalysis}
          disabled={loading}
          className={clsx(
            "mt-5 rounded-full px-5 py-2 text-xs uppercase tracking-[0.3em]",
            loading ? "bg-white/10 text-white/40" : "bg-amber-400 text-black",
          )}
        >
          {loading ? "Running" : "Run Analysis"}
        </button>
        {error && <div className="mt-3 text-xs text-red-300">{error}</div>}
      </div>

      {analysis && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
            <div className="text-xs uppercase tracking-[0.35em] text-white/60">Exact RTP</div>
            <div className="mt-4 text-3xl font-semibold text-white">
              {(analysis.analysis.rtp * 100).toFixed(2)}%
            </div>
            <div className="mt-2 text-sm text-white/60">
              House edge {(analysis.analysis.houseEdge * 100).toFixed(2)}% based on optimal play.
            </div>
            {analysis.analysis.houseEdge <= 0 && (
              <div className="mt-3 rounded-lg border border-red-400/40 bg-red-400/10 px-3 py-2 text-xs text-red-200">
                Warning: House edge is not positive. Adjust payouts to restore profitability.
              </div>
            )}
            <div className="mt-4 text-xs text-white/50">
              Evaluated states: {analysis.analysis.evaluatedStates}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
            <div className="text-xs uppercase tracking-[0.35em] text-white/60">Simulation RTP</div>
            <div className="mt-4 text-3xl font-semibold text-white">
              {(analysis.simulation.simulatedRtp * 100).toFixed(2)}%
            </div>
            <div className="mt-2 text-sm text-white/60">
              Monte Carlo estimate at {simulations.toLocaleString()} games.
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/30 p-6 lg:col-span-2">
            <div className="text-xs uppercase tracking-[0.35em] text-white/60">Hand Probabilities</div>
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {HAND_ORDER.map((key) => (
                <div key={key} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                  <span className="text-sm text-white/70">{LABELS[key]}</span>
                  <span className="text-sm text-white">{(analysis.simulation.probabilities[key] * 100).toFixed(2)}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/30 p-6 lg:col-span-2">
            <div className="text-xs uppercase tracking-[0.35em] text-white/60">Optimal Hold</div>
            <div className="mt-3 text-sm text-white/70">
              {analysis.recommendation
                ? `Hold dice positions: ${holdRecommendation || "None"} (expected return ${(analysis.recommendation.value * 100).toFixed(2)}%)`
                : "Run analysis with sample dice to get a recommendation."}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
        <div className="text-xs uppercase tracking-[0.35em] text-white/60">Export Config</div>
        <textarea
          className="mt-3 h-40 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70"
          readOnly
          value={JSON.stringify(payouts, null, 2)}
        />
      </div>
    </div>
  );
}
