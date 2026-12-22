/** Springs shared by everything that moves, so the whole site bounces the same way. */

/** Small controls: a press that rebounds past its size once or twice before settling */
export const PRESS_SPRING = { type: "spring", stiffness: 600, damping: 14 } as const;

/** Things that appear: dialogs, the score, the back-to-top button */
export const POP_SPRING = { type: "spring", stiffness: 420, damping: 19 } as const;

/** Panels and bars that grow */
export const GROW_SPRING = { type: "spring", stiffness: 280, damping: 21 } as const;
