// Dark (neon night) is the default; light (day, Talavera) is a choice that
// this browser remembers. index.html applies a saved choice before painting.
export type Theme = "dark" | "light";
const KEY = "concilia-theme";
const COLOR: Record<Theme, string> = { dark: "#0b0920", light: "#fbf6ec" };

export function savedTheme(): Theme {
  try { return localStorage.getItem(KEY) === "light" ? "light" : "dark"; } catch { return "dark"; }
}

export function applyTheme(t: Theme): void {
  const root = document.documentElement;
  if (t === "light") root.dataset.theme = "light";
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLOR[t]);
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme() === "light" ? "dark" : "light";
  applyTheme(next);
  try { localStorage.setItem(KEY, next); } catch { /* private mode: only for this visit */ }
  return next;
}
