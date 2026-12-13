import { Gem } from "lucide-react";
import { tiers, rank } from "../lib/rank";
import type { Run } from "../lib/data";
const colors = [
  "#adb0ba",
  "#e2a47c",
  "#dce6f3",
  "#ffd16e",
  "#68e3db",
  "#95bcff",
  "#66de97",
  "#ff8394",
  "#fff2aa",
  "#bc9aff",
];
export default function Ranks({
  runs,
  compact,
}: {
  runs: Run[];
  compact: boolean;
}) {
  const groups = new Map<string, number[]>();
  for (const r of runs) {
    if (!groups.has(r.scenario)) groups.set(r.scenario, []);
    groups.get(r.scenario)!.push(r.score);
  }
  return (
    <article>
      <div className="row">
        <h2>Personal ranks</h2>
        {compact ? (
          <a href="#benchmarks">All benchmarks →</a>
        ) : (
          <a href="#import">Import scores →</a>
        )}
      </div>
      <p>
        Iron starts at your earliest positive score per scenario. Every 5% gain
        over that score unlocks a tier. Frame is the maximum at +45%. Importing
        older runs can change your starting score.
      </p>
      {!compact && (
        <div className="ladder">
          {tiers.map((name, i) => (
            <span key={name} style={{ color: colors[i] }}>
              <Gem size={17} />
              {name}
              <small>+{i * 5}%</small>
            </span>
          ))}
        </div>
      )}
      {Array.from(groups, ([name, scores]) => {
        const r = rank(scores);
        if (!r) return <p key={name}>{name} · Unranked</p>;
        const color = colors[r.index];
        return (
          <div key={name} className="rankline">
            <div className="row">
              <b>{name}</b>
              <b style={{ color, display: "flex", gap: 6 }}>
                <Gem size={18} />
                {tiers[r.index]}
              </b>
            </div>
            <div className="track" aria-hidden>
              {tiers.map((t, i) => (
                <span
                  key={t}
                  style={{ background: i <= r.index ? colors[i] : "#30313e" }}
                />
              ))}
            </div>
            <div className="row">
              <small>PB {+r.best.toFixed(3)}</small>
              <small>
                {r.next
                  ? tiers[r.index + 1] + " at " + +r.next.toFixed(3)
                  : "Maximum rank"}
              </small>
            </div>
            {!compact && (
              <details>
                <summary>Score thresholds</summary>
                <div className="ladder">
                  {tiers.map((t, i) => (
                    <span key={t}>
                      {t} {+r.targets[i].toFixed(3)}
                    </span>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })}
    </article>
  );
}
