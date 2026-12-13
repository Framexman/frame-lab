"use client";
import { useMemo, useEffectEvent, useState, useEffect, FormEvent } from "react";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Trophy,
  History,
  BookOpen,
  Upload,
  Mouse,
  Settings,
  Plus,
  CalendarDays,
  ChevronRight,
  PanelLeft,
  Menu,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Crosshair,
  Activity,
  Orbit,
  Scan,
  Focus,
  Check,
  LogOut,
} from "lucide-react";
import { empty, db, write, read, clear, Store } from "../lib/storage";
import { schema, Row, Run, fingerprint } from "../lib/data";
import { mean, sd, delta } from "../lib/stats";
import { forget } from "../lib/folder";
import { Charts, Consistency, fmt, pct, day } from "./chart";
import Season, { RankLink } from "./season";
import { summarize } from "../lib/benchmark";
import { courseName } from "../lib/season";

import Importer from "./import";
const nav = [
  "Overview",
  "Benchmarks",
  "Analytics",
  "History",
  "Sessions",
  "Import",
  "Equipment",
  "Settings",
];
const icons = [
  LayoutDashboard,
  Trophy,
  ChartNoAxesCombined,
  History,
  BookOpen,
  Upload,
  Mouse,
  Settings,
];
const badges = [Crosshair, Activity, Orbit, Scan, Focus];
const uid = () => crypto.randomUUID(),
  now = () => new Date().toISOString();
const local = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const iso = (s: string) => new Date(s).toISOString();
const byDate = (a: Row, b: Row) =>
  String(a.date || a.start).localeCompare(b.date || b.start);
function field(
  name: string,
  label: string,
  type = "text",
  optional = false,
  value?: string,
) {
  return (
    <label key={name}>
      {label}
      <input
        required={!optional}
        name={name}
        type={type}
        step={type === "number" ? "any" : undefined}
        defaultValue={value}
      />
    </label>
  );
}
function Logo() {
  return (
    <div className="logo">
      <svg width="34" height="32" viewBox="0 0 34 32" aria-hidden>
        <path
          fill="#987aff"
          d="M1 8 7 1H34L28 8ZM1 19 7 12H26L20 19ZM1 30 7 23H17L11 30Z"
        />
      </svg>
      <span>
        FRAME <em>LAB</em>
      </span>
    </div>
  );
}
export default function Dashboard() {
  const [id, ID] = useState(""),
    [st, D] = useState<Store>(empty),
    [page, P] = useState("Overview"),
    [sel, A] = useState(""),
    [days, T] = useState(0),
    [modal, M] = useState<string | Run>(""),
    [notice, N] = useState(""),
    [loading, L] = useState(true),
    [fold, F] = useState(false),
    [open, O] = useState(false),
    [tab, V] = useState(false),
    [filters, Q] = useState<Record<string, string>>({}),
    [offset, J] = useState(0),
    [busy, B] = useState(false);
  const sample = id === "demo",
    raw = !!st.profiles[0]?.raw;
  function error(e: any) {
    N(e.message || "Unable to save changes. Please retry.");
  }
  async function load(user: string) {
    L(true);
    D(empty);
    ID(user);
    A("");
    M("");
    N("");
    try {
      if (user) D(await read(user));
    } catch (e) {
      error(e);
    } finally {
      L(false);
    }
  }
  const initialize = useEffectEvent(load);
  useEffect(() => {
    const route = () => {
      P(
        nav.find((n) => n.toLowerCase() === location.hash.slice(1)) ||
          "Overview",
      );
      O(false);
      M("");
      N("");
      J(0);
      Q({});
    };
    route();
    window.addEventListener("hashchange", route);
    const sub = db?.auth.onAuthStateChange((event, session) => {
      if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event))
        void initialize(session?.user.id || "");
    });
    if (!db) void initialize(localStorage.getItem("mode") || "local");
    return () => {
      window.removeEventListener("hashchange", route);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (modal)
      (document.querySelector("dialog") as HTMLDialogElement)?.showModal();
  }, [modal]);
  async function start() {
    if (db) {
      await load("");
      return;
    }
    localStorage.setItem("mode", "local");
    await load("local");
  }
  const report = useMemo(() => summarize(st.runs), [st.runs]);
  const runs = useMemo(
    () =>
      st.runs
        .map((r) => ({ ...r, scenario: courseName(r.scenario) }))
        .sort((a, b) => a.started_at.localeCompare(b.started_at)),
    [st.runs],
  );
  const names = [...new Set(runs.map((r) => r.scenario))],
    scenario = names.includes(sel) ? sel : runs.at(-1)?.scenario || "";
  const all = runs.filter((r) => r.scenario === scenario),
    cut = days ? Date.now() - days * 86400000 : 0,
    recent = all.filter((r) => +new Date(r.started_at) >= cut);
  const bases = [...st.baselines].sort(byDate),
    base =
      bases.filter((b) => b.scenario === scenario).at(-1)?.value ??
      (all.length >= 5 ? mean(all.slice(0, 5).map((r) => r.score)) : NaN);
  const gear = [...st.equipment_profiles].sort(byDate),
    sessions = [...st.sessions].sort(byDate).reverse();
  const groups = new Map<string, number[]>();
  for (const r of runs) {
    if (+new Date(r.started_at) < cut) continue;
    if (!groups.has(r.scenario)) groups.set(r.scenario, []);
    groups.get(r.scenario)!.push(r.score);
  }
  const gains = Array.from(groups, ([name, a], i) => ({
    name,
    i,
    v: a.length >= 10 ? delta(mean(a.slice(-5)), mean(a.slice(-10, -5))) : NaN,
    last: a.at(-1)!,
  })).sort(
    (a, b) =>
      (Number.isFinite(b.v) ? b.v : -Infinity) -
      (Number.isFinite(a.v) ? a.v : -Infinity),
  );
  async function save(table: keyof Store, rows: Row[]) {
    const { next } = await write(id, st, table, rows);
    D(next);
    M("");
    N("Saved" + (sample ? " in sample mode only" : ""));
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    B(true);
    N("");
    const o = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    try {
      if (!id) {
        const { error } = await db!.auth.signInWithOtp({
          email: o.email,
          options: { emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        N("Check your email for the sign-in link.");
        return;
      }
      const rid = uid();
      if (modal === "Log run") {
        const data = schema.parse({
          scenario: o.scenario,
          started_at: iso(o.time),
          source: "Manual",
          score: Number(o.score),
          accuracy: o.accuracy ? Number(o.accuracy) : undefined,
        });
        const source_fingerprint = await fingerprint(data);
        if (runs.some((r) => r.source_fingerprint === source_fingerprint))
          throw Error("This run already exists.");
        await save("runs", [{ ...data, id: rid, source_fingerprint }]);
        A(data.scenario);
      } else if (modal === "New session") {
        const start = iso(o.start),
          end = iso(o.end);
        if (end < start) throw Error("End must follow start.");
        const { next } = await write(id, st, "sessions", [
          { ...o, id: rid, start, end },
        ]);
        const links = runs
          .filter((r) => r.started_at >= start && r.started_at <= end)
          .map((r) => ({ id: uid(), session_id: rid, run_id: r.id }));
        D((await write(id, next, "session_runs", links)).next);
        M("");
      } else if (modal === "Add equipment") {
        const start = iso(o.start),
          old = gear.at(-1);
        if (+o.dpi <= 0 || (old && old.start >= start))
          throw Error("Enter positive DPI and a later effective date.");
        await save("equipment_profiles", [
          ...(old ? [{ ...old, end: start }] : []),
          { ...o, start, id: rid },
        ]);
      } else if (modal === "Set baseline") {
        const subset =
          o.method === "Range"
            ? all.filter(
                (r) =>
                  r.started_at.slice(0, 10) >= o.from &&
                  r.started_at.slice(0, 10) <= o.to,
              )
            : o.method === "Reset"
              ? all.slice(-5)
              : all.slice(0, +o.method);
        if (
          !subset.length ||
          (o.method !== "Range" && subset.length < (+o.method || 5))
        )
          throw Error("Too few matching runs.");
        await save("baselines", [
          {
            ...o,
            id: rid,
            scenario,
            date: now(),
            value: mean(subset.map((r) => r.score)),
            count: subset.length,
          },
        ]);
      } else if (modal === "Delete data") {
        if (o.confirm !== "DELETE") throw Error("Type DELETE to confirm.");
        await clear(id);
        await forget(id);
        D(empty);
        M("");
        N("Application data deleted.");
      }
    } catch (e) {
      error(e);
    } finally {
      B(false);
    }
  }
  const title =
    page === "Sessions"
      ? "New session"
      : page === "Equipment"
        ? "Add equipment"
        : page === "Benchmarks" && scenario
          ? "Set baseline"
          : "Log run";
  const action = (
    <button
      type="button"
      className="primary"
      onClick={() => {
        M(title);
        N("");
      }}
    >
      <Plus />
      {title}
    </button>
  );
  const pick = (
    <select
      aria-label="Choose scenario"
      value={scenario}
      onChange={(e) => A(e.target.value)}
    >
      {names.map((n) => (
        <option key={n}>{n}</option>
      ))}
    </select>
  );
  const banner = notice && (
    <p className="notice" role="status">
      {notice}
    </p>
  );
  if (loading)
    return (
      <main aria-busy="true">
        <Logo />
        <p>Loading dashboard…</p>
        <div className="skeleton" />
      </main>
    );
  if (!id)
    return (
      <main className="auth">
        <article>
          <Logo />
          <h1>Private workspace</h1>
          <form onSubmit={submit}>
            {field("email", "Email", "email")}
            <button type="submit" className="primary" disabled={busy}>
              Email me a sign-in link
            </button>
          </form>
          {banner}
          <button type="button" onClick={() => load("demo")}>
            Explore sample data
          </button>
        </article>
      </main>
    );
  const filter = (k: string, v: string) => {
    Q({ ...filters, [k]: v });
    J(0);
  };
  const shown = runs.filter(
    (r) =>
      (!filters.search ||
        r.scenario.toLowerCase().includes(filters.search.toLowerCase())) &&
      (!filters.from || r.started_at >= filters.from) &&
      (!filters.to || r.started_at.slice(0, 10) <= filters.to) &&
      (!filters.source || r.source === filters.source) &&
      (!filters.session ||
        st.session_runs.some(
          (l) => l.run_id === r.id && l.session_id === filters.session,
        )) &&
      (!filters.gear ||
        gear.some(
          (g) =>
            g.id === filters.gear &&
            r.started_at >= g.start &&
            (!g.end || r.started_at < g.end),
        )),
  );
  if (filters.sort === "Highest") shown.sort((a, b) => b.score - a.score);
  else if (filters.sort !== "Oldest") shown.reverse();
  const table = (list: Run[]) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {["Scenario", "Score", "Accuracy", "Source", "Date", ""].map(
              (h) => (
                <th key={h}>{h}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const i = names.indexOf(r.scenario) % 5,
              Icon = badges[i];
            return (
              <tr key={r.id} onClick={() => M(r)}>
                <td>
                  <button type="button" className="plain">
                    <span className={"badge b" + i}>
                      <Icon />
                    </span>
                    {r.scenario}
                  </button>
                </td>
                <td>
                  <b>{fmt(r.score)}</b>
                </td>
                <td>{r.accuracy == null ? "—" : fmt(r.accuracy) + "%"}</td>
                <td>{r.source}</td>
                <td>
                  {day(r.started_at)},{" "}
                  {new Date(r.started_at).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </td>
                <td>
                  <ChevronRight size={15} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!list.length && <p>No matching runs.</p>}
    </div>
  );
  return (
    <div className={(fold ? "fold " : "") + (open ? "open" : "")}>
      <aside>
        <Logo />
        <button
          type="button"
          className="mobile"
          aria-label="Close menu"
          onClick={() => O(false)}
        >
          <X />
        </button>
        <nav>
          {nav.map((name, i) => {
            const Icon = icons[i];
            return (
              <a
                key={name}
                href={"#" + name.toLowerCase()}
                aria-current={page === name ? "page" : undefined}
                title={name}
                onClick={() => O(false)}
              >
                <Icon />
                <span>{name}</span>
              </a>
            );
          })}
        </nav>
        <footer>
          <button
            type="button"
            className="plain"
            onClick={() => F(!fold)}
            aria-label="Toggle sidebar"
          >
            <PanelLeft />
            <span>Collapse sidebar</span>
          </button>
          <button
            type="button"
            className="plain profile"
            onClick={() => {
              if (sample) start();
              else location.hash = "settings";
            }}
          >
            <span className="avatar">{sample ? "FL" : "ME"}</span>
            <span>
              {sample ? "Sample data" : db ? "My account" : "Local workspace"}
              <small>
                {sample
                  ? "Start my workspace"
                  : db
                    ? "Private"
                    : "This browser only"}
              </small>
            </span>
            <ChevronRight />
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <button
            type="button"
            className="mobile"
            aria-label="Open menu"
            onClick={() => O(true)}
          >
            <Menu />
          </button>
          <h1>{page}</h1>
          <div className="buttons">
            {["Overview", "Analytics"].includes(page) && (
              <label className="period">
                <CalendarDays />
                <select
                  aria-label="Date range"
                  value={days}
                  onChange={(e) => T(+e.target.value)}
                >
                  {[7, 30, 90, 0].map((n) => (
                    <option value={n} key={n}>
                      {n ? "Last " + n + " days" : "All time"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {["Overview", "Benchmarks"].includes(page) && (
              <a href="#import" className="primary importlink">
                <Upload />
                Import stats
              </a>
            )}
            {!["Settings", "Overview", "Import"].includes(page) && action}
          </div>
        </header>
        {sample && (
          <div className="sample">
            <span>
              <i />
              Sample data · Changes are temporary
            </span>
            <button type="button" className="plain" onClick={start}>
              Start my workspace <ArrowUpRight />
            </button>
          </div>
        )}
        {!modal && banner}
        {page === "Benchmarks" && (
          <Season
            report={report}
            select={(name) => {
              A(name);
              T(0);
              location.hash = "analytics";
            }}
          />
        )}
        {db && runs.length >= 5000 && (
          <p>
            Dashboard limited to the latest 5,000 runs. Export includes all
            records.
          </p>
        )}
        {page === "Overview" && !scenario && (
          <article className="welcome">
            <div>
              <small className="eyebrow">FRAME LAB / GETTING STARTED</small>
              <h2>Bring in your first scores</h2>
              <p>
                Choose your KovaaK’s Stats folder to see your latest run,
                personal bests and trends here.
              </p>
              <div className="buttons">
                <a href="#import" className="primary importlink">
                  <Upload />
                  Choose files or folder
                </a>
                {action}
              </div>
            </div>
            <div className="art" aria-hidden="true">
              <Orbit size={150} strokeWidth={0.8} />
            </div>
          </article>
        )}
        {page === "Overview" && !scenario && (
          <a className="previewSeason" href="#benchmarks">
            <Trophy />
            Complete Aim V2 · 9 courses · 30 min <ChevronRight />
          </a>
        )}
        {page === "Analytics" && !scenario && (
          <article>Import a score to view your statistics.</article>
        )}
        {page === "Overview" && <RankLink report={report} />}
        {page === "Overview" && scenario && (
          <div className="row context">
            <span>
              Showing <b>{scenario}</b>
            </span>
            <a href="#history">
              {runs.length} saved runs · {names.length} scenarios{" "}
              <ChevronRight />
            </a>
          </div>
        )}
        {scenario && ["Overview", "Analytics"].includes(page) && (
          <>
            {page === "Analytics" && (
              <div className="buttons">
                <button
                  type="button"
                  aria-pressed={!tab}
                  onClick={() => V(false)}
                >
                  Statistics
                </button>
                <button
                  type="button"
                  aria-pressed={tab}
                  onClick={() => V(true)}
                >
                  Consistency
                </button>
                {tab && pick}
              </div>
            )}
            {page === "Analytics" && tab ? (
              <Consistency scores={recent.map((r) => r.score)} />
            ) : (
              <div className={page === "Overview" ? "overview" : "stack"}>
                <Charts
                  runs={recent}
                  all={all}
                  base={base}
                  equipment={gear}
                  scenario={scenario}
                  setScenario={A}
                  names={names}
                  detail={page === "Analytics"}
                />
                {page === "Overview" && (
                  <article className="moves">
                    <h2>Scenario changes</h2>
                    <small>
                      Last 5 vs. previous 5 · Latest score if under 10
                    </small>
                    {gains.slice(0, 5).map(({ name, i, v, last }) => {
                      const Icon = badges[i % 5],
                        Arrow = v < 0 ? ArrowDownRight : ArrowUpRight;
                      return (
                        <button
                          type="button"
                          key={name}
                          className="plain"
                          onClick={() => A(name)}
                        >
                          <span className={"badge b" + (i % 5)}>
                            <Icon />
                          </span>
                          {name}
                          <span className={v < 0 ? "red" : "green"}>
                            {isFinite(v) && <Arrow />}
                            {isFinite(v) ? pct(v) : fmt(last)}
                          </span>
                        </button>
                      );
                    })}
                  </article>
                )}
              </div>
            )}
          </>
        )}
        {page === "Overview" && !!scenario && (
          <>
            <article>
              <div className="row">
                <h2>Recent runs</h2>
                <a href="#history">
                  View all <ChevronRight />
                </a>
              </div>
              {table(runs.slice(-5).reverse())}
            </article>
            <article>
              <h2>Recent sessions</h2>
              {sessions.length ? (
                sessions.slice(0, 3).map((s) => (
                  <p key={s.id}>
                    {day(s.start)} · {s.notes}
                  </p>
                ))
              ) : (
                <p>
                  No journal entries. <a href="#sessions">Open sessions</a>
                </p>
              )}
              <p>
                Rolling standard deviation · {scenario} ·{" "}
                {fmt(sd(recent.slice(-5).map((r) => r.score)))}
              </p>
            </article>
          </>
        )}
        {page === "Benchmarks" && scenario && (
          <article>
            {pick}
            <h2>Baseline · {fmt(base)}</h2>
            <p>
              Default comparison uses the first five runs. Set a snapshot to
              lock the value. Reset saves the latest five.
            </p>
            {bases
              .filter((b) => b.scenario === scenario)
              .reverse()
              .map((b) => (
                <p key={b.id}>
                  {day(b.date)} · {b.method} · {b.count} runs · {fmt(b.value)}
                </p>
              ))}
          </article>
        )}
        {page === "History" && (
          <article>
            <div className="filters">
              <label>
                Scenario
                <input
                  type="search"
                  onChange={(e) => filter("search", e.target.value)}
                />
              </label>
              {["from", "to"].map((k) => (
                <label key={k}>
                  {k} (UTC)
                  <input
                    type="date"
                    onChange={(e) => filter(k, e.target.value)}
                  />
                </label>
              ))}
              {Object.entries({
                source: [...new Set(runs.map((r) => r.source))],
                session: sessions,
                gear,
                sort: ["Newest", "Oldest", "Highest"],
              }).map(([k, a]) => (
                <label key={k}>
                  {k}
                  <select onChange={(e) => filter(k, e.target.value)}>
                    {k !== "sort" && <option value="">All</option>}
                    {a.map((r: any) => (
                      <option key={r.id || r} value={r.id || r}>
                        {r.id
                          ? (r.mouse || "Session") + " · " + day(r.start)
                          : r}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {table(shown.slice(offset, offset + 20))}
            <div className="row">
              <button
                type="button"
                disabled={!offset}
                onClick={() => J(offset - 20)}
              >
                Previous
              </button>
              {shown.length} results
              <button
                type="button"
                disabled={offset + 20 >= shown.length}
                onClick={() => J(offset + 20)}
              >
                Next
              </button>
            </div>
          </article>
        )}
        {page === "Sessions" && (
          <>
            <p>
              Subjective self-reports. Runs within the selected interval are
              linked when you save.
            </p>
            {!sessions.length && <article>No sessions yet.</article>}
            {sessions.map((s) => (
              <article key={s.id}>
                <h2>
                  {new Date(s.start).toLocaleString()} –{" "}
                  {new Date(s.end).toLocaleTimeString()}
                </h2>
                <p>
                  Focus {s.focus} · Fatigue {s.fatigue} · Confidence{" "}
                  {s.confidence} · Control {s.control}
                </p>
                {s.notes}
                <p>
                  {st.session_runs.filter((l) => l.session_id === s.id).length}{" "}
                  linked runs
                </p>
              </article>
            ))}
          </>
        )}
        {page === "Equipment" && (
          <>
            {!gear.length && (
              <article>
                Add your first setup to track equipment changes.
              </article>
            )}
            {gear.reverse().map((g) => (
              <article key={g.id}>
                <h2>
                  {g.mouse} · {g.mousepad}
                </h2>
                <p>
                  {new Date(g.start).toLocaleString()} –{" "}
                  {g.end ? new Date(g.end).toLocaleString() : "Current"}
                </p>
                <p>
                  {g.dpi} DPI · {g.sensitivity} ({g.scale}){" "}
                  {g.cm && " · " + g.cm + " cm/360"}{" "}
                  {g.hz && " · " + g.hz + " Hz"}
                </p>
                {g.notes}
              </article>
            ))}
          </>
        )}
        {sample && page === "Import" && (
          <article>
            <h2>Keep your imported scores</h2>
            <p>Switch out of the sample dashboard to save your runs.</p>
            <button type="button" className="primary" onClick={start}>
              Start importing
            </button>
          </article>
        )}
        {!sample && (
          <div hidden={page !== "Import"}>
            <Importer
              key={id}
              id={id}
              raw={raw}
              runs={runs}
              commit={async (rows, job) => {
                const t = performance.now(),
                  { next, n } = await write(id, await read(id), "runs", rows);
                const result = {
                  ...job,
                  inserted: n,
                  duplicates: job.duplicates + rows.length - n,
                  status: job.failed ? "Partial" : "Complete",
                  seconds: ((performance.now() - t) / 1000).toFixed(2),
                };
                const updated = await write(id, next, "imports", [result]);
                const stored = db && !sample ? await read(id) : updated.next;
                D(stored);
                if (rows.length) {
                  const newest = rows.reduce((a, b) =>
                    a.started_at > b.started_at ? a : b,
                  );
                  A(courseName(newest.scenario));
                  T(0);
                }
                N(
                  n +
                    " inserted · " +
                    result.duplicates +
                    " duplicates · " +
                    job.failed +
                    " failed · " +
                    result.seconds +
                    "s",
                );
              }}
            />
          </div>
        )}
        {page === "Import" && !sample && (
          <>
            {" "}
            <article>
              <h2>Import history</h2>
              {!st.imports.length && <p>No imports yet.</p>}
              {[...st.imports]
                .sort(byDate)
                .reverse()
                .map((j) => (
                  <p key={j.id}>
                    {day(j.date)} · {j.source} · {j.status} · {j.files} files ·{" "}
                    {j.inserted} inserted · {j.duplicates} duplicates ·{" "}
                    {j.failed} failed · {j.seconds}s
                  </p>
                ))}
            </article>
          </>
        )}
        {page === "Settings" && (
          <article>
            <h2>Data and privacy</h2>
            <p>
              {sample
                ? "Sample data resets on reload."
                : db
                  ? "Signed in with Supabase. Your workspace is private."
                  : "Data lives only in this browser. Clearing site data will erase it. Export regularly."}
            </p>
            <label>
              <input
                type="checkbox"
                checked={raw}
                onChange={(e) =>
                  save("profiles", [
                    { id: st.profiles[0]?.id || uid(), raw: e.target.checked },
                  ]).catch(error)
                }
              />{" "}
              Keep extra .perf event totals on future imports
            </label>
            <div className="buttons">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob(
                        [
                          JSON.stringify(
                            sample ? st : await read(id, true),
                            null,
                            2,
                          ),
                        ],
                        { type: "application/json" },
                      ),
                    );
                    a.download = "frame-lab.json";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                  } catch (e) {
                    error(e);
                  }
                }}
              >
                Export My Data
              </button>
              <button
                type="button"
                className="red"
                onClick={() => M("Delete data")}
              >
                Delete My FRAME LAB Data
              </button>
              {db && !sample && (
                <button type="button" onClick={() => db!.auth.signOut()}>
                  <LogOut />
                  Sign out
                </button>
              )}
            </div>
          </article>
        )}
        {modal && (
          <dialog onCancel={() => M("")}>
            <div className="row">
              <h2>{typeof modal === "string" ? modal : modal.scenario}</h2>
              <button type="button" aria-label="Close" onClick={() => M("")}>
                <X />
              </button>
            </div>
            {typeof modal !== "string" ? (
              Object.entries(modal)
                .filter(([k]) => !["id", "source_fingerprint"].includes(k))
                .map(([k, v]) => (
                  <p key={k}>
                    {k} ·{" "}
                    {typeof v === "object" ? JSON.stringify(v) : String(v)}
                  </p>
                ))
            ) : (
              <form onSubmit={submit}>
                {modal === "Log run" && (
                  <>
                    <label>
                      Scenario
                      <input
                        name="scenario"
                        required
                        maxLength={200}
                        list="names"
                        defaultValue={scenario}
                      />
                      <datalist id="names">
                        {names.map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </datalist>
                    </label>
                    {field("score", "Score", "number")}
                    {field("accuracy", "Accuracy % (optional)", "number", true)}
                    {field(
                      "time",
                      "Start time",
                      "datetime-local",
                      false,
                      local(),
                    )}
                  </>
                )}
                {modal === "New session" && (
                  <>
                    {field(
                      "start",
                      "Start",
                      "datetime-local",
                      false,
                      local(new Date(Date.now() - 3600000)),
                    )}
                    {field("end", "End", "datetime-local", false, local())}
                    {["fatigue", "focus", "control", "confidence"].map((k) => (
                      <label key={k}>
                        {k} (1–5)
                        <input
                          type="number"
                          min="1"
                          max="5"
                          required
                          name={k}
                        />
                      </label>
                    ))}
                  </>
                )}
                {modal === "Add equipment" && (
                  <>
                    {field("mouse", "Mouse")}
                    {field("mousepad", "Mousepad")}
                    {field("dpi", "DPI", "number")}
                    {field("sensitivity", "Sensitivity", "number")}
                    {field("scale", "Sensitivity scale")}
                    {field("cm", "cm/360 (optional)", "number", true)}
                    {field("hz", "Polling rate (optional)", "number", true)}
                    {field(
                      "start",
                      "Effective from",
                      "datetime-local",
                      false,
                      local(),
                    )}
                  </>
                )}
                {["Add equipment", "New session"].includes(modal) && (
                  <label>
                    Notes
                    <textarea name="notes" />
                  </label>
                )}
                {modal === "Set baseline" && (
                  <>
                    <p>{scenario}</p>
                    <label>
                      Method
                      <select name="method">
                        <option value="5">First 5</option>
                        <option value="10">First 10</option>
                        <option>Range</option>
                        <option>Reset</option>
                      </select>
                    </label>
                    {field("from", "Range start (UTC)", "date", true)}
                    {field("to", "Range end (UTC)", "date", true)}
                  </>
                )}
                {modal === "Delete data" && (
                  <>
                    <p>
                      All application data in this workspace will be permanently
                      erased. Your login remains.
                    </p>
                    {field("confirm", "Type DELETE to confirm")}
                  </>
                )}
                {banner}
                <button type="submit" disabled={busy} className="primary">
                  {modal === "Delete data" ? "Confirm deletion" : "Save"}
                </button>
              </form>
            )}
          </dialog>
        )}
      </main>
    </div>
  );
}
