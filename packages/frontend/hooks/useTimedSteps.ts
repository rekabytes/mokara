"use client";

import { useEffect, useState } from "react";

/** Counts from 0 to `total` on a timer, for demos that reveal one part at a time.
 *  Readers who ask for reduced motion get the finished state straight away. */
export function useTimedSteps(
  total: number,
  { first, gap }: { first: number; gap: number },
  autoplay = true
) {
  const [run, setRun] = useState(autoplay ? 1 : 0);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!run) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = calm
      ? [setTimeout(() => setStep(total), 0)]
      : Array.from({ length: total }, (_, index) =>
          setTimeout(() => setStep(index + 1), first + index * gap)
        );
    return () => timers.forEach(clearTimeout);
  }, [run, total, first, gap]);

  return {
    step,
    started: run > 0,
    play() {
      setStep(0);
      setRun((value) => value + 1);
    },
    reset() {
      setStep(0);
      setRun(0);
    },
  };
}
