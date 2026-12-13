import { courses, minutes, courseKey } from "../lib/season";
import { rank, tiers } from "../lib/rank";
import type { Run } from "../lib/data";
export default function Season({ runs }: { runs: Run[] }) {
  const rows = courses.map(([name, time, skill]) => {
    const scores = runs
      .filter((r) => courseKey(r.scenario) === courseKey(name))
      .map((r) => r.score);
    return { name, time, skill, scores, level: rank(scores) };
  });
  const count = rows.filter((r) => r.scores.length).length;
  return (
    <article className="routine">
      <div className="row">
        <h2>Season 1 routine</h2>
        <span>
          {minutes} min · {count} of {courses.length} recorded
        </span>
      </div>
      <progress
        aria-label="Courses with scores"
        value={count}
        max={courses.length}
      />
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Scenario", "Time", "Skill", "Best", "Rank"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, time, skill, scores, level }, i) => (
              <tr key={name}>
                <td>
                  <small>0{i + 1}</small> <b>{name}</b>
                </td>
                <td>{time} min</td>
                <td>{skill}</td>
                <td>
                  {scores.length
                    ? scores.reduce((a, b) => Math.max(a, b)).toLocaleString()
                    : "—"}
                </td>
                <td>{level ? tiers[level.index] : "Unranked"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
