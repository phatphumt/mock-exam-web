import type { Metadata } from "next";
import { PinLock } from "@/components/PinLock";

export const metadata: Metadata = {
  title: "phatphummock888",
  robots: { index: false },
};

/** Shown by the middleware in place of any page until the PIN is entered */
export default function UnlockPage() {
  return (
    <main id="main-content" className="min-h-dvh overflow-hidden">
      <p
        aria-hidden="true"
        className="display mx-auto max-w-[1040px] px-4 pt-20 text-[clamp(1.75rem,9vw,6rem)] leading-none tracking-[-0.045em] sm:px-8"
      >
        phatphummock888
      </p>
      <div className="fixed inset-0 grid place-items-center bg-black/50 p-4">
        <PinLock />
      </div>
    </main>
  );
}
