import { beforeEach, describe, expect, it } from "vitest";
import { closeGuide, guideSeen, guideState, offerGuide, refreshGuide, setupGuide, STEPS } from "./guide";

const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click();

describe("ajolote guide", () => {
  beforeEach(() => {
    closeGuide();
    localStorage.clear();
    document.body.innerHTML = `
      <button id="connect"></button>
      <form id="new"></form>
      <div class="list"><article class="inv"><span class="badge"></span><div class="actions"></div></article></div>
      <a id="footAudit"></a>`;
  });

  it("asks first, and remembers once answered", () => {
    expect(guideSeen()).toBe(false);
    offerGuide();
    expect(document.querySelector("#guide")?.textContent).toContain("ajolote");
    click("[data-g=no]");
    expect(guideState()).toBe(null);
    expect(document.querySelector("#guide")).toBe(null);
    expect(guideSeen()).toBe(true);
  });

  it("walks through every step and highlights its part of the page", () => {
    offerGuide();
    click("[data-g=yes]");
    const targets = ["#connect", "#new", ".inv .actions", ".inv .badge", "#footAudit"];
    targets.forEach((sel, n) => {
      expect(guideState()).toBe(n);
      expect(document.querySelector(sel)!.classList.contains("guide-focus")).toBe(true);
      expect(document.querySelectorAll(".guide-focus").length).toBe(1);
      click("[data-g=next]");
    });
    expect(guideState()).toBe(null);
    expect(document.querySelectorAll(".guide-focus").length).toBe(0);
    expect(STEPS.length).toBe(targets.length);
  });

  it("goes back, and falls back when a part is missing", () => {
    document.querySelector(".inv")!.remove();
    offerGuide();
    click("[data-g=yes]");
    click("[data-g=next]");
    click("[data-g=next]");
    expect(document.querySelector(".list")!.classList.contains("guide-focus")).toBe(true);
    click("[data-g=back]");
    expect(guideState()).toBe(1);
  });

  it("highlights again after the page is re-rendered", () => {
    offerGuide();
    click("[data-g=yes]");
    document.body.insertAdjacentHTML("afterbegin", "");
    document.querySelector("#connect")!.replaceWith(Object.assign(document.createElement("button"), { id: "connect" }));
    refreshGuide();
    expect(document.querySelector("#connect")!.classList.contains("guide-focus")).toBe(true);
  });

  it("opens from the big ajolote and closes with Escape", () => {
    setupGuide();
    document.body.insertAdjacentHTML("beforeend", `<div class="axo-turn" tabindex="0"></div>`);
    click(".axo-turn");
    expect(guideState()).toBe("offer");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(guideState()).toBe(null);
  });
});

describe("guide panel position", () => {
  const box = (l: number, t: number, r: number, b: number) => () => ({ left: l, top: t, right: r, bottom: b }) as DOMRect;
  it("moves to the other side only when it covers the highlighted part", async () => {
    const { dodge } = await import("./guide");
    const panel = document.createElement("div");
    const target = document.createElement("a");
    panel.getBoundingClientRect = box(900, 660, 1260, 840);
    target.getBoundingClientRect = box(860, 700, 1000, 730);
    dodge(panel, target);
    expect(panel.classList.contains("flip")).toBe(true);
    target.getBoundingClientRect = box(100, 100, 300, 200);
    dodge(panel, target);
    expect(panel.classList.contains("flip")).toBe(false);
  });
});
