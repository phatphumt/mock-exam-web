import { animate } from "motion/mini";
import { spring } from "motion";
import { PRESS_SPRING } from "./springs";

/**
 * Every element with data-press="0.9" squashes to that scale while held and springs back.
 * One set of listeners serves the page: an exam can show 1,500 buttons, and an animated
 * component for each made answering slow.
 */
export function installPressSpring(): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let held: HTMLElement | null = null;

  const scaleTo = (el: HTMLElement, scale: number) =>
    animate(el, { transform: `scale(${scale})` }, { ...PRESS_SPRING, type: spring });

  const press = (target: EventTarget | null) => {
    if (held || reduced.matches || !(target instanceof Element)) return;
    const el = target.closest<HTMLElement>("[data-press]");
    if (!el || el.matches(":disabled")) return;
    held = el;
    scaleTo(el, Number(el.dataset.press));
  };
  const release = () => {
    if (!held) return;
    const el = held;
    held = null;
    scaleTo(el, 1);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.isPrimary && e.button === 0) press(e.target);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.repeat && (e.key === "Enter" || e.key === " ")) press(e.target);
  };

  const listeners = new AbortController();
  const options = { capture: true, passive: true, signal: listeners.signal };
  window.addEventListener("pointerdown", onPointerDown, options);
  window.addEventListener("keydown", onKeyDown, options);
  for (const type of ["pointerup", "pointercancel", "dragend", "keyup", "blur"]) {
    window.addEventListener(type, release, options);
  }
  return () => listeners.abort();
}
