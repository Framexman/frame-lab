import { Reader } from "protobufjs/minimal";
import { schema, type Result } from "../data";
// Wire tags from https://wiki.kovaaks.com/performance.proto (gst v1)
function fields(bytes: Uint8Array, consume: (tag: number, r: Reader) => void) {
  const r = Reader.create(bytes);
  while (r.pos < r.len) {
    const tag = r.uint32(),
      start = r.pos;
    consume(tag, r);
    if (r.pos === start) r.skipType(tag & 7);
  }
}
export function perf(bytes: Uint8Array): Result {
  const warnings = [
    "Score sums event deltas and may differ from the leaderboard.",
  ];
  try {
    let scenario = "",
      scenario_hash = "",
      time = 0,
      version = 0;
    const sums: Record<number, number> = {};
    fields(bytes, (tag, r) => {
      if (tag === 10)
        fields(r.bytes(), (t, h) => {
          if (t === 10) scenario = h.string();
          if (t === 18) scenario_hash = h.string();
          if (t === 24) time = Number(h.int64());
          if (t === 32) version = h.uint32();
        });
      if (tag === 18)
        fields(r.bytes(), (t, e) => {
          const k = t >>> 3;
          if ((t & 7) !== 2 || k < 2 || k > 15) return;
          let value = 0;
          fields(e.bytes(), (v, n) => {
            if (v === 8) value = n.int32();
            if (v === 13) value = n.float();
          });
          sums[k] = (sums[k] ?? 0) + value;
        });
    });
    if (version !== 1 || !time || !(7 in sums))
      throw Error("Expected version 1, timestamp and score events");
    const data = schema.parse({
      scenario,
      scenario_hash,
      started_at: new Date(time).toISOString(),
      score: sums[7],
      source: "PERF",
      shots_fired: sums[2],
      shots_hit: sums[3],
      accuracy:
        sums[2] && sums[3] != null ? (100 * sums[3]) / sums[2] : undefined,
      raw_metadata: { version, sums },
    });
    return { success: true, data: [data], warnings, errors: [] };
  } catch {
    return {
      success: false,
      data: [],
      warnings: [],
      errors: ["Invalid or unsupported .perf (expected v1 with score events)"],
    };
  }
}
