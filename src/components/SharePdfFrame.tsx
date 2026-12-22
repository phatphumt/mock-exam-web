"use client";

import { useEffect, useState } from "react";

/**
 * The exam PDF on the share page, on wide screens only. Phones get an "open" button
 * instead, so the frame is never created there and the PDF isn't downloaded for nothing.
 */
export function SharePdfFrame({ src, title }: { src: string; title: string }) {
  const [wide, setWide] = useState(false);

  useEffect(() => {
    // Matches Tailwind's md breakpoint, used by the rest of the share page
    const media = window.matchMedia("(min-width: 48rem)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className="hidden min-h-0 w-full flex-1 border-t border-border bg-muted md:block">
      {wide && <iframe src={src} title={title} className="h-full w-full border-0" />}
    </div>
  );
}
