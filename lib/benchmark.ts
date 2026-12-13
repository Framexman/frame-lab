import { courses, courseName } from "./season";
import { tiers } from "./rank";
import { delta, mean, cv } from "./stats";
import type { Run } from "./data";

// Snapshot of https://voltaic.gg/benchmarks/kovaaks_s5 for the four exact
// Novice matches, Iron through Gold only. All other cells are FRAME LAB goals.
export const categories = ["Tracking", "Clicking", "Switching"] as const;
export type Category = (typeof categories)[number];
type Targets = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
type Definition = { group: Category; targets: Targets; novice?: boolean };
export const definitions: Record<(typeof courses)[number][0], Definition> = {
  "VT Raw Control Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [2125, 2550, 2975, 3450, 3750, 4050, 4350, 4650, 4950, 5250],
  },
  "VT Controlsphere Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [1575, 1950, 2400, 2900, 3200, 3500, 3800, 4100, 4400, 4700],
  },
  "VT Ground Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [2100, 2500, 2825, 3100, 3350, 3600, 3850, 4100, 4350, 4600],
  },
  "VT Aether Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [1525, 1900, 2250, 2650, 2950, 3250, 3550, 3850, 4150, 4450],
  },
  "5 Sphere Hipfire Small": {
    group: "Clicking",
    targets: [50, 60, 70, 80, 90, 100, 110, 120, 130, 140],
  },
  "1wall2targets_smallflicks 60s": {
    group: "Clicking",
    targets: [45, 55, 65, 75, 85, 95, 105, 115, 125, 135],
  },
  "VT Pasu Novice S5 Small": {
    group: "Clicking",
    targets: [400, 490, 570, 650, 730, 810, 890, 970, 1050, 1130],
  },
  "VT DotTS Novice S5 Small": {
    group: "Switching",
    targets: [650, 735, 815, 890, 965, 1040, 1115, 1190, 1265, 1340],
  },
  "VT ControlTS Novice S5 Small": {
    group: "Switching",
    targets: [250, 290, 330, 370, 410, 450, 490, 530, 570, 610],
  },
};
export function rating(score: number, targets: Targets) {
  const nextIndex = targets.findIndex((t) => score < t);
  if (nextIndex === -1)
    return {
      index: tiers.length - 1,
      energy: 1000,
      progress: 1,
      next: undefined,
      gap: 0,
    };
  const next = targets[nextIndex];
  const prev = targets[nextIndex - 1] ?? 0;
  const progress = Math.max(0, (score - prev) / (next - prev));
  return {
    index: nextIndex - 1,
    progress,
    energy: 100 * nextIndex + Math.min(99.999999, progress * 100),
    next,
    gap: next - score,
  };
}
export function indexFor(energy: number) {
  return Math.min(tiers.length, Math.floor(energy / 100)) - 1;
}
export function summarize(
  runs: Pick<Run, "scenario" | "score" | "started_at">[],
) {
  const byName = new Map<string, number[]>();
  for (const run of [...runs].sort((a, b) =>
    a.started_at.localeCompare(b.started_at),
  )) {
    const name = courseName(run.scenario);
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name)!.push(run.score);
  }
  const rows = courses.map(([name, minutes, skill]) => {
    const def = definitions[name];
    const scores = byName.get(name) ?? [];
    byName.delete(name);
    const best = scores.length
      ? scores.reduce((a, b) => Math.max(a, b))
      : undefined;
    const recent = scores.slice(-5);
    const change =
      scores.length >= 10
        ? delta(mean(recent), mean(scores.slice(-10, -5)))
        : NaN;
    return {
      ...def,
      name,
      minutes,
      skill,
      scores,
      best,
      change,
      avg: recent.length ? mean(recent) : NaN,
      variation: recent.length === 5 ? cv(recent) : NaN,
      level: best === undefined ? null : rating(best, def.targets),
    };
  });
  const groups = categories.map((name) => {
    const groupRows = rows.filter((r) => r.group === name);
    const played = groupRows.flatMap((r) => (r.level ? [r.level.energy] : []));
    return {
      name,
      rows: groupRows,
      played: played.length,
      energy: played.length ? mean(played) : null,
    };
  });
  const played = rows.filter((r) => r.level);
  const full = played.length === rows.length;
  const points = groups.flatMap((g) => (g.energy === null ? [] : [g.energy]));
  const energy = points.length ? Math.floor(mean(points)) : 0;
  const complete = full ? Math.min(...played.map((r) => r.level!.index)) : -1;
  const closest = played
    .filter((r) => r.level?.next)
    .sort(
      (a, b) => a.level!.gap / a.level!.next! - b.level!.gap / b.level!.next!,
    )[0];
  const improving = rows
    .filter((r) => Number.isFinite(r.change))
    .sort((a, b) => b.change - a.change);
  const steady = rows
    .filter((r) => Number.isFinite(r.variation))
    .sort((a, b) => a.variation - b.variation)[0];
  return {
    groups,
    rows,
    other: byName,
    played: played.length,
    full,
    energy,
    index: indexFor(energy),
    complete,
    closest,
    improving,
    steady,
  };
}
export type Report = ReturnType<typeof summarize>;
export type Course = Report["rows"][number];
