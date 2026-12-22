"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { POP_SPRING } from "@/lib/springs";
import { Button } from "@/components/ui/button";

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
    <AnimatePresence initial={false}>
      {visible && !inSplitView && (
        <m.div
          initial={{ scale: 0, y: 16 }}
          animate={{ scale: 1, y: 0, transition: POP_SPRING }}
          exit={{ scale: 0, transition: { duration: 0.12 } }}
          className="fixed bottom-20 right-4 z-20 sm:right-6"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="กลับขึ้นด้านบน"
            title="กลับขึ้นด้านบน"
            onClick={scrollToTop}
            className="bg-background"
          >
            <ArrowUp aria-hidden="true" />
          </Button>
        </m.div>
      )}
    </AnimatePresence>
  );
}
