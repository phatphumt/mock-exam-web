"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SPRING_SNAPPY } from "./MotionPrimitives";

export function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);
  const [inSplitView, setInSplitView] = useState(false);

  useEffect(() => {
    const syncSplit = () => {
      setInSplitView(document.body.dataset.splitView === "true");
    };
    syncSplit();
    const observer = new MutationObserver(syncSplit);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-split-view"],
    });

    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <AnimatePresence>
      {visible && !inSplitView && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.9 }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={SPRING_SNAPPY}
          className="fixed bottom-20 right-4 z-40 sm:right-6"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Jump to top"
            title="กลับขึ้นด้านบน"
            onClick={scrollToTop}
            className="h-10 w-10 rounded-xl bg-card/95 text-muted-foreground shadow-md backdrop-blur-sm hover:border-primary hover:text-primary"
          >
            <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
