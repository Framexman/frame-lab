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
