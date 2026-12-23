export interface RunSample {
  totalMs: number;
  nodeSumMs: number;
  tokens: number;
  cachedNodes: number;
}

export function median(values: number[]): number {
  if (values.length === 0) throw new Error("No values");
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function summarize(cold: RunSample[], warm: RunSample[]) {
  const med = (runs: RunSample[], key: keyof RunSample) => median(runs.map((r) => r[key]));
  const coldMs = med(cold, "totalMs");
  const warmMs = med(warm, "totalMs");
  return {
    coldMs,
    warmMs,
    cacheSpeedupPercent: ((coldMs - warmMs) / coldMs) * 100,
    coldTokens: med(cold, "tokens"),
    tokensSaved: med(cold, "tokens") - med(warm, "tokens"),
    cachedNodes: med(warm, "cachedNodes"),
    coldNodeSumMs: med(cold, "nodeSumMs"),
  };
}
