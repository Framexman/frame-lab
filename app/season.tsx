import { courses, minutes, courseName } from "../lib/season";
import { rank, tiers } from "../lib/rank";
import { Gem, ChevronRight, Orbit, Focus, Activity } from "lucide-react";
import type { Run } from "../lib/data";
const hues = [
  "#bcc2d0",
  "#f1b17f",
  "#dce6f3",
  "#ffd16e",
  "#68e3db",
  "#95bcff",
  "#66de97",
  "#ff8394",
  "#fff2aa",
  "#bc9aff",
];
const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export default function Season({
  runs,
  select,
}: {
  runs: Run[];
  select: (name: string) => void;
}) {
  const groups = new Map<string, number[]>();
  for (const r of runs) {
    const name = courseName(r.scenario);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(r.score);
  }
  const count = courses.filter(([name]) => groups.has(name)).length;
  const other = [...groups.keys()].filter(
    (n) => !courses.some(([title]) => title === n),
  );
  function row(name: string, skill: string, i: number, time?: number) {
    const scores = groups.get(name) || [],
      level = rank(scores);
    const Icon = i < 4 ? Activity : i < 7 ? Focus : Orbit;
    const best = scores.length ? scores.reduce((a, b) => Math.max(a, b)) : 0;
    return (
      <tr key={name}>
        <td>
          <div className="course">
            <span className={"badge b" + (i < 4 ? 0 : i < 7 ? 1 : 2)}>
              <Icon size={17} />
            </span>
            <div>
              {name}
              <small>
                {skill}
                {time ? " · " + time + " min" : ""}
              </small>
            </div>
          </div>
        </td>
        <td className="attempts">{scores.length}</td>
        <td>
          <b>{scores.length ? fmt(best) : "—"}</b>
        </td>
        <td>
          {level ? (
            <span className="tier" style={{ color: hues[level.index] }}>
              <Gem size={15} />
              {tiers[level.index]}
            </span>
          ) : (
            <small>Unranked</small>
          )}
        </td>
        <td>
          {level?.next ? (
            <>
              {fmt(level.next)}
              <small>{tiers[level.index + 1]}</small>
            </>
          ) : level ? (
            "Max"
          ) : (
            "—"
          )}
        </td>
        <td>
          {scores.length > 0 && (
            <button
              type="button"
              aria-label={"Analyze " + name}
              onClick={() => select(name)}
            >
              <ChevronRight size={16} />
            </button>
          )}
        </td>
      </tr>
    );
  }
  function board(rows: React.ReactNode) {
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Scenario</th>
              <th className="attempts">Runs</th>
              <th>Best</th>
              <th>Rank</th>
              <th>Next</th>
              <th aria-label="Analyze" />
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    );
  }
  return (
    <>
      <article className="board">
        <div className="row">
          <div>
            <small className="eyebrow">SEASON 01 · {minutes} MIN</small>
            <h2>Complete Aim V2</h2>
          </div>
          <div className="tally">
            <b>{count}</b> / {courses.length}
            <small>Courses recorded</small>
          </div>
        </div>
        {board(
          courses.map(([name, time, skill], i) => row(name, skill, i, time)),
        )}
        <details>
          <summary>How personal ranks work</summary>
          <p>
            Iron starts at your earliest positive score. Each 5% improvement
            over that score earns one tier. Earlier imports can change your
            starting score.
          </p>
          <div className="tiers">
            {tiers.map((name, i) => (
              <span key={name} style={{ color: hues[i] }}>
                {name} +{i * 5}%
              </span>
            ))}
          </div>
        </details>
      </article>
      {!!other.length && (
        <article className="board">
          <h2>Other scenarios</h2>
          <p>These saved scores are outside the nine Season 1 courses.</p>
          {board(other.map((name, i) => row(name, "Additional scenario", i)))}
        </article>
      )}
    </>
  );
}
