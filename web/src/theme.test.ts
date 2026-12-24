import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, currentTheme, savedTheme, toggleTheme } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    document.head.innerHTML = `<meta name="theme-color" content="#0b0920">`;
  });

  it("is dark by default", () => {
    expect(savedTheme()).toBe("dark");
    applyTheme(savedTheme());
    expect(currentTheme()).toBe("dark");
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("switches to light and back, and remembers the choice", () => {
    expect(toggleTheme()).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.querySelector("meta[name=theme-color]")!.getAttribute("content")).toBe("#fbf6ec");
    expect(savedTheme()).toBe("light");
    expect(toggleTheme()).toBe("dark");
    expect(savedTheme()).toBe("dark");
    expect(document.querySelector("meta[name=theme-color]")!.getAttribute("content")).toBe("#0b0920");
  });
});
