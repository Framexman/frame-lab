import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { csv } from "../lib/kovaaks/csv-parser";
import { perf } from "../lib/kovaaks/perf-parser";
import { fingerprint, unique } from "../lib/data";
import { rolling, mean, median, sd, mad, delta, cv } from "../lib/stats";
import { Writer } from "protobufjs/minimal";
test("descriptive statistics", () => {
  const a = [1, 2, 3, 4];
  assert.equal(mean(rolling(a, 3)[3]), 3);
  assert.equal(median(a), 2.5);
  assert.equal(sd([1, 3]), 1);
  assert.equal(mad(a), 1);
  assert.equal(delta(110, 100), 10);
  assert.equal(cv([1, 3]), 50);
  assert.ok(Number.isNaN(cv([0])));
});
test("CSV, UTC and deduplication", async () => {
  const result = csv(
    "scenario,started_at,score,unknown\nGrid,2026-06-01T10:00:00-04:00,320,x",
  );
  assert.ok(result.warnings.length);
  const r = result.data[0];
  assert.equal(r.started_at, "2026-06-01T14:00:00.000Z");
  const row = { ...r, id: "one", source_fingerprint: await fingerprint(r) };
  assert.equal(unique([row, row], []).length, 1);
  assert.equal(unique([row], [row]).length, 0);
  assert.equal(csv("nonsense").success, false);
});
test("protobuf v1 synthetic events", () => {
  const bytes = Writer.create()
    .uint32(10)
    .fork()
    .uint32(10)
    .string("Grid")
    .uint32(24)
    .int64(1750000000000)
    .uint32(32)
    .uint32(1)
    .ldelim()
    .uint32(18)
    .fork()
    .uint32(58)
    .fork()
    .uint32(13)
    .float(423)
    .ldelim()
    .ldelim()
    .finish();
  assert.equal(perf(bytes).data[0].score, 423);
  assert.equal(perf(bytes.slice(0, 7)).success, false);
});
test("PostgreSQL migration, owner isolation, uniqueness and deletion", async () => {
  const pg = new PGlite();
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  await pg.exec(
    `create role authenticated;create role anon; create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;`,
  );
  await pg.exec(readFileSync("supabase/migrations/001_frame.sql", "utf8"));
  await pg.exec(
    `grant select,insert,update,delete on all tables in schema public to anon;set role authenticated; set app.uid='${a}'`,
  );
  const row = {
    id: crypto.randomUUID(),
    scenario: "Grid",
    started_at: new Date().toISOString(),
    score: 11,
    source: "Manual",
    source_fingerprint: "a".repeat(64),
  };
  const call = () =>
    pg.query("select add_runs($1::jsonb) as n", [JSON.stringify([row])]);
  assert.deepEqual((await call()).rows, [{ n: 1 }]);
  assert.deepEqual((await call()).rows, [{ n: 0 }]);
  const count = async () =>
    Number(
      (await pg.query<{ n: string }>("select count(*) n from runs")).rows[0].n,
    );
  assert.equal(await count(), 1);
  for (const role of ["authenticated", "anon"]) {
    await pg.exec(
      `reset role;set role ${role};set app.uid='${role === "anon" ? "" : b}'`,
    );
    assert.equal(await count(), 0);
    await assert.rejects(
      pg.exec(
        `insert into profiles values('${a}',gen_random_uuid(),'{"raw":false}')`,
      ),
    );
    await pg.exec("delete from runs; update runs set payload=null");
  }
  await pg.exec(`reset role;set role authenticated;set app.uid='${a}'`);
  assert.equal(await count(), 1);
  await pg.exec("select clear_lab()");
  assert.equal(await count(), 0);
  await pg.close();
});
import { rank, tiers } from "../lib/rank";
test("Season 1 thresholds, PB retention and cap", () => {
  assert.equal(rank([0]), null);
  for (let i = 0; i < tiers.length; i++)
    assert.equal(rank([100, 100 + i * 5, 80])?.index, i);
  assert.equal(rank([100, 300])?.next, undefined);
});
test("KovaaK Stats filename, summary, date validation", () => {
  const input =
    "Kill #,Time,Weapon\n1,1,Test\n\nScore:,123.50,\nScenario:,Grid,";
  const row = csv(input, "Grid - Challenge - 2026.08.01-13.31.56 Stats.csv");
  assert.equal(row.data[0].score, 123.5);
  assert.equal(row.data[0].scenario, "Grid");
  assert.equal(
    row.data[0].started_at,
    new Date(2026, 7, 1, 13, 31, 56).toISOString(),
  );
  assert.equal(
    csv(input, "Grid - Challenge - 2026.02.30-13.31.56 Stats.csv").success,
    false,
  );
});

import { scan } from "../lib/folder";
test("Stats directory detects a new course on rescan and skips unrelated files", async () => {
  const entries = ["Grid", "Orbit"].map((name) => ({
    kind: "file",
    name: name + ".csv",
    getFile: async () => new File(["Score:,300"], name + ".csv"),
  }));
  const current = [
    entries[0],
    {
      kind: "file",
      name: "private.txt",
      getFile: async () => {
        throw Error("Unrelated file read");
      },
    },
  ];
  const handle = { values: () => current.values() };
  assert.equal((await scan(handle)).length, 1);
  current.push(entries[1]);
  assert.equal((await scan(handle)).length, 2);
});
import { droppedFiles } from "../lib/folder";
import { courses, minutes, courseKey } from "../lib/season";
test("Folder drop drains all batches and maps nine Stats files to Season 1", async () => {
  const entries = courses.map(([name], i) => {
    const filename = name + " - Challenge - 2026.08.01-13.31.56 Stats.csv";
    return {
      name: filename,
      isDirectory: false,
      file: (accept: (file: File) => void) =>
        accept(
          new File(["Score:," + (100 + i) + ",\r\nAccuracy:,N/A,"], filename),
        ),
    };
  });
  const pages = [entries.slice(0, 2), entries.slice(2), []];
  const directory = {
    isDirectory: true,
    createReader: () => ({
      readEntries: (accept: (items: unknown[]) => void) =>
        accept(pages.shift()!),
    }),
  };
  const files = await droppedFiles({
    items: [{ webkitGetAsEntry: () => directory }],
  } as unknown as DataTransfer);
  assert.equal(files.length, 9);
  assert.equal(minutes, 30);
  for (const [i, file] of files.entries()) {
    const result = csv(await file.text(), file.name);
    assert.equal(result.data[0].score, 100 + i);
    assert.equal(courseKey(result.data[0].scenario), courseKey(courses[i][0]));
  }
});
test("Regional Stats file and copied filename", () => {
  const row = csv(
    "Score:;124,5;\nScenario:;Grid;",
    "Grid - Challenge - 2026.08.01-13.31.56 Stats (1).csv",
  );
  assert.equal(row.data[0].score, 124.5);
});
test("mixed CRLF kill rows and LF score summary in KovaaK exports", () => {
  const input =
    "Kill #,Timestamp,Bot\r\n" +
    "1,0.3,Target\r\n".repeat(20) +
    "\r\nScore:,432.50\nScenario:,VT Ground Novice S5\n";
  const result = csv(
    input,
    "VT Ground Novice S5 - Challenge - 2025.01.01-12.00.00 Stats.csv",
  );
  assert.equal(result.data[0].score, 432.5);
  assert.equal(result.data[0].scenario, "VT Ground Novice S5");
});
