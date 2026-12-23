import { test } from "node:test";
import assert from "node:assert/strict";
import { historyShortcut } from "../lib/editor-state";
import { useWorkflowStore } from "../lib/store/useWorkflowStore";

const node = (x: number, extra = {}) =>
  ({ id: "a", position: { x, y: 0 }, data: { id: "a", type: "TEXT", label: "a", config: {} }, ...extra }) as never;

test("undo and redo shortcuts work with Shift", () => {
  const base = { ctrlKey: true, metaKey: false, shiftKey: false };
  assert.equal(historyShortcut({ ...base, key: "z" }), "undo");
  assert.equal(historyShortcut({ ...base, key: "Z", shiftKey: true }), "redo");
  assert.equal(historyShortcut({ ...base, key: "z", ctrlKey: false }), null);
});

test("history records moves and deletes, but not selection", () => {
  const store = useWorkflowStore.getState;
  store().resetHistory([node(0)], []);
  store().pushHistory([node(0, { selected: true })], []);
  assert.equal(store().history.length, 1);
  store().pushHistory([node(50)], []);
  store().pushHistory([], []);
  assert.equal(store().history.length, 3);
  store().undo();
  assert.equal(store().nodes[0].position.x, 50);
});

test("opening a workflow drops the previous history", () => {
  const store = useWorkflowStore.getState;
  store().pushHistory([node(1)], []);
  store().resetHistory([], []);
  assert.equal(store().history.length, 1);
  assert.equal(store().historyIndex, 0);
});
