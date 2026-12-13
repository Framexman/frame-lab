import { z } from "zod";
export const schema = z.object({
  scenario: z.string().trim().min(1).max(200),
  started_at: z.string().datetime(),
  score: z.number().finite(),
  accuracy: z.number().min(0).max(100).optional(),
  source: z.string(),
  scenario_hash: z.string().optional(),
  duration_seconds: z.number().nonnegative().optional(),
  shots_fired: z.number().int().nonnegative().optional(),
  shots_hit: z.number().int().nonnegative().optional(),
  raw_metadata: z.record(z.string(), z.unknown()).optional(),
});
export type Run = z.infer<typeof schema> & {
  id: string;
  source_fingerprint: string;
};
export type Row = { id: string; [key: string]: any };
export type Result = {
  success: boolean;
  data: z.infer<typeof schema>[];
  warnings: string[];
  errors: string[];
};
export async function fingerprint(r: z.infer<typeof schema>) {
  const key = JSON.stringify([
    r.scenario_hash || r.scenario,
    new Date(r.started_at).toISOString(),
    r.score,
    r.duration_seconds,
    r.shots_fired,
    r.shots_hit,
  ]);
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
export function unique(rows: Run[], previous: Run[]) {
  const seen = new Set(previous.map((r) => r.source_fingerprint));
  return rows.filter((r) => {
    if (seen.has(r.source_fingerprint)) return false;
    seen.add(r.source_fingerprint);
    return true;
  });
}
export const names = [
  "1wall6targets small",
  "Smoothbot",
  "Pasu Small",
  "Air Angelic 4",
  "Tile Frenzy",
];
export function demo() {
  const runs: Run[] = [];
  let seed = 42;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let d = 89; d >= 0; d--) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    names.forEach((scenario, i) => {
      const total = 2 + Math.floor(random() * 5);
      for (let j = 0; j < total; j++) {
        const id = "demo-" + runs.length;
        runs.push({
          id,
          source_fingerprint: id,
          scenario,
          started_at: new Date(+date - (i * 6 + j) * 60000).toISOString(),
          score: Math.round(
            [1160, 3520, 804, 2220, 146][i] *
              (1 -
                d * 0.003 +
                0.034 * Math.sin(d * 1.54 + i) +
                random() * 0.115),
          ),
          accuracy: Math.round(79 + random() * 15 - d * 0.12),
          source: "Sample",
        });
      }
    });
  }
  return runs.sort((a, b) => a.started_at.localeCompare(b.started_at));
}
