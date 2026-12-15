"use client";

import { MotionConfig } from "framer-motion";

export default function MotionProvider({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // reducedMotion="user": transform/layout animations (sliding nav pill,
  // card slide-in) are disabled for prefers-reduced-motion, opacity stays.
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
