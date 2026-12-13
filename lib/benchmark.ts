import { courses, courseName } from "./season";
import { tiers } from "./rank";
import { delta, mean, cv } from "./stats";
import type { Run } from "./data";

// Season 1 adjusted cutoffs: 80% of original tracking, 120% of original
// clicking, unchanged switching. Tracking Iron–Gold uses 80% of the
// S5 Novice scores from https://voltaic.gg/benchmarks/kovaaks_s5.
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
    targets: [1700, 2040, 2380, 2760, 3000, 3240, 3480, 3720, 3960, 4200],
  },
  "VT Controlsphere Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [1260, 1560, 1920, 2320, 2560, 2800, 3040, 3280, 3520, 3760],
  },
  "VT Ground Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [1680, 2000, 2260, 2480, 2680, 2880, 3080, 3280, 3480, 3680],
  },
  "VT Aether Novice S5": {
    group: "Tracking",
    novice: true,
    targets: [1220, 1520, 1800, 2120, 2360, 2600, 2840, 3080, 3320, 3560],
  },
  "5 Sphere Hipfire Small": {
    group: "Clicking",
    targets: [60, 72, 84, 96, 108, 120, 132, 144, 156, 168],
  },
  "1wall2targets_smallflicks 60s": {
    group: "Clicking",
    targets: [54, 66, 78, 90, 102, 114, 126, 138, 150, 162],
  },
  "VT Pasu Novice S5 Small": {
    group: "Clicking",
    targets: [480, 588, 684, 780, 876, 972, 1068, 1164, 1260, 1356],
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
