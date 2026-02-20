"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { DEFAULT_PAYOUTS } from "@/lib/game/payouts";
import { evaluateHand } from "@/lib/game/evaluation";
import type { RoundPublic, RoundResult } from "@/lib/game/types";
import { Die } from "./Die";
import { PayoutTable } from "./PayoutTable";
import { ProvablyFairPanel, type RollHistoryItem } from "./ProvablyFairPanel";
import { WaveText } from "@/components/ui/WaveText";
import { BalanceDisplay } from "@/components/ui/BalanceDisplay";
import { WinEffect } from "./WinEffect";

const INITIAL_BALANCE = 1000;
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const pageVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};

const stagger = {
  show: { transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
};

/* ---------- die pop-in variant ---------- */
const diePopIn = {
  hidden: { opacity: 0, scale: 0 },
  show: (index: number) => ({
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 18,
      delay: index * 0.07,
    },
  }),
  exit: {
    opacity: 0,
    scale: 0,
    transition: { duration: 0.15, ease: EASE_OUT },
  },
};

/* ---------- phase crossfade wrapper ---------- */
const phaseVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.25, ease: EASE_OUT },
  },
};

function generateClientSeed() {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  return Math.random().toString(16).slice(2);
}

export function DiceGame() {
  const [balance, setBalance] = useState(INITIAL_BALANCE);
  const [bet, setBet] = useState(25);
  const [round, setRound] = useState<RoundPublic | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [rolling, setRolling] = useState(false);
  const [uiDice, setUiDice] = useState<number[] | null>(null);
  const [gamePhase, setGamePhase] = useState<"betting" | "playing" | "result">("betting");
  const [clientSeed, setClientSeed] = useState("");
  const [rollHistory, setRollHistory] = useState<RollHistoryItem[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [stats, setStats] = useState({ gamesPlayed: 0, totalWagered: 0, totalWon: 0 });
  const [fairModalOpen, setFairModalOpen] = useState(false);
  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setClientSeed(generateClientSeed());
    return () => {
      if (rollTimerRef.current) {
        window.clearInterval(rollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setBet((value) => Math.max(1, Math.min(balance, value)));
  }, [balance]);

  const currentEval = useMemo(
    () => (round ? evaluateHand(round.dice, DEFAULT_PAYOUTS) : null),
    [round],
  );

  const playerEdge = stats.totalWagered > 0
    ? ((stats.totalWon - stats.totalWagered) / stats.totalWagered) * 100
    : 0;

  const canPlay = bet > 0 && bet <= balance;
  const activeSeed = gamePhase === "betting" ? clientSeed : round?.clientSeed ?? result?.clientSeed ?? clientSeed;
  const netWin = result ? result.winnings - result.bet : 0;

  const animateToDice = async (finalDice: number[], holdMask: boolean[]) => {
    if (rollTimerRef.current) {
      window.clearInterval(rollTimerRef.current);
    }

    const duration = 500;
    const interval = 60;
    const start = Date.now();

    return new Promise<void>((resolve) => {
      rollTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - start;
        if (elapsed >= duration) {
          if (rollTimerRef.current) {
            window.clearInterval(rollTimerRef.current);
            rollTimerRef.current = null;
          }
          setUiDice((prev) =>
            (prev ?? [1, 1, 1, 1, 1]).map((value, index) => (holdMask[index] ? value : finalDice[index])),
          );
          resolve();
          return;
        }

        setUiDice((prev) =>
          (prev ?? [1, 1, 1, 1, 1]).map((value, index) =>
            holdMask[index] ? value : Math.floor(Math.random() * 6) + 1,
          ),
        );
      }, interval);
    });
  };

  const placeBet = async () => {
    if (!canPlay) return;
    setStatusMessage(null);
    setRolling(true);

    try {
      const response = await fetch("/api/round/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bet, clientSeed }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setStatusMessage(payload.error ?? "Unable to start round.");
        return;
      }

      setBalance((value) => value - bet);
      setStats((prev) => ({
        ...prev,
        gamesPlayed: prev.gamesPlayed + 1,
        totalWagered: prev.totalWagered + bet,
      }));

      setRound(payload);
      setResult(null);
      setHeld([false, false, false, false, false]);
      setGamePhase("playing");
      setRollHistory([
        { nonce: payload.nonce, dice: payload.dice, heldMask: [false, false, false, false, false] },
      ]);
      await animateToDice(payload.dice, [false, false, false, false, false]);
    } catch {
      setStatusMessage("Network error. Try again.");
    } finally {
      setRolling(false);
    }
  };

  const reroll = async () => {
    if (!round || rolling || round.rerollsLeft <= 0) return;
    setStatusMessage(null);
    setRolling(true);

    try {
      const response = await fetch("/api/round/reroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundToken: round.roundToken, held }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setStatusMessage(payload.error ?? "Unable to reroll.");
        return;
      }

      setRound(payload);
      setRollHistory((prev) => [
        ...prev,
        { nonce: payload.nonce, dice: payload.dice, heldMask: [...held] },
      ]);
      await animateToDice(payload.dice, held);
    } catch {
      setStatusMessage("Network error. Try again.");
    } finally {
      setRolling(false);
    }
  };

  const stand = async () => {
    if (!round || rolling) return;
    setStatusMessage(null);
    setRolling(true);

    try {
      const response = await fetch("/api/round/stand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundToken: round.roundToken }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setStatusMessage(payload.error ?? "Unable to stand.");
        return;
      }

      setResult(payload);
      setBalance((value) => value + payload.winnings);
      setStats((prev) => ({ ...prev, totalWon: prev.totalWon + payload.winnings }));
      setGamePhase("result");
    } catch {
      setStatusMessage("Network error. Try again.");
    } finally {
      setRolling(false);
    }
  };

  const resetBankroll = () => {
    setBalance(INITIAL_BALANCE);
    setStats({ gamesPlayed: 0, totalWagered: 0, totalWon: 0 });
    setGamePhase("betting");
    setRound(null);
    setResult(null);
    setHeld([false, false, false, false, false]);
    setRollHistory([]);
    setUiDice(null);
  };

  /* ---------- percentage bet helpers ---------- */
  const setPercentBet = (percent: number) => {
    const amount = Math.max(1, Math.round(balance * (percent / 100)));
    setBet(Math.min(balance, amount));
  };

  /* ========================================================= */
  /*  RENDER                                                    */
  /* ========================================================= */

  return (
    <motion.div
      className="min-h-screen bg-casino px-6 py-10 text-white"
      variants={pageVariants}
      initial="hidden"
      animate="show"
    >
      <motion.div className="mx-auto flex w-full max-w-6xl flex-col gap-8" variants={stagger}>
        {/* ---------- shared header + balance ---------- */}
        <motion.header
          className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between"
          variants={fadeUp}
        >
          <div>
            <WaveText
              text="Dice Royale"
              className="text-sm uppercase tracking-[0.45em] text-amber-300"
              amplitude={1.5}
            />
            <h1 className="font-title text-4xl text-white md:text-5xl">The Dice Lounge</h1>
            <p className="mt-2 max-w-xl text-sm text-white/60">
              Roll five dice and chase the best hand. Hold what you like, reroll the rest. You get two rerolls per round. Higher hands pay more.
            </p>
          </div>
          <div className="flex items-center gap-5">
            <div className="flex gap-6 text-center text-xs">
              <div>
                <div className="text-lg font-semibold text-white">{stats.gamesPlayed}</div>
                <div className="uppercase tracking-wider text-white/50">Games</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-white">${stats.totalWagered.toFixed(2)}</div>
                <div className="uppercase tracking-wider text-white/50">Wagered</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-white">${stats.totalWon.toFixed(2)}</div>
                <div className="uppercase tracking-wider text-white/50">Won</div>
              </div>
            </div>
            <div className="h-12 w-px bg-white/10" />
            <div className="rounded-2xl border border-white/10 bg-black/30 px-5 py-3">
              <BalanceDisplay value={balance} />
            </div>
          </div>
        </motion.header>

        {/* ========== PHASE-BASED CONTENT ========== */}
        <AnimatePresence mode="wait">
          {/* ---------- BETTING PHASE ---------- */}
          {gamePhase === "betting" && (
            <motion.div
              key="betting-phase"
              variants={phaseVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              className="flex flex-col items-center gap-8"
            >
              {/* bankroll empty banner */}
              {balance <= 0 && (
                <motion.div
                  className="w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
                  variants={fadeUp}
                >
                  <div className="text-sm text-white/70">Bankroll empty.</div>
                  <button
                    type="button"
                    onClick={resetBankroll}
                    className="btn-juice mt-3 rounded-full border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.3em] text-white"
                  >
                    Reset Bankroll
                  </button>
                </motion.div>
              )}

              {/* ---------- main bet card ---------- */}
              <motion.div
                className="w-full max-w-lg rounded-3xl border border-white/10 bg-black/40 p-8 shadow-[0_20px_40px_rgba(0,0,0,0.35)]"
                variants={fadeUp}
              >
                <div className="mb-6 text-center text-xs uppercase tracking-[0.3em] text-white/50">
                  Place Your Bet
                </div>

                {/* large bet amount display */}
                <div className="mb-6 text-center">
                  <div className="text-5xl font-semibold text-amber-200">${bet}</div>
                </div>

                {/* bet input + -10 / +10 */}
                <div className="mb-4 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setBet((value) => Math.max(1, value - 10))}
                    className="btn-juice rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70"
                  >
                    -10
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={balance}
                    value={bet}
                    onChange={(event) =>
                      setBet(Math.max(1, Math.min(balance, Number(event.target.value) || 1)))
                    }
                    className="w-28 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-center text-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setBet((value) => Math.min(balance, value + 10))}
                    className="btn-juice rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70"
                  >
                    +10
                  </button>
                </div>

                {/* percentage bet buttons */}
                <div className="mb-6 flex items-center justify-center gap-2">
                  {[10, 25, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setPercentBet(pct)}
                      className="btn-juice rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 transition-colors hover:border-amber-300/40 hover:text-amber-200"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>

                {/* deal button */}
                <motion.button
                  type="button"
                  onClick={placeBet}
                  disabled={!canPlay || rolling}
                  className={clsx(
                    "btn-juice w-full rounded-full py-4 text-lg uppercase tracking-[0.35em] transition-shadow",
                    canPlay
                      ? "bg-amber-400 text-black shadow-[0_10px_20px_rgba(251,191,36,0.45)] hover:shadow-[0_14px_28px_rgba(251,191,36,0.55)]"
                      : "bg-white/10 text-white/40",
                  )}
                  whileTap={canPlay ? { scale: 0.97 } : undefined}
                >
                  {rolling ? "Dealing..." : "Deal"}
                </motion.button>

                {/* status / error message */}
                <AnimatePresence>
                  {statusMessage && (
                    <motion.div
                      className="mt-4 rounded-lg border border-red-400/40 bg-red-400/10 px-3 py-2 text-sm text-red-200"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                    >
                      {statusMessage}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* ---------- payout table ---------- */}
              <motion.div className="w-full max-w-lg" variants={fadeUp}>
                <PayoutTable />
              </motion.div>

            </motion.div>
          )}

          {/* ---------- PLAYING / RESULT PHASE ---------- */}
          {(gamePhase === "playing" || gamePhase === "result") && (
            <motion.section
              key="play-phase"
              className="grid gap-6 lg:grid-cols-[1.7fr_1fr]"
              variants={phaseVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
              {/* ===== left column ===== */}
              <motion.div className="space-y-6" variants={stagger} initial="hidden" animate="show">
                <motion.div
                  className="rounded-3xl border border-white/10 bg-black/40 p-6 shadow-[0_20px_40px_rgba(0,0,0,0.35)]"
                  variants={fadeUp}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs uppercase tracking-[0.3em] text-white/50">Round Desk</div>
                    {round && (
                      <div className="text-xs text-white/60">Rerolls left: {round.rerollsLeft}</div>
                    )}
                  </div>

                  {/* ---------- dice with pop-in animation ---------- */}
                  <div className="mt-6 flex flex-wrap justify-center gap-4">
                    <AnimatePresence>
                      {uiDice &&
                        uiDice.map((value, index) => (
                          <motion.div
                            key={`die-${index}`}
                            custom={index}
                            variants={diePopIn}
                            initial="hidden"
                            animate="show"
                            exit="exit"
                          >
                            <Die
                              value={value}
                              held={held[index]}
                              rolling={rolling}
                              disabled={gamePhase !== "playing"}
                              floatIndex={index}
                              onToggle={() =>
                                setHeld((prev) => {
                                  if (rolling) {
                                    return prev;
                                  }
                                  return prev.map((flag, idx) => (idx === index ? !flag : flag));
                                })
                              }
                            />
                          </motion.div>
                        ))}
                    </AnimatePresence>
                  </div>

                  {/* current hand evaluation */}
                  <motion.div
                    className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
                    variants={fadeUp}
                  >
                    <div className="text-sm uppercase tracking-[0.3em] text-white/50">Current Hand</div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentEval ? currentEval.key : "await"}
                        className="mt-2 text-2xl font-semibold text-white"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                      >
                        {currentEval ? currentEval.name : "Awaiting bet"}
                      </motion.div>
                    </AnimatePresence>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentEval ? `mult-${currentEval.key}` : "hint"}
                        className="mt-1 text-sm text-amber-200"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {currentEval ? `${currentEval.multiplier.toFixed(1)}x payout multiplier` : "Place a bet to roll."}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>

                  {/* action buttons: reroll / stand / result */}
                  <motion.div
                    className="mt-6 flex flex-wrap items-center justify-between gap-4"
                    variants={fadeUp}
                  >
                    {/* bet display (read-only during play) */}
                    <div className="flex items-center gap-4">
                      <div>
                        <div className="text-xs uppercase tracking-[0.3em] text-white/50">Bet</div>
                        <input
                          type="number"
                          min={1}
                          max={balance}
                          value={bet}
                          onChange={(event) =>
                            setBet(Math.max(1, Math.min(balance, Number(event.target.value) || 1)))
                          }
                          disabled
                          className="mt-2 w-24 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-lg text-white"
                        />
                      </div>
                    </div>

                    <AnimatePresence mode="wait">
                      {gamePhase === "playing" && (
                        <motion.div
                          key="playing"
                          className="flex gap-3"
                          variants={fadeUp}
                          initial="hidden"
                          animate="show"
                          exit={{ opacity: 0, y: -8 }}
                        >
                          <button
                            type="button"
                            onClick={reroll}
                            disabled={round?.rerollsLeft === 0 || rolling}
                            className="btn-juice rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs uppercase tracking-[0.3em] text-white"
                          >
                            Reroll
                          </button>
                          <button
                            type="button"
                            onClick={stand}
                            disabled={rolling}
                            className="btn-juice rounded-full bg-emerald-400 px-4 py-2 text-xs uppercase tracking-[0.3em] text-black"
                          >
                            Stand
                          </button>
                        </motion.div>
                      )}

                      {gamePhase === "result" && result && (
                        <motion.div
                          key="result"
                          className="flex flex-col items-end gap-2"
                          variants={fadeUp}
                          initial="hidden"
                          animate="show"
                          exit={{ opacity: 0, y: -8 }}
                        >
                          <div className="text-sm uppercase tracking-[0.3em] text-white/60">Result</div>
                          <div className="text-2xl font-semibold text-white">{result.payout.name}</div>
                          <div className={clsx("text-sm", result.winnings >= result.bet ? "text-emerald-300" : "text-red-400")}>
                            {result.winnings >= result.bet
                              ? `Win +$${(result.winnings - result.bet).toFixed(2)}`
                              : `Loss $${(result.winnings - result.bet).toFixed(2)}`}
                          </div>
                          <button
                            type="button"
                            onClick={() => setGamePhase("betting")}
                            className="btn-juice rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs uppercase tracking-[0.3em] text-white"
                          >
                            Play Again
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>

                  {/* status / error message */}
                  <AnimatePresence>
                    {statusMessage && (
                      <motion.div
                        className="mt-4 rounded-lg border border-red-400/40 bg-red-400/10 px-3 py-2 text-sm text-red-200"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                      >
                        {statusMessage}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>

                {/* bankroll empty */}
                {balance <= 0 && (
                  <motion.div
                    className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center"
                    variants={fadeUp}
                  >
                    <div className="text-sm text-white/70">Bankroll empty.</div>
                    <button
                      type="button"
                      onClick={resetBankroll}
                      className="btn-juice mt-3 rounded-full border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.3em] text-white"
                    >
                      Reset Bankroll
                    </button>
                  </motion.div>
                )}

              </motion.div>

              {/* ===== right column ===== */}
              <motion.div className="space-y-6" variants={stagger} initial="hidden" animate="show">
                <AnimatePresence>
                  {result && netWin > 0 && (
                    <WinEffect key={result.id} amount={netWin} />
                  )}
                </AnimatePresence>

                <motion.div variants={fadeUp}>
                  <PayoutTable />
                </motion.div>
              </motion.div>
            </motion.section>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ========== FLOATING PROVABLY FAIR BUTTON ========== */}
      <motion.button
        type="button"
        onClick={() => setFairModalOpen(true)}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-[11px] text-white backdrop-blur-sm transition-all hover:border-amber-300/30 hover:text-amber-200"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8, duration: 0.4 }}
        whileTap={{ scale: 0.95 }}
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white/30 text-[9px] font-semibold text-white">?</span>
        Provably Fair
      </motion.button>

      {/* ========== PROVABLY FAIR MODAL ========== */}
      <AnimatePresence>
        {fairModalOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {/* backdrop */}
            <motion.div
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setFairModalOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            {/* modal content */}
            <motion.div
              className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/10 bg-[#0a0d14] p-6 shadow-[0_30px_60px_rgba(0,0,0,0.5)]"
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.35em] text-amber-300">Provably Fair</div>
                <button
                  type="button"
                  onClick={() => setFairModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-sm text-white/50 transition-colors hover:border-white/30 hover:text-white"
                >
                  &times;
                </button>
              </div>
              <ProvablyFairPanel
                clientSeed={activeSeed}
                onClientSeedChange={setClientSeed}
                canEditSeed={gamePhase === "betting"}
                serverSeedHash={round?.serverSeedHash ?? result?.serverSeedHash ?? null}
                serverSeed={result?.serverSeed ?? null}
                rollHistory={rollHistory}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
