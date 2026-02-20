"use client";

import { useEffect, useRef, useState } from "react";

type CountUpTextProps = {
  value: number;
  duration?: number;
  formatter?: (value: number) => string;
};

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function CountUpText({ value, duration = 700, formatter }: CountUpTextProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const diff = value - from;
    prevRef.current = value;

    if (diff === 0) return;

    let frame = 0;
    let start: number | null = null;

    const tick = (time: number) => {
      if (start === null) {
        start = time;
      }
      const progress = Math.min(1, (time - start) / duration);
      const eased = easeOutCubic(progress);
      setDisplay(from + diff * eased);

      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, duration]);

  const rendered = formatter ? formatter(display) : display.toFixed(2);
  return <span>{rendered}</span>;
}
