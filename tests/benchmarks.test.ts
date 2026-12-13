import test from "node:test";
import assert from "node:assert/strict";
import { courses } from "../lib/season";
import { definitions, rating, summarize } from "../lib/benchmark";
import { tiers } from "../lib/rank";
function run(course: number, score: number, order = 0) {
  return {
    scenario: courses[course][0],
    score,
    started_at: new Date(1700000000000 + order * 60000).toISOString(),
  };
}
test("Every season course has ten ascending fixed thresholds and a capped Frame rank", () => {
  for (const [name] of courses) {
    const { targets } = definitions[name];
    assert.equal(targets.length, tiers.length);
    targets.forEach((score, i) => {
      assert.ok(score > (targets[i - 1] ?? 0));
      const r = rating(score, targets);
      assert.equal(r.index, i);
      assert.equal(r.energy, 100 * (i + 1));
      assert.equal(r.next, targets[i + 1]);
      assert.equal(rating(score - 0.01, targets).index, i - 1);
    });
    assert.equal(rating(1e6, targets).energy, 1000);
    assert.equal(rating(-1, targets).energy, 0);
  }
});
test("Novice reference, interpolation, incomplete coverage and PB stability", () => {
  const first = run(0, 1870, 2);
  const r = summarize([
    first,
    run(0, 100, 1),
    { ...first, scenario: "VT Pasu Novice S5" },
  ]);
  assert.equal(r.energy, 150);
  assert.equal(r.index, 0);
  assert.equal(r.full, false);
  assert.equal(r.complete, -1);
  assert.equal(r.other.size, 1);
  assert.equal(r.closest?.level?.gap, 170);
  assert.equal(summarize([first]).energy, r.energy);
  assert.equal(summarize([]).index, -1);
  assert.equal(summarize([run(0, 1298.5)]).index, -1);
});
test("Category weighting and Complete rank", () => {
  const r = summarize(
    courses.map(([name], i) =>
      run(i, definitions[name].targets[i < 4 ? 0 : i < 7 ? 1 : 5]),
    ),
  );
  assert.equal(r.energy, 300);
  assert.equal(r.index, 2);
  assert.equal(r.complete, 0);
  assert.ok(r.full);
  assert.deepEqual(
    r.groups.map((g) => g.energy),
    [100, 200, 600],
  );
});
test("Insights use ordered nonoverlapping windows and relative target gaps", () => {
  const r = summarize(
    [
      ...Array.from({ length: 10 }, (_, i) => run(0, i < 5 ? 2000 : 2400, i)),
      run(4, 50),
    ].reverse(),
  );
  assert.equal(r.rows[0].change, 20);
  assert.equal(r.steady?.variation, 0);
  assert.equal(r.closest?.name, courses[0][0]);
  assert.equal(r.improving.length, 1);
  assert.equal(r.rows[4].level?.gap, 10);
});

test("Target fill measures only the gap to the next rank", () => {
  const t = definitions["VT Raw Control Novice S5"].targets;
  assert.equal(rating(t[0] / 2, t).progress, 0.5);
  assert.equal(rating((t[0] + t[1]) / 2, t).progress, 0.5);
  assert.equal(rating(t[1], t).progress, 0);
  assert.equal(rating(t[1], t).next, t[2]);
  assert.equal(rating(t[9], t).next, undefined);
  assert.equal(rating(-5, t).progress, 0);
});

test("Season 1 adjusted cutoffs change rank without changing the score", () => {
  const r = summarize([run(0, 2298.5), run(4, 55), run(7, 650)]);
  assert.equal(r.rows[0].level?.index, 1);
  assert.equal(r.rows[0].level?.next, 2380);
  assert.equal(r.rows[4].level?.index, -1);
  assert.equal(r.rows[4].level?.next, 60);
  assert.equal(r.rows[7].level?.index, 0);
  assert.equal(r.rows[7].level?.next, 735);
  assert.equal(r.rows[0].best, 2298.5);
});
