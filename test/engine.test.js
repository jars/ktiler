import test from "node:test";
import assert from "node:assert/strict";
import { applyAction, createState, displayInsets, fitDisplay, getActiveDisplay, getTiles, isValidState, layoutFits, tilePixels } from "../engine.js";

test("set-layout can target a specific display without moving the active one", () => {
  const state = applyAction(createState(), { type: "set-layout", id: 2, mode: "horizontal" });
  assert.equal(state.displays[1].mode, "horizontal");
  assert.equal(state.displays[0].mode, "binary");
  assert.equal(state.activeDisplayId, 1);
  assert.equal(state.displays[1].layout, undefined, "switching mode drops old proportions");
});

function fixture(configs) {
  const displays = configs.map((config, i) => ({
    id: i + 1, x: i * 1000, y: 0, width: 1000, height: 800,
    mode: "binary", windows: [], activeWindowId: null,
    ...config,
  }));
  for (const display of displays) display.activeWindowId ??= display.windows[0] ?? null;
  return {
    displays, activeDisplayId: displays[0].id,
    nextDisplayId: Math.max(...displays.map((display) => display.id)) + 1,
    nextWindowId: Math.max(0, ...displays.flatMap((display) => display.windows)) + 1,
    message: "",
  };
}

const move = (state, direction) => applyAction(state, { type: "move", direction });
const focus = (state, direction) => applyAction(state, { type: "focus", direction });
const select = (state, id) => applyAction(state, { type: "select-window", id });
const rotate = (state, clockwise = true) => applyAction(state, { type: "rotate", clockwise });
const windows = (state) => getActiveDisplay(state).windows;

test("default state is valid and actions do not mutate their input", () => {
  const state = createState();
  const original = structuredClone(state);
  const next = move(state, "right");
  assert.ok(isValidState(state));
  assert.ok(isValidState(next));
  assert.deepEqual(state, original);
  assert.notDeepEqual(next, state);
});

for (const mode of ["binary", "columns", "horizontal"]) {
  test(`${mode}: slots cover the display exactly without overlap for 0–40 windows`, () => {
    for (let count = 0; count <= 40; count++) {
      const display = fixture([{ mode, windows: Array.from({ length: count }, (_, i) => i + 1) }]).displays[0];
      const tiles = getTiles(display);
      assert.equal(tiles.length, count);
      const area = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0);
      assert.ok(Math.abs(area - (count ? 1 : 0)) < 1e-9);
      for (const tile of tiles) {
        assert.ok(tile.x >= 0 && tile.y >= 0 && tile.width > 0 && tile.height > 0);
        assert.ok(tile.x + tile.width <= 1 + 1e-9 && tile.y + tile.height <= 1 + 1e-9);
        for (const other of tiles) {
          if (tile.index >= other.index) continue;
          const overlapX = Math.min(tile.x + tile.width, other.x + other.width) - Math.max(tile.x, other.x);
          const overlapY = Math.min(tile.y + tile.height, other.y + other.height) - Math.max(tile.y, other.y);
          assert.ok(overlapX < 1e-9 || overlapY < 1e-9);
        }
      }
    }
  });
}

test("binary uses alternating 50/50 splits", () => {
  const tiles = getTiles(fixture([{ windows: [1, 2, 3, 4] }]).displays[0]);
  assert.deepEqual(tiles.map(({ x, y, width, height }) => [x, y, width, height]), [
    [0, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5],
    [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5],
  ]);
});

test("only touching display edges share a gap, including offset and stacked monitors", () => {
  const center = { x: 0, y: 0, width: 1000, height: 800 };
  const left = { ...center, x: -1000, y: -300 };
  const top = { ...center, y: -800 };
  const corner = { ...center, x: 1000, y: 800 };
  const separate = { ...center, x: 1001 };
  const screens = [top, corner, center, left, separate];
  const full = { left: 7, right: 7, top: 7, bottom: 7 };
  assert.deepEqual(displayInsets(center, screens, 7, true), full);
  assert.deepEqual(displayInsets(center, screens, 7, false), { ...full, left: 4, top: 4 });
  assert.equal(displayInsets(left, screens, 7, false).right, 3);
  assert.equal(displayInsets(top, screens, 7, false).bottom, 3);
  assert.deepEqual(displayInsets(center, screens.reverse(), 7, false), { ...full, left: 4, top: 4 });
});

test("all layouts use the inset area for one or many tiles without changing internal spacing", () => {
  const insets = { left: 8, right: 4, top: 8, bottom: 8 };
  for (const mode of ["binary", "columns", "horizontal"]) {
    for (const count of [1, 2, 5, 9]) {
      const windows = Array.from({ length: count }, (_, i) => i + 1);
      const [display] = fixture([{ mode, windows, x: -1281, y: 30, width: 1281, height: 771 }]).displays;
      for (const gap of [0, 1, 7, 16]) {
        const inset = { ...display, insets, gap };
        const expected = { ...display, gap, x: -1273, y: 38, width: 1269, height: 755 };
        for (const tile of getTiles(inset)) {
          assert.deepEqual(tilePixels(inset, tile), tilePixels(expected, tile));
        }
      }
    }
  }
});

test("every internal edge gets exactly one gap and the outer edges stay flush", () => {
  for (const mode of ["binary", "columns", "horizontal"]) {
    for (const gap of [0, 1, 7, 16]) {
      for (const count of [1, 2, 3, 5, 9]) {
        const windows = Array.from({ length: count }, (_, i) => i + 1);
        const [display] = fixture([{ mode, windows, gap, x: -1281, y: 29, width: 1281, height: 771 }]).displays;
        const tiles = getTiles(display);
        const frames = tiles.map((tile) => tilePixels(display, tile));
        for (const [axis, size] of [["x", "width"], ["y", "height"]]) {
          for (const tile of tiles) {
            const frame = frames[tile.index];
            const end = frame[axis] + frame[size];
            if (tile[axis] === 0) assert.equal(frame[axis], display[axis]);
            if (Math.abs(tile[axis] + tile[size] - 1) < 1e-9) assert.equal(end, display[axis] + display[size]);
            for (const next of tiles) {
              if (Math.abs(tile[axis] + tile[size] - next[axis]) < 1e-9) {
                assert.equal(frames[next.index][axis] - end, gap);
              }
            }
          }
          if (mode !== "binary") {
            const sizes = frames.map((frame) => frame[size]);
            assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, "equal tiles should stay equal");
          }
        }
      }
    }
  }
});

test("fitting accounts for the gap in both minimum and maximum frame sizes", () => {
  const [display] = fixture([{ mode: "columns", width: 1001, windows: [1, 2, 3], gap: 7 }]).displays;
  const limits = new Map([420, 205, 362].map((width, i) =>
    [i + 1, { minWidth: width, maxWidth: width, minHeight: 800, maxHeight: 800 }]));
  const fitted = fitDisplay(display, limits);
  assert.ok(fitted && layoutFits(fitted, limits));
  assert.deepEqual(getTiles(fitted).map((tile) => tilePixels(fitted, tile)), [
    { x: 0, y: 0, width: 420, height: 800 },
    { x: 427, y: 0, width: 205, height: 800 },
    { x: 639, y: 0, width: 362, height: 800 },
  ]);
  assert.equal(fitDisplay({ ...display, gap: 8 }, limits), null);
  assert.equal(fitDisplay({ ...display, gap: 6 }, limits), null);
  assert.equal(fitDisplay({ ...display, width: 400, gap: 256 }, new Map()), null);
  const inset = { ...display, x: -8, y: -8, width: 1013, height: 816,
    insets: { left: 8, right: 4, top: 8, bottom: 8 } };
  const constrained = fitDisplay(inset, limits);
  assert.ok(layoutFits(constrained, limits));
  assert.deepEqual(getTiles(constrained).map(tile => tilePixels(constrained, tile)),
    getTiles(fitted).map(tile => tilePixels(fitted, tile)));
  assert.equal(fitDisplay({ ...inset, width: 1012 }, limits), null);
  assert.equal(fitDisplay({ ...inset, height: 16, gap: 0 }, new Map()), null);
});

test("uneven rows honor exact limits and share rounded edges at odd sizes", () => {
  const [display] = fixture([{ mode: "horizontal", x: -999, y: -801, height: 801, windows: [1, 2, 3] }]).displays;
  const limits = new Map([[2, { minWidth: 1, maxWidth: Infinity, minHeight: 400, maxHeight: 400 }]]);
  const fitted = fitDisplay(display, limits);
  assert.ok(fitted && layoutFits(fitted, limits));
  const frames = getTiles(fitted).map((tile) => tilePixels(fitted, tile));
  assert.equal(frames[1].height, 400);
  assert.equal(frames[0].height + frames[2].height, 401);
  assert.ok(Math.abs(frames[0].height - frames[2].height) <= 1);
  assert.equal(frames[0].y, -801);
  assert.equal(frames[0].y + frames[0].height, frames[1].y);
  assert.equal(frames[1].y + frames[1].height, frames[2].y);
  assert.equal(frames[2].y + frames[2].height, 0);
  assert.equal(display.layout, undefined);
});

test("a binary column with incompatible width bounds cannot borrow width from another branch", () => {
  const [display] = fixture([{ windows: [1, 2, 3, 4] }]).displays;
  const limits = new Map([
    [1, { minWidth: 600, maxWidth: Infinity, minHeight: 1, maxHeight: Infinity }],
    [2, { minWidth: 1, maxWidth: 500, minHeight: 1, maxHeight: Infinity }],
  ]);
  assert.equal(fitDisplay(display, limits), null);
  assert.ok(fitDisplay({ ...display, mode: "columns" }, limits));
});

test("directional actions swap locally before considering other displays", () => {
  const state = fixture([{ windows: [1, 2, 3, 4] }, { windows: [5] }]);
  const right = move(state, "right");
  assert.deepEqual(windows(right), [3, 2, 1, 4]);
  assert.equal(right.activeDisplayId, 1);
  assert.equal(getActiveDisplay(right).activeWindowId, 1);
  assert.deepEqual(windows(move(state, "down")), [2, 1, 3, 4]);
});

test("left and up swap with their actual spatial neighbors", () => {
  const state = select(fixture([{ windows: [1, 2, 3, 4] }]), 4);
  assert.deepEqual(windows(move(state, "left")), [1, 4, 3, 2]);
  assert.deepEqual(windows(move(state, "up")), [1, 2, 4, 3]);
});

test("uneven binary neighbors use largest shared edge and deterministic ties", () => {
  const state = select(fixture([{ windows: [1, 2, 3] }]), 3);
  assert.deepEqual(windows(move(state, "left")), [3, 2, 1]);
});

test("directional selection changes focus in all four directions without moving windows", () => {
  const state = fixture([{ windows: [1, 2, 3, 4] }, { windows: [5] }]);
  for (const [id, direction, expected] of [
    [1, "right", 3], [1, "down", 2], [4, "left", 2], [4, "up", 3],
  ]) {
    const before = select(state, id);
    const next = focus(before, direction);
    assert.equal(next.activeDisplayId, 1);
    assert.equal(getActiveDisplay(next).activeWindowId, expected);
    const expectedState = structuredClone(before.displays);
    expectedState[0].activeWindowId = expected;
    assert.deepEqual(next.displays, expectedState);
    assert.ok(isValidState(next));
  }
});

test("selection and swaps resolve the same local neighbor in every layout", () => {
  for (const mode of ["binary", "columns", "horizontal"]) {
    for (let count = 2; count <= 15; count++) {
      const state = fixture([{ mode, windows: Array.from({ length: count }, (_, i) => i + 1) }]);
      for (const id of windows(state)) {
        const before = select(state, id);
        for (const direction of ["left", "right", "up", "down"]) {
          const next = focus(before, direction);
          const moved = move(before, direction);
          assert.equal(getActiveDisplay(next).activeWindowId, windows(moved)[id - 1]);
          assert.deepEqual(windows(next), windows(before));
          assert.equal(getActiveDisplay(next).mode, mode);
        }
      }
    }
  }
});

test("selection crosses displays using existing incoming-edge slots without retiling", () => {
  const state = select(fixture([
    { windows: [1, 2, 3, 4] },
    { windows: [5, 6, 7, 8], mode: "binary" },
  ]), 4);
  const next = focus(state, "right");
  assert.equal(next.activeDisplayId, 2);
  assert.equal(getActiveDisplay(next).activeWindowId, 6);
  assert.deepEqual(next.displays[0], state.displays[0]);
  assert.deepEqual(next.displays[1], { ...state.displays[1], activeWindowId: 6 });
  assert.equal(getActiveDisplay(focus(next, "left")).activeWindowId, 4);
});

test("vertical cross-display selection chooses the incoming top or bottom edge", () => {
  const state = fixture([
    { windows: [1, 2, 3], x: 0, y: 0, mode: "horizontal", activeWindowId: 3 },
    { windows: [4, 5, 6], x: 0, y: 800, mode: "horizontal", activeWindowId: 6 },
  ]);
  const down = focus(state, "down");
  assert.equal(down.activeDisplayId, 2);
  assert.equal(getActiveDisplay(down).activeWindowId, 4);
  const up = focus(down, "up");
  assert.equal(up.activeDisplayId, 1);
  assert.equal(getActiveDisplay(up).activeWindowId, 3);
  assert.deepEqual(up.displays.map((display) => display.windows), [[1, 2, 3], [4, 5, 6]]);
});

test("cross-display selection accounts for offsets, resolutions and multiple targets", () => {
  const state = select(fixture([
    { windows: [1, 2, 3, 4] },
    { windows: [5, 6, 7, 8], x: 1000, y: -400, height: 800 },
    { windows: [9, 10, 11, 12], x: 1000, y: 400, height: 1000 },
  ]), 4);
  const next = focus(state, "right");
  assert.equal(next.activeDisplayId, 3);
  assert.equal(getActiveDisplay(next).activeWindowId, 9);
  assert.equal(focus(select(state, 3), "right").activeDisplayId, 2);
});

test("selection enters and leaves empty displays without creating or moving windows", () => {
  const state = fixture([{ windows: [1, 2] }, {}]);
  const empty = focus(select(state, 2), "right");
  assert.equal(empty.activeDisplayId, 2);
  assert.equal(getActiveDisplay(empty).activeWindowId, null);
  assert.ok(isValidState(empty));
  const back = focus(empty, "left");
  assert.equal(back.activeDisplayId, 1);
  assert.equal(getActiveDisplay(back).activeWindowId, 2);
  assert.deepEqual(back.displays, state.displays.map((display) =>
    display.id === 1 ? { ...display, activeWindowId: 2 } : display));
  assert.ok(isValidState(back));
});

test("selection does not wrap or alter selection when no directional neighbor exists", () => {
  const state = fixture([{ windows: [1, 2] }]);
  assert.deepEqual(focus(state, "left").displays, state.displays);
  const empty = fixture([{}]);
  assert.deepEqual(focus(empty, "up").displays, empty.displays);
});

test("an outer edge with no neighboring display is a no-op", () => {
  const state = fixture([{ windows: [1, 2] }]);
  const next = move(state, "left");
  assert.deepEqual(next.displays, state.displays);
  assert.match(next.message, /No display/);
});

test("crossing right retiles both displays, uses the incoming edge and changes focus", () => {
  const state = select(fixture([
    { windows: [1, 2, 3, 4] },
    { windows: [5, 6], mode: "columns" },
  ]), 3);
  const next = move(state, "right");
  assert.deepEqual(next.displays[0].windows, [1, 2, 4]);
  assert.deepEqual(next.displays[1].windows, [3, 5, 6]);
  assert.equal(next.activeDisplayId, 2);
  assert.equal(getActiveDisplay(next).activeWindowId, 3);
  assert.equal(next.displays[0].mode, "binary");
  assert.equal(next.displays[1].mode, "columns");
  assert.ok(isValidState(next));
});

test("crossing left inserts on the destination's right edge", () => {
  let state = fixture([
    { windows: [1, 2], mode: "columns" },
    { windows: [3], mode: "horizontal" },
  ]);
  state = select(state, 3);
  const next = move(state, "left");
  assert.deepEqual(windows(next), [1, 2, 3]);
  assert.equal(next.activeDisplayId, 1);
  assert.equal(next.displays[1].activeWindowId, null);
});

test("crossing down inserts at the top and crossing up inserts at the bottom", () => {
  const state = fixture([
    { windows: [1], x: 0, y: 0, mode: "horizontal" },
    { windows: [2, 3], x: 0, y: 800, mode: "horizontal" },
  ]);
  const down = move(state, "down");
  assert.deepEqual(windows(down), [1, 2, 3]);
  assert.equal(down.activeDisplayId, 2);
  const up = move(down, "up");
  assert.deepEqual(windows(up), [1]);
  assert.equal(up.activeDisplayId, 1);
  assert.deepEqual(up.displays[1].windows, [2, 3]);
});

test("transferring the last window into an empty display remains valid", () => {
  const next = move(fixture([{ windows: [1] }, {}]), "right");
  assert.deepEqual(next.displays[0].windows, []);
  assert.equal(next.displays[0].activeWindowId, null);
  assert.deepEqual(next.displays[1].windows, [1]);
  assert.equal(next.displays[1].activeWindowId, 1);
  assert.ok(isValidState(next));
});

test("cross-display placement respects physical offsets and different resolutions", () => {
  const state = select(fixture([
    { windows: [1, 2, 3, 4], height: 800 },
    { windows: [5, 6, 7], y: 300, height: 1000 },
  ]), 4);
  const next = move(state, "right");
  const tile = getTiles(next.displays[1]).find((item) => item.windowId === 4);
  assert.equal(tile.x, 0);
  assert.equal(tile.y, 0); // Source center Y=600; destination-relative Y=0.3.
});

test("multiple displays in one direction are chosen from the window's exit point", () => {
  const state = select(fixture([
    { windows: [1, 2, 3, 4] },
    { windows: [5], x: 1000, y: -400, height: 800 },
    { windows: [6], x: 1000, y: 400, height: 800 },
  ]), 4);
  assert.equal(move(state, "right").activeDisplayId, 3);
  assert.equal(move(select(state, 3), "right").activeDisplayId, 2);
});

test("diagonally offset displays can be reached; movement does not wrap", () => {
  const state = fixture([
    { windows: [1] },
    { windows: [2], x: 1200, y: 1000 },
  ]);
  assert.equal(move(state, "right").activeDisplayId, 2);
  assert.equal(move(state, "down").activeDisplayId, 2);
  assert.equal(move(state, "left").activeDisplayId, 1);
});

test("rotation follows clockwise positions in a 2×2 binary layout", () => {
  const state = fixture([{ windows: [1, 2, 3, 4] }, { windows: [5, 6] }]);
  const next = rotate(state);
  assert.deepEqual(windows(next), [2, 4, 1, 3]);
  assert.equal(getActiveDisplay(next).activeWindowId, 1);
  assert.deepEqual(next.displays[1], state.displays[1]);
});

test("column and horizontal rotations cycle reading order", () => {
  for (const mode of ["columns", "horizontal"]) {
    const state = fixture([{ windows: [1, 2, 3], mode }]);
    assert.deepEqual(windows(rotate(state)), [3, 1, 2]);
    assert.deepEqual(windows(rotate(state, false)), [2, 3, 1]);
  }
});

test("rotation is invertible and preserves slot geometry for all modes and counts", () => {
  for (const mode of ["binary", "columns", "horizontal"]) {
    for (let count = 0; count <= 30; count++) {
      const state = fixture([{ mode, windows: Array.from({ length: count }, (_, i) => i + 1) }]);
      const next = rotate(state);
      assert.deepEqual(rotate(next, false).displays, state.displays);
      const rects = (value) => getTiles(value.displays[0]).map(({ x, y, width, height }) => [x, y, width, height]);
      assert.deepEqual(rects(next), rects(state));
      assert.ok(isValidState(next));
    }
  }
});

test("mode and selected window are remembered independently per display", () => {
  let state = select(createState(), 6);
  state = applyAction(state, { type: "set-layout", mode: "horizontal" });
  state = applyAction(state, { type: "select-display", id: 1 });
  assert.equal(getActiveDisplay(state).mode, "binary");
  state = applyAction(state, { type: "select-display", id: 2 });
  assert.equal(getActiveDisplay(state).mode, "horizontal");
  assert.equal(getActiveDisplay(state).activeWindowId, 6);
});

test("adding and removing windows maintains valid selection, including an empty screen", () => {
  let state = fixture([{ windows: [1, 2] }]);
  state = applyAction(state, { type: "add-window" });
  assert.deepEqual(windows(state), [1, 2, 3]);
  assert.equal(getActiveDisplay(state).activeWindowId, 3);
  for (let i = 0; i < 3; i++) state = applyAction(state, { type: "remove-window" });
  assert.deepEqual(windows(state), []);
  assert.equal(getActiveDisplay(state).activeWindowId, null);
  assert.ok(isValidState(state));
  assert.deepEqual(windows(move(state, "right")), []);
});

test("negative coordinates and geometry changes are supported", () => {
  const next = applyAction(createState(), {
    type: "set-geometry", id: 2, x: -1920, y: -300, width: 1920, height: 1080,
  });
  assert.equal(next.displays[1].x, -1920);
  assert.equal(next.displays[1].height, 1080);
  assert.ok(isValidState(next));
  const invalid = applyAction(next, { type: "set-geometry", width: 0 });
  assert.deepEqual(invalid.displays, next.displays);
});

test("invalid actions are ignored and corrupt saved states are rejected", () => {
  const state = createState();
  for (const action of [
    { type: "select-display", id: 999 }, { type: "select-window", id: 999 },
    { type: "set-layout", mode: "unknown" }, { type: "move", direction: "diagonal" },
    { type: "focus", direction: "diagonal" },
    { type: "set-geometry", x: NaN }, { type: "unknown" },
    { type: "add-display" }, { type: "remove-display", id: 2 },
  ]) assert.deepEqual(applyAction(state, action), state);
  assert.equal(isValidState(null), false);
  assert.equal(isValidState({ ...state, displays: [] }), false);
  const duplicate = structuredClone(state);
  duplicate.displays[1].windows.push(1);
  assert.equal(isValidState(duplicate), false);
  assert.equal(isValidState({ ...state, activeDisplayId: 999 }), false);
});

test("a deterministic mixed-action stress test preserves all state invariants", () => {
  let state = fixture([
    { x: 0, width: 1280, windows: [1, 2, 3, 4] },
    { x: 1280, width: 1280, windows: [5, 6, 7] },
    { x: 0, y: 800, width: 1280 },
    { x: 1280, y: 800, width: 1280 },
  ]);
  let seed = 137;
  const random = (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
  for (let i = 0; i < 2000; i++) {
    const choices = [
      { type: "move", direction: ["left", "right", "up", "down"][random(4)] },
      { type: "focus", direction: ["left", "right", "up", "down"][random(4)] },
      { type: "rotate", clockwise: random(2) === 0 },
      { type: "set-layout", mode: ["binary", "columns", "horizontal"][random(3)] },
      { type: "add-window" }, { type: "remove-window" },
      { type: "select-display", id: state.displays[random(state.displays.length)].id },
      { type: "set-geometry", x: random(5000) - 2500, y: random(3000) - 1500 },
    ];
    state = applyAction(state, choices[random(choices.length)]);
    assert.ok(isValidState(state), `Invalid state at step ${i}`);
  }
});
