"use client";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
  Line,
  BarChart,
  Bar,
  ReferenceDot,
} from "recharts";
import {
  Activity,
  Target,
  Trophy,
  Layers,
  TrendingUp,
  ChevronDown,
} from "lucide-react";
import { Run, Row } from "../lib/data";
import { mean, rolling, delta, sd, median, mad, cv } from "../lib/stats";
import { useState } from "react";
export const fmt = (x: number) =>
  Number.isFinite(x)
    ? x.toLocaleString("en-US", { maximumFractionDigits: 1 })
    : "—";
export const pct = (x: number) =>
  isFinite(x) ? (x > 0 ? "+" : "") + fmt(x) + "%" : "—";
export const day = (d: string) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const tip = {
  background: "#20212d",
  border: "1px solid #424151",
  borderRadius: 10,
  color: "white",
};
export function Charts({
  runs,
  all,
  base,
  equipment,
  scenario,
  setScenario,
  names,
  detail,
}: {
  runs: Run[];
  all: Run[];
  base: number;
  equipment: Row[];
  scenario: string;
  setScenario: (s: string) => void;
  names: string[];
  detail: boolean;
}) {
  const [mode, modeSet] = useState("Score");
  const scores = runs.map((r) => r.score),
    windows = rolling(scores),
    pb = Math.max(...all.map((r) => r.score)),
    last = scores.at(-1)!,
    w = windows.at(-1) || [];
  const groups = new Map<string, Run[]>();
  for (const r of runs) {
    const k = r.started_at.slice(0, 10);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const points = Array.from(groups, ([date, a]) => ({
    date,
    Score: +mean(a.map((r) => r.score)).toFixed(1),
    Attempts: a.length,
    PB: Math.max(...a.map((r) => r.score)),
    Accuracy: mean(a.flatMap((r) => r.accuracy ?? [])),
  }));
  const data = points.map((p, i) => ({
    ...p,
    Average: +mean(
      points.slice(Math.max(0, i - 4), i + 1).map((x) => x.Score),
    ).toFixed(1),
  }));
  const stats = [
    [
      "Latest score",
      fmt(last),
      Activity,
      "#a38aff",
      scores,
      pct(delta(last, base)) + " vs baseline",
    ],
    [
      "Personal best",
      fmt(pb),
      Trophy,
      "#f2b659",
      points.map((p) => p.PB),
      fmt(last - pb) + " latest gap",
    ],
    [
      "Avg. accuracy",
      fmt(mean(runs.flatMap((r) => r.accuracy ?? []))) +
        (runs.some((r) => r.accuracy != null) ? "%" : ""),
      Target,
      "#3ed3ad",
      points.map((p) => p.Accuracy),
      "Recorded runs",
    ],
    [
      "Total attempts",
      fmt(scores.length),
      Layers,
      "#739ffd",
      points.map((p) => p.Attempts),
      fmt(points.length) + " active days",
    ],
  ] as const;
  return (
    <>
      <div className="metrics">
        {stats.map(([label, v, Icon, color, series, sub]) => (
          <article key={label}>
            <div className="flex items-center gap-2">
              <Icon size={16} color={color} />
              {label}
            </div>
            <strong>{v}</strong>
            <small>{sub}</small>
            <div className="spark" aria-hidden>
              <ResponsiveContainer>
                <AreaChart data={series.slice(-20).map((y) => ({ y }))}>
                  <defs>
                    <linearGradient
                      id={"s" + Icon.displayName}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop stopColor={color} stopOpacity=".35" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  <Area
                    dataKey="y"
                    type="monotone"
                    stroke={color}
                    strokeWidth={1.8}
                    fill={"url(#s" + Icon.displayName + ")"}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>
        ))}
      </div>
      <article className="chart">
        <div className="row">
          <h2>Performance trend</h2>
          <select
            aria-label="Scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="row legend">
          <div>
            <i />
            {mode === "Score" ? "Daily mean" : mode}{" "}
            {mode === "Score" && (
              <>
                <i className="dash" />
                Baseline {fmt(base)}{" "}
                {detail && " · Blue = 5-day mean · Gold = PB"}
              </>
            )}
          </div>
          <select
            aria-label="Metric"
            value={mode}
            onChange={(e) => modeSet(e.target.value)}
          >
            <option>Score</option>
            <option>Attempts</option>
            <option>Accuracy</option>
          </select>
        </div>
        <div
          style={{ height: 245 }}
          role="img"
          aria-label={
            mode +
            " across " +
            data.length +
            " active days. Mean score " +
            fmt(mean(scores)) +
            ". Baseline " +
            fmt(base)
          }
        >
          {!data.length ||
          (mode === "Accuracy" && !data.some((d) => isFinite(d.Accuracy))) ? (
            <p>No measurements for this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ left: -10, right: 18, top: 14, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#875fff" stopOpacity=".44" />
                    <stop offset="1" stopColor="#875fff" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#2a2b36"
                  strokeDasharray="3 4"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(x) => day(x + "T12:00")}
                  minTickGap={24}
                  tickMargin={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tickFormatter={fmt}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tip} itemStyle={{ color: "#c8b6ff" }} />
                <Area
                  dataKey={mode}
                  stroke="#987aff"
                  strokeWidth={2.5}
                  fill="url(#shade)"
                  type="monotone"
                  dot={data.length < 2}
                  isAnimationActive={false}
                />
                {mode === "Score" && isFinite(base) && (
                  <ReferenceLine
                    y={base}
                    stroke="#9894ad"
                    strokeDasharray="6 5"
                    ifOverflow="extendDomain"
                  />
                )}
                {detail && mode === "Score" && (
                  <Line
                    dataKey="Average"
                    type="monotone"
                    stroke="#72afff"
                    dot={false}
                  />
                )}
                {detail &&
                  mode === "Score" &&
                  data
                    .filter((p) => p.PB === pb)
                    .map((p) => (
                      <ReferenceDot
                        key={p.date}
                        x={p.date}
                        y={pb}
                        r={4}
                        fill="#f2b659"
                        ifOverflow="extendDomain"
                      />
                    ))}
                {equipment.map((e) => {
                  const p = data.find((p) => p.date >= e.start.slice(0, 10));
                  return p && e.start.slice(0, 10) >= data[0].date ? (
                    <ReferenceLine
                      key={e.id}
                      x={p.date}
                      stroke="#42ccac"
                      label={e.mouse}
                    />
                  ) : null;
                })}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </article>
      {detail && (
        <article>
          <h2>Descriptive statistics</h2>
          <div className="statgrid">
            {Object.entries({
              Mean: mean(scores),
              Median: median(scores),
              "Standard deviation": sd(scores),
              MAD: mad(scores),
              "CV (%)": cv(scores),
              "Rolling mean": mean(w),
              "Rolling median": median(w),
              "Runs / active day": scores.length / points.length,
              "Baseline Δ (%)": delta(last, base),
            }).map(([k, v]) => (
              <div key={k}>
                {k}
                <h2>{fmt(v)}</h2>
              </div>
            ))}
          </div>
        </article>
      )}
    </>
  );
}
export function Consistency({ scores }: { scores: number[] }) {
  const a = rolling(scores),
    w = a.at(-1) || [];
  return (
    <article>
      <h2>Consistency</h2>
      <p>
        Descriptive statistics · Last five runs per window · {scores.length}{" "}
        runs
      </p>
      <p>
        Rolling SD {fmt(sd(w))} · Rolling MAD {fmt(mad(w))}
      </p>
      {[2, 5, 10].map((n) => {
        const good = a.filter((x) => median(x) !== 0),
          v =
            (100 *
              good.filter((x) => Math.abs(delta(x.at(-1)!, median(x))) <= n)
                .length) /
            good.length;
        return (
          <div key={n}>
            <div className="row">
              Within {n}% of rolling median <b>{pct(v).replace("+", "")}</b>
            </div>
            <progress max="100" value={v || 0} />
          </div>
        );
      })}
    </article>
  );
}
