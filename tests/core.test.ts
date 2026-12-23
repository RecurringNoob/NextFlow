import { test } from "node:test";
import assert from "node:assert/strict";
import { wouldCreateCycle } from "../lib/execution/would-create-cycle";
import { sliceGraph } from "../lib/execution/slice-graph";
import { buildWaves } from "../lib/execution/waves";
import { buildCacheKey } from "../lib/execution/cache-key";
import { assertStorageUrl } from "../lib/safe-fetch";
import { graphSchema } from "../lib/validators/workflow";
import { TEMPLATES } from "../lib/templates";

const nodes = ["a", "b", "c", "d"].map((id) => ({ id, type: "TEXT" as const, label: id, config: {} }));
const edges = [
  { id: "1", source: "a", target: "b" },
  { id: "2", source: "a", target: "c" },
  { id: "3", source: "b", target: "d" },
];

test("detects connections that would create a cycle", () => {
  assert.ok(wouldCreateCycle(edges, "d", "a"));
  assert.ok(wouldCreateCycle(edges, "a", "a"));
  assert.ok(!wouldCreateCycle(edges, "c", "d"));
});

test("a partial run includes only the target and its ancestors", () => {
  const sliced = sliceGraph({ nodes, edges } as never, ["b"]);
  assert.deepEqual(sliced.nodes.map((n) => n.id), ["a", "b"]);
});

test("independent nodes share a wave", () => {
  assert.deepEqual(buildWaves(nodes, edges), [["a"], ["b", "c"], ["d"]]);
});

test("cache keys ignore key order but separate users", () => {
  assert.equal(buildCacheKey("u", "LLM", { a: 1, b: 2 }), buildCacheKey("u", "LLM", { b: 2, a: 1 }));
  assert.notEqual(buildCacheKey("u", "LLM", { a: 1 }), buildCacheKey("v", "LLM", { a: 1 }));
});

test("only files in our Cloudinary account can be fetched", () => {
  process.env.CLOUDINARY_CLOUD_NAME = "demo";
  assertStorageUrl("https://res.cloudinary.com/demo/image/upload/v1/a.png");
  for (const url of [
    "https://res.cloudinary.com/other/image/upload/a.png",
    "https://res.cloudinary.com/demo/image/upload/../fetch/x",
    "https://evil.com/demo/image/upload/a.png",
    "http://169.254.169.254/",
  ]) {
    assert.throws(() => assertStorageUrl(url), url);
  }
});

test("every template is a valid workflow", () => {
  for (const t of TEMPLATES) {
    assert.ok(graphSchema.safeParse(t.graph).success, t.name);
  }
});
