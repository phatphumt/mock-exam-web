/** Screens at least this wide open exams with PDFs beside the answer sheet */
export const SPLIT_MIN_WIDTH = 768;

const PREFS_STORAGE_KEY = "phatphummock888_prefs";

export interface StoredUiPrefs {
  preferredMode?: "split" | "full";
  checkerWidth?: number;
}

export function readUiPrefs(): StoredUiPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as StoredUiPrefs;
  } catch {
    // ignore
  }
  return {};
}

export function writeUiPrefs(patch: Partial<StoredUiPrefs>) {
  try {
    localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ ...readUiPrefs(), ...patch })
    );
  } catch {
    // ignore
  }
}

/** Runs before first paint. Marks devices that will open in PDF view; see globals.css. */
export const VIEW_INIT_SCRIPT = `(function(){var m;try{m=JSON.parse(localStorage.getItem("${PREFS_STORAGE_KEY}")||"{}").preferredMode}catch(e){}if(m?m==="split":innerWidth>=${SPLIT_MIN_WIDTH})document.documentElement.dataset.opensSplit=""})()`;
