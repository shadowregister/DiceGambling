"use client";

import { motion } from "framer-motion";
import clsx from "clsx";

const EASE_IN_OUT: [number, number, number, number] = [0.42, 0, 0.58, 1];

type WaveTextProps = {
  text: string;
  className?: string;
  amplitude?: number;
  duration?: number;
  delayStep?: number;
};

export function WaveText({
  text,
  className,
  amplitude = 2,
  duration = 8,
  delayStep = 0.08,
}: WaveTextProps) {
  const chars = Array.from(text);

  return (
    <span className={clsx("inline-flex", className)} aria-label={text}>
      {chars.map((char, index) => (
        <motion.span
          key={`${char}-${index}`}
          aria-hidden="true"
          className="inline-block"
          animate={{ y: [0, -amplitude, 0, amplitude * 0.6, 0] }}
          transition={{
            duration,
            repeat: Infinity,
            ease: EASE_IN_OUT,
            delay: index * delayStep,
          }}
        >
          {char === " " ? "\u00A0" : char}
        </motion.span>
      ))}
    </span>
  );
}
