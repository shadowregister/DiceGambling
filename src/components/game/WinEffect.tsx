"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { CountUpText } from "@/components/ui/CountUpText";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const RINGS = Array.from({ length: 12 }, (_, index) => ({
  angle: (index / 12) * Math.PI * 2,
  distance: 28 + (index % 3) * 10,
  delay: index * 0.03,
}));

type WinEffectProps = {
  amount: number;
};

export function WinEffect({ amount }: WinEffectProps) {
  const particles = useMemo(
    () =>
      RINGS.map((item) => ({
        ...item,
        x: Math.cos(item.angle) * item.distance,
        y: Math.sin(item.angle) * item.distance,
      })),
    [],
  );

  return (
    <motion.div
      className="relative mx-auto w-fit rounded-2xl border border-amber-300/40 bg-amber-300/10 px-6 py-4 text-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      <div className="absolute inset-0 -z-10 rounded-2xl bg-amber-400/20 blur-xl" />
      {particles.map((particle, index) => (
        <motion.span
          key={`${particle.angle}-${index}`}
          className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
          initial={{ opacity: 0, scale: 0.6, x: 0, y: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0.6, 1, 0.8], x: particle.x, y: particle.y }}
          transition={{ duration: 0.8, ease: EASE_OUT, delay: particle.delay }}
        />
      ))}
      <div className="text-xs uppercase tracking-[0.4em] text-amber-200">Win</div>
      <div className="mt-1 text-3xl font-semibold text-amber-50 text-glow">
        +$<CountUpText value={amount} />
      </div>
      <div className="mt-1 text-xs text-amber-100/70">Nice hit.</div>
    </motion.div>
  );
}
