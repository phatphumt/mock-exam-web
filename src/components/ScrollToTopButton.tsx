"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { SPRING_SNAPPY } from "./MotionPrimitives";

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          aria-label="Jump to top"
          title="กลับขึ้นด้านบน"
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.9 }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_SNAPPY}
          onClick={scrollToTop}
          className="fixed bottom-20 right-4 z-40 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--paper)]/95 text-[var(--secondary)] shadow-[0_4px_12px_rgba(17,24,39,0.08)] backdrop-blur-sm transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] sm:right-6"
        >
          <ArrowUp className="h-4 w-4" strokeWidth={1.75} />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
