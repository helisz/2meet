import type { Transition } from 'framer-motion';

/**
 * Crisp, mechanical easing tuned for the Retro-Futurism / Technical Blueprint aesthetic.
 * Fast settle, zero bouncy overshoot.
 */
export const BLUEPRINT_EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export const BP_FAST: Transition = {
  duration: 0.14,
  ease: BLUEPRINT_EASE,
};

export const BP_NORMAL: Transition = {
  duration: 0.22,
  ease: BLUEPRINT_EASE,
};

export const BP_BAR: Transition = {
  duration: 0.42,
  ease: BLUEPRINT_EASE,
};
