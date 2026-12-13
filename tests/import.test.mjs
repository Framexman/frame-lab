import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { JSDOM } from "jsdom";
import React from "react";
test("Folder input saves a historical run, refreshes both views, persists and deduplicates", async () => {
  const dom = new JSDOM("<body></body>", {
    url: "https://example.org/#import",
    pretendToBeVisual: true,
  });
  for (const k of [
    "window",
    "document",
    "localStorage",
    "location",
    "HTMLElement",
    "Element",
    "Node",
    "MutationObserver",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ])
    globalThis[k] = dom.window[k];
  dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({
    width: 500,
    height: 240,
    x: 0,
    y: 0,
    top: 0,
    bottom: 240,
    left: 0,
    right: 500,
  });
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
  Object.defineProperty(
    dom.window.HTMLInputElement.prototype,
    "webkitdirectory",
    { writable: true, value: false },
  );
  const { render, fireEvent, screen, cleanup, waitFor, configure } =
    await import("@testing-library/react");
  configure({ asyncUtilTimeout: 8000 });
  const { default: Dashboard } = await import("../app/dashboard.tsx");
  const draw = () => render(React.createElement(Dashboard));
  const file = new File(
    [
      "Kill #,Timestamp,Bot\r\n1,0.3,Target\r\n2,0.4,Target\r\n\r\nScore:,2298.5\nScenario:,VT Raw Control Novice S5",
    ],
    "VT Raw Control Novice S5 - Challenge - 2025.01.01-11.13.00 Stats.csv",
  );
  async function upload() {
    const picker = await screen.findByLabelText("Choose Stats directory");
    assert.equal(picker.webkitdirectory, true);
    fireEvent.change(picker, { target: { files: [file] } });
  }
  try {
    draw();
    await upload();
    await screen.findAllByText(/1 inserted/);
    fireEvent.click(screen.getByRole("link", { name: "Overview" }));
    await screen.findByText("Performance trend");
    assert.equal(
      document.querySelector(".rankLink img")?.getAttribute("src"),
      "./ranks/iron.svg",
    );
    assert.ok(screen.getAllByText("2,298.5").length);
    fireEvent.click(screen.getByRole("link", { name: "Benchmarks" }));
    await screen.findByText("Complete Aim V2");
    await screen.findByText("251.5 points to Bronze");
    assert.equal(screen.queryByText("Performance trend"), null);
    assert.equal(
      screen
        .getByRole("button", { name: "Targets" })
        .getAttribute("aria-pressed"),
      "true",
    );
    const meters = screen.getAllByRole("progressbar", {
      name: "VT Raw Control Novice S5 to Bronze",
    });
    assert.equal(meters.length, 2);
    for (const meter of meters) {
      assert.equal(meter.textContent, "40%");
      assert.match(meter.getAttribute("aria-valuetext"), /251.5 points left/);
      assert.ok(
        Math.abs(
          parseFloat(meter.parentElement.style.getPropertyValue("--progress")) -
            40.8235,
        ) < 0.01,
      );
    }
    assert.equal(document.querySelectorAll(".rankTable .inProgress").length, 1);
    assert.ok(screen.getAllByText("2,125").length > 1);
    const icons = [
      "iron",
      "bronze",
      "silver",
      "gold",
      "platinum",
      "diamond",
      "ascendant",
      "immortal",
      "radiant",
      "frame",
    ].map((t) => "./ranks/" + t + ".svg");
    for (const selector of [".targetTiles img", ".rankTable thead img"]) {
      assert.deepEqual(
        [...document.querySelectorAll(selector)].map((img) =>
          img.getAttribute("src"),
        ),
        icons,
      );
    }
    fireEvent.click(screen.getByRole("button", { name: "Scores" }));
    assert.ok(screen.getByText("Next target"));
    fireEvent.click(screen.getByRole("button", { name: "Trends" }));
    assert.ok(screen.getByText("Latest"));
    fireEvent.click(screen.getByRole("button", { name: /Clicking/ }));
    assert.equal(
      document
        .querySelector(".rankTable")
        .textContent.includes("VT Raw Control"),
      false,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    cleanup();
    draw();
    await screen.findByText("251.5 points to Bronze");
    fireEvent.click(screen.getByRole("link", { name: "Import" }));
    await waitFor(() => assert.equal(location.hash, "#import"));
    await upload();
    await screen.findAllByText(/0 inserted · 1 duplicates/);
  } finally {
    cleanup();
    dom.window.close();
  }
});
