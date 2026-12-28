"use client";

import { MotionConfig } from "motion/react";

/**
 * Global Motion configuration respecting user reduced-motion preferences.
 */
export function MotionProvider({ children }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </MotionConfig>
  );
}
