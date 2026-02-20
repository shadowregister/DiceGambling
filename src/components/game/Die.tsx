"use client";

import { useState } from "react";
import clsx from "clsx";
import { motion } from "framer-motion";
import Image from "next/image";

const EASE_IN_OUT: [number, number, number, number] = [0.42, 0, 0.58, 1];

type DieProps = {
  value: number;
  held?: boolean;
  rolling?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  floatIndex?: number;
};

export function Die({ value, held, rolling, disabled, onToggle, floatIndex = 0 }: DieProps) {
  const [hovered, setHovered] = useState(false);
  const isUnrolled = value === 0;
  const state = held ? "dragging" : hovered ? "hover" : "normal";
  const imageSrc = isUnrolled ? null : `/dice/individual/dice_${value}_${state}.png`;
  const overlaySrc = `/dice/overlays/highlight_overlay_${state}.png`;
  const floatDuration = 6 + (floatIndex % 3) * 0.6;

  return (
    <motion.button
      type="button"
      onClick={disabled ? undefined : onToggle}
      className={clsx(
        "relative flex h-24 w-24 items-center justify-center rounded-3xl border",
        "transition-transform duration-200",
        "shadow-[0_12px_24px_rgba(0,0,0,0.45)]",
        held
          ? "scale-105 border-amber-300/70 bg-black/30"
          : "border-white/10 bg-black/20",
        disabled && "cursor-default opacity-60",
      )}
      aria-pressed={held}
      animate={{
        y: rolling ? 0 : [0, -3, 0, 2, 0],
        rotate: rolling && !held ? [0, 12, -8, 0] : 0,
        scale: rolling && !held ? [1, 1.06, 0.98, 1] : held ? 1.06 : 1,
      }}
      transition={{
        y: { duration: floatDuration, repeat: Infinity, ease: EASE_IN_OUT, delay: floatIndex * 0.15 },
        rotate: { duration: 0.35, ease: EASE_IN_OUT },
        scale: { duration: 0.35, ease: EASE_IN_OUT },
      }}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
    >
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt={`Dice ${value}`}
          width={88}
          height={88}
          unoptimized
          className="pixelated select-none"
        />
      ) : (
        <div className="flex h-[88px] w-[88px] items-center justify-center text-2xl text-white/20">?</div>
      )}
      <Image
        src={overlaySrc}
        alt=""
        width={96}
        height={96}
        aria-hidden
        className={clsx(
          "pointer-events-none absolute opacity-70 pixelated",
          held ? "opacity-100" : hovered ? "opacity-80" : "opacity-40",
        )}
      />
      {held && (
        <span className="absolute -bottom-5 text-[10px] uppercase tracking-[0.2em] text-amber-800">
          Hold
        </span>
      )}
    </motion.button>
  );
}
