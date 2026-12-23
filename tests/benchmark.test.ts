import { test } from "node:test";
import assert from "node:assert/strict";
import { median, summarize } from "../scripts/benchmark-stats";

test("median handles odd and even counts", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.throws(() => median([]));
});

test("summary reports time and tokens saved", () => {
  const run = (totalMs: number, tokens: number) => ({ totalMs, tokens, nodeSumMs: totalMs, cachedNodes: 0 });
  const r = summarize([run(10_000, 500)], [run(2_000, 0)]);
  assert.equal(r.cacheSpeedupPercent, 80);
  assert.equal(r.tokensSaved, 500);
});
