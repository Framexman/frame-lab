import { useState, type CSSProperties } from "react";
import { minutes } from "../lib/season";
import { rank, tiers } from "../lib/rank";
import { indexFor, type Report, type Course } from "../lib/benchmark";
import {
  ChevronRight,
  Orbit,
  Focus,
  Activity,
  ArrowUpRight,
  Check,
  TrendingUp,
  Target,
  ChartNoAxesCombined,
} from "lucide-react";
const hues = [
  "#bcc2d0",
  "#f1b17f",
  "#dce6f3",
  "#ffd16e",
  "#68e3db",
  "#d09cff",
  "#66de97",
  "#ff8394",
  "#fff2aa",
  "#bc9aff",
];
const tint = (i: number) =>
  ({ "--hue": hues[i] ?? "#9d9db0" }) as CSSProperties;
const fmt = (n: number) =>
  Number.isFinite(n)
    ? n.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—";
const gap = (n: number) => (n > 0 && n < 0.01 ? "<0.01" : fmt(n));
const signed = (n: number) =>
  Number.isFinite(n) ? (n > 0 ? "+" : "") + fmt(n) + "%" : "—";
function targetState(course: Course, i: number) {
  const { level } = course;
  if (!level || i > level.index + 1) return { style: tint(i) };
  if (i <= level.index) return { style: tint(i), className: "earned" };
  const percent = Math.floor(level.progress * 100);
  const title =
    course.name +
    " · " +
    percent +
    "% to " +
    tiers[i] +
    " · " +
    gap(level.gap) +
    " points left";
  return {
    style: {
      ...tint(i),
      "--progress": level.progress * 100 + "%",
    } as CSSProperties,
    className: "inProgress",
    title,
    label: (
      <span
        className="targetPercent"
        role="progressbar"
        aria-label={course.name + " to " + tiers[i]}
        aria-valuenow={percent}
        aria-valuetext={title}
      >
        {percent}%
      </span>
    ),
  };
}
function Emblem({ index }: { index: number }) {
  const name = tiers[index];
  if (!name)
    return (
      <svg
        aria-hidden="true"
        className="rankEmblem unranked"
        viewBox="0 0 100 104"
      >
        <path
          d="M50 10 87 30 82 67 50 93 18 67 13 30Z"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
        <path d="M36 50h28" stroke="currentColor" strokeWidth="5" />
      </svg>
    );
  return (
    <img
      alt=""
      width={76}
      height={76}
      className="rankEmblem"
      style={tint(index)}
      src={`./ranks/${name.toLowerCase()}.svg`}
    />
  );
}
function Tier({ index }: { index: number }) {
  return index < 0 ? (
    <small>Unranked</small>
  ) : (
    <span className="tier" style={{ color: hues[index] }}>
      <Emblem index={index} />
      {tiers[index]}
    </span>
  );
}
export function RankLink({ report: r }: { report: Report }) {
  if (!r.played) return null;
  return (
    <a className="rankLink" href="#benchmarks" style={tint(r.index)}>
      <Emblem index={r.index} />
      <div>
        <b>
          {tiers[r.index] ?? "Unranked"}
          {!r.full ? " · Provisional" : ""}
        </b>
        <small>
          {r.energy} energy · {r.played}/9 recorded
        </small>
      </div>
      <span>
        {r.closest
          ? gap(r.closest.level!.gap) +
            " points to " +
            tiers[r.closest.level!.index + 1] +
            " in " +
            r.closest.name
          : "View season benchmarks"}
      </span>
      <ChevronRight />
    </a>
  );
}
function Insights({
  report: r,
  inspect,
}: {
  report: Report;
  inspect: (row: Course) => void;
}) {
  const near = r.closest,
    gain = r.improving[0],
    steady = r.steady;
  const decline = r.improving.at(-1);
  const change =
    decline && gain && Math.abs(decline.change) > Math.abs(gain.change)
      ? decline
      : gain;
  const items = [
    {
      title: "Closest rank up",
      icon: Target,
      row: near,
      value: near
        ? gap(near.level!.gap) + " points to " + tiers[near.level!.index + 1]
        : r.played
          ? "All played at Frame"
          : "Waiting for scores",
      note: near
        ? "PB " + fmt(near.best!) + " · Target " + fmt(near.level!.next!)
        : "Based on the smallest percentage gap",
    },
    {
      title: "Biggest change",
      icon: TrendingUp,
      row: change,
      value: change ? signed(change.change) : "Needs 10 runs",
      note: "Last 5 average vs. previous 5",
    },
    {
      title: "Most consistent",
      icon: Activity,
      row: steady,
      value: steady ? fmt(steady.variation) + "% variation" : "Needs 5 runs",
      note: "Lowest relative spread over 5 runs",
    },
  ];
  return (
    <div className="insights">
      {items.map(({ title, icon: Icon, row, value, note }) => (
        <button
          type="button"
          key={title}
          disabled={!row}
          onClick={() => row && inspect(row)}
        >
          <span>
            <Icon />
            {title}
            {row && <ArrowUpRight />}
          </span>
          <b>{value}</b>
          {row && <span>{row.name}</span>}
          <small>{note}</small>
        </button>
      ))}
    </div>
  );
}
export default function Season({
  report: r,
  select,
}: {
  report: Report;
  select: (name: string) => void;
}) {
  const [mode, setMode] = useState("Targets");
  const [picked, setPicked] = useState<string>("");
  const chosen =
    r.rows.find((c) => c.name === picked) ??
    r.closest ??
    r.rows.find((c) => c.level) ??
    r.rows[0];
  const [group, setGroup] = useState("All");
  const next = tiers[r.index + 1];
  const below = r.rows.filter((c) => c.level && c.level.index < r.index);
  function inspect(row: Course) {
    setPicked(row.name);
    setGroup("All");
    document.getElementById("course-detail")?.focus();
  }
  return (
    <>
      <article className="seasonHero" style={tint(r.index)}>
        <div className="heroName">
          <small className="eyebrow">SEASON 01 · {minutes} MIN</small>
          <h2>Complete Aim V2</h2>
          <div>{r.played} of 9 courses recorded</div>
        </div>
        <div className="heroRating">
          <Emblem index={r.index} />
          <div>
            <small>{r.full ? "Season rank" : "Provisional rank"}</small>
            <strong>{tiers[r.index] ?? "Unranked"}</strong>
            <span>
              {r.energy} energy{" "}
              {next
                ? "· " + ((r.index + 2) * 100 - r.energy) + " to " + next
                : "· Maximum"}
            </span>
          </div>
        </div>
        <div className="heroComplete">
          <small>Complete rank</small>
          <b>
            {r.complete >= 0 && <Emblem index={r.complete} />}
            {tiers[r.complete] ?? "—"}
          </b>
          <span>
            {!r.full
              ? 9 - r.played + " courses remaining"
              : below.length
                ? below.length + " below " + tiers[r.index]
                : r.complete < 0
                  ? "Below Iron on at least one course"
                  : "All courses at " + tiers[r.complete] + " or higher"}
          </span>
        </div>
      </article>
      <div className="categoryCards">
        {r.groups.map(({ name, energy, rows, played }, i) => {
          const Icon = [Activity, Focus, Orbit][i],
            index = energy === null ? -1 : indexFor(energy);
          return (
            <button
              type="button"
              key={name}
              aria-pressed={group === name}
              onClick={() => setGroup(group === name ? "All" : name)}
            >
              {index >= 0 ? (
                <Emblem index={index} />
              ) : (
                <span className={"badge b" + i}>
                  <Icon size={18} />
                </span>
              )}
              <div>
                {name}
                <small>
                  {played}/{rows.length} recorded
                </small>
              </div>
              <div>
                {energy === null ? "—" : Math.floor(energy) + " E"}
                <small style={{ color: hues[index] }}>
                  {tiers[index] ?? "Unranked"}
                </small>
              </div>
            </button>
          );
        })}
      </div>
      {r.played > 0 && <Insights report={r} inspect={inspect} />}
      <article className="board sheet">
        <div className="row">
          <h2>{group === "All" ? "Scoresheet" : group}</h2>
          <div className="rankTabs">
            {["Targets", "Scores", "Trends"].map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={v === mode}
                onClick={() => setMode(v)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="row sheetNote">
          <small>
            {mode === "Targets"
              ? "Shaded targets are reached. The next cell fills from your current rank to the next."
              : mode === "Trends"
                ? "Recent averages use up to 5 runs. Change compares two sets of 5."
                : "Select a scenario to see all targets and recent performance."}
          </small>
          {group !== "All" && (
            <button
              className="plain"
              type="button"
              onClick={() => setGroup("All")}
            >
              Show all
            </button>
          )}
        </div>
        <div className="scroll">
          <table className={"rankTable " + mode}>
            <thead>
              <tr>
                <th>Scenario</th>
                <th>PB</th>
                {mode === "Targets" ? (
                  tiers.map((t, i) => (
                    <th key={t} style={{ color: hues[i] }}>
                      <Emblem index={i} />
                      {t}
                    </th>
                  ))
                ) : mode === "Trends" ? (
                  <>
                    <th>Runs</th>
                    <th>Latest</th>
                    <th>Avg. 5</th>
                    <th>Change</th>
                    <th>CV</th>
                  </>
                ) : (
                  <>
                    <th>Rank</th>
                    <th>Energy</th>
                    <th>Next target</th>
                    <th>Gap</th>
                  </>
                )}
              </tr>
            </thead>
            {r.groups
              .filter((g) => group === "All" || group === g.name)
              .map((g) => (
                <tbody key={g.name}>
                  <tr className="groupTitle">
                    <th
                      scope="rowgroup"
                      colSpan={
                        mode === "Targets" ? 12 : mode === "Scores" ? 6 : 7
                      }
                    >
                      {g.name}
                    </th>
                  </tr>
                  {g.rows.map((c) => (
                    <tr
                      key={c.name}
                      className={picked === c.name ? "picked" : ""}
                    >
                      <td>
                        <button
                          className="courseJump"
                          type="button"
                          onClick={() => inspect(c)}
                        >
                          <span>
                            {c.name}
                            <small>
                              {c.skill} · {c.minutes} min
                            </small>
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      </td>
                      <td>
                        <b>{fmt(c.best ?? NaN)}</b>
                      </td>
                      {mode === "Targets" ? (
                        c.targets.map((target, i) => {
                          const { label, ...props } = targetState(c, i);
                          return (
                            <td key={target} {...props}>
                              <span>{fmt(target)}</span>
                              {c.level && i === c.level.index && (
                                <Check aria-label="Current tier" size={12} />
                              )}
                              {label}
                            </td>
                          );
                        })
                      ) : mode === "Trends" ? (
                        <>
                          <td>{c.scores.length}</td>
                          <td>{fmt(c.scores.at(-1) ?? NaN)}</td>
                          <td>{fmt(c.avg)}</td>
                          <td
                            className={
                              c.change < 0 ? "red" : c.change > 0 ? "green" : ""
                            }
                          >
                            {signed(c.change)}
                          </td>
                          <td>
                            {isFinite(c.variation)
                              ? fmt(c.variation) + "%"
                              : "—"}
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            <Tier index={c.level?.index ?? -1} />
                          </td>
                          <td>{c.level ? Math.floor(c.level.energy) : "—"}</td>
                          <td>
                            {c.level && !c.level.next ? (
                              "Max"
                            ) : (
                              <>
                                {fmt(c.level?.next ?? c.targets[0])}
                                <small>
                                  {tiers[(c.level?.index ?? -1) + 1]}
                                </small>
                              </>
                            )}
                          </td>
                          <td>{c.level?.next ? gap(c.level.gap) : "—"}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              ))}
          </table>
        </div>
        <details>
          <summary>Scoring and sources</summary>
          <p>
            <a href="https://voltaic.gg/benchmarks/kovaaks_s5">
              Voltaic S5 Novice ↗
            </a>{" "}
            is the reference for Iron through Gold on the four tracking courses.
            FRAME LAB sets these targets 20% lower. Across all ten tiers,
            tracking cutoffs are 20% lower and clicking cutoffs are 20% higher
            than the original Season 1 values. Switching is unchanged. All ranks
            here are custom FRAME LAB ranks.
          </p>
          <p>
            Iron earns 100 energy. Each tier adds 100 up to Frame at 1,000.
            Scores between targets earn proportional credit. Each category
            averages its recorded courses, then the season averages the recorded
            categories equally. Energy displays round down. Until all nine
            scores are in, ranks can change as more courses are added.
          </p>
          <p>
            Complete is the highest rank reached on every course. CV is standard
            deviation divided by the absolute mean of the latest five scores.
            Lower CV means less variation.
          </p>
        </details>
      </article>
      <article className="board courseDetail" id="course-detail" tabIndex={-1}>
        <div className="row">
          <div>
            <small className="eyebrow">
              {chosen.group.toUpperCase()} · {chosen.scores.length} RUNS
            </small>
            <h2>{chosen.name}</h2>
          </div>
          {chosen.level ? (
            <button type="button" onClick={() => select(chosen.name)}>
              <ChartNoAxesCombined />
              Open analytics
            </button>
          ) : (
            <a href="#import">Import stats →</a>
          )}
        </div>
        <p>
          {chosen.level
            ? "Best " +
              fmt(chosen.best!) +
              " · Recent average " +
              fmt(chosen.avg) +
              (chosen.level.next
                ? " · " +
                  gap(chosen.level.gap) +
                  " more points for " +
                  tiers[chosen.level.index + 1]
                : " · Maximum rank")
            : "First target · " + fmt(chosen.targets[0]) + " for Iron"}
        </p>
        <div className="targetTiles">
          {tiers.map((t, i) => {
            const { label, ...props } = targetState(chosen, i);
            return (
              <div key={t} {...props}>
                <Emblem index={i} />
                <small>{t}</small>
                <b>{fmt(chosen.targets[i])}</b>
                {chosen.level && i <= chosen.level.index && (
                  <Check size={12} aria-label="Reached" />
                )}
                {label}
              </div>
            );
          })}
        </div>
        <small>
          {chosen.novice
            ? "FRAME LAB tracking targets · Iron through Gold at 80% of Voltaic S5 Novice"
            : "Custom FRAME LAB targets"}
        </small>
      </article>
      {!!r.other.size && (
        <article className="board">
          <h2>Other scenarios</h2>
          <p>
            These keep the personal ladder of 5% per tier from your earliest
            positive score. They do not affect season energy.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>PB</th>
                  <th>Personal rank</th>
                  <th>Next target</th>
                </tr>
              </thead>
              <tbody>
                {[...r.other].map(([name, scores]) => {
                  const level = rank(scores);
                  return (
                    <tr key={name}>
                      <td>
                        <button
                          type="button"
                          className="courseJump"
                          onClick={() => select(name)}
                        >
                          {name}
                          <ChevronRight size={14} />
                        </button>
                      </td>
                      <td>{fmt(scores.reduce((a, b) => Math.max(a, b)))}</td>
                      <td>
                        <Tier index={level?.index ?? -1} />
                      </td>
                      <td>{fmt(level?.next ?? NaN)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </>
  );
}
