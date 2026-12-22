/**
 * Scrolls to a question. Off-screen questions are laid out at an estimated height
 * (content-visibility in globals.css), which would leave the jump short of its target,
 * so every question takes its real height until the scroll ends.
 */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const root = document.documentElement;
  root.dataset.jumping = "";
  el.scrollIntoView({ behavior: "smooth", block: "start" });

  const done = () => {
    delete root.dataset.jumping;
    clearTimeout(timer);
    document.removeEventListener("scrollend", done, true);
  };
  // Also covers a target that is already in place, where no scrollend fires
  const timer = setTimeout(done, 3000);
  document.addEventListener("scrollend", done, true);
}
