"use client";

import React, { useEffect } from "react";
import { LazyMotion, MotionConfig } from "motion/react";
import { installPressSpring } from "@/lib/press-spring";

const loadFeatures = () => import("@/lib/motion-features").then((mod) => mod.default);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  useEffect(installPressSpring, []);

  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
