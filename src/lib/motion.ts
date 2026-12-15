import type { Transition } from "framer-motion";

// Erfan's requested feel: fast at the start, slow through the middle,
// fast again at the end. The steep end slopes (0.85 / 0.15) launch and
// land quickly, while the shallow middle slope lets the movement glide
// slowly between them. This is intentionally not ease-in-out
// (slow-fast-slow), and it has no overshoot or bounce.
export const FAST_SLOW_FAST_EASE: [number, number, number, number] = [
  0.15, 0.85, 0.85, 0.15,
];

export const PILL_TRANSITION: Transition = {
  type: "tween",
  duration: 0.42,
  ease: FAST_SLOW_FAST_EASE,
};

// Keep the mobile sheet open long enough for the pill to finish sliding.
export const PILL_DURATION_MS = 420;
