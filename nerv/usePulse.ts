import type { ClockStore } from "@t3tools/client-runtime/clock";
import { useEffect, useRef } from "react";

import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";

const STEP_MS = 250;
const STEPS = 8;

const pulseListeners = new Set<() => void>();
let pulseTimer: ReturnType<typeof setTimeout> | undefined;

const schedulePulse = () => {
  pulseTimer = setTimeout(
    () => {
      for (const listener of pulseListeners) listener();
      if (pulseListeners.size > 0) schedulePulse();
    },
    STEP_MS - (Date.now() % STEP_MS),
  );
};

/**
 * One clock for every light, on the same wall-clock beat as the seconds. A frame costs about the
 * same for one light as for all of them, so lights that change together need far fewer frames.
 */
const pulseClock: ClockStore<number> = {
  getSnapshot: () => Math.floor(Date.now() / STEP_MS) % STEPS,
  subscribe: (listener) => {
    pulseListeners.add(listener);
    if (pulseListeners.size === 1) schedulePulse();
    return () => {
      pulseListeners.delete(listener);
      if (pulseListeners.size === 0) clearTimeout(pulseTimer);
    };
  },
};

/**
 * Ticks `data-pulse` on one element while its work runs, outside React so only its lights redraw.
 * Four steps a second cost a fraction of an endless CSS animation, which redraws every frame.
 */
export function usePulse<Target extends HTMLElement | SVGElement>(running: boolean) {
  const ref = useRef<Target>(null);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscription that advances the lights
  useEffect(() => {
    const target = ref.current;
    if (!running || target === null) return;
    if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const clock = visibleClock(pulseClock, view);
    const unsubscribe = clock.subscribe(() => {
      target.dataset.pulse = String(clock.getSnapshot());
    });
    return () => {
      unsubscribe();
      delete target.dataset.pulse;
    };
  }, [running, view]);
  return ref;
}
