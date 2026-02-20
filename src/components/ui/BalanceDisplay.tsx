"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CountUpText } from "./CountUpText";

type BalanceDisplayProps = {
  value: number;
};

type DeltaFlash = {
  id: number;
  amount: number;
};

let flashId = 0;

export function BalanceDisplay({ value }: BalanceDisplayProps) {
  const prevRef = useRef(value);
  const [flash, setFlash] = useState<"none" | "win" | "loss">("none");
  const [deltas, setDeltas] = useState<DeltaFlash[]>([]);

  useEffect(() => {
    const prev = prevRef.current;
    const diff = value - prev;
    prevRef.current = value;

    if (diff === 0) return;

    const type = diff > 0 ? "win" : "loss";
    setFlash(type);

    flashId += 1;
    const newDelta: DeltaFlash = { id: flashId, amount: diff };
    setDeltas((d) => [...d, newDelta]);

    const timer = setTimeout(() => setFlash("none"), 800);
    const removeTimer = setTimeout(() => {
      setDeltas((d) => d.filter((item) => item.id !== newDelta.id));
    }, 1200);

    return () => {
      clearTimeout(timer);
      clearTimeout(removeTimer);
    };
  }, [value]);

  return (
    <div className="relative">
      <div className="text-xs uppercase tracking-[0.3em] text-white/50">Balance</div>
      <div
        className="text-2xl font-semibold transition-colors duration-500"
        style={{
          color:
            flash === "win"
              ? "#6ee7b7"
              : flash === "loss"
                ? "#f87171"
                : "#6ee7b7",
        }}
      >
        $<CountUpText value={value} duration={600} />
      </div>

      {/* floating delta indicators */}
      <AnimatePresence>
        {deltas.map((delta) => (
          <motion.div
            key={delta.id}
            className={`absolute -right-2 top-0 text-sm font-semibold ${delta.amount > 0 ? "text-emerald-400" : "text-red-400"}`}
            initial={{ opacity: 1, y: 0, x: 0 }}
            animate={{ opacity: 0, y: -30 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1, ease: "easeOut" }}
          >
            {delta.amount > 0 ? "+" : ""}${delta.amount.toFixed(0)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
