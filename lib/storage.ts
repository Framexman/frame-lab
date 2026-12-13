import { createClient } from "@supabase/supabase-js";
import { get, set, del } from "idb-keyval";
import { demo, Run, Row } from "./data";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
export type Store = {
  runs: Run[];
  sessions: Row[];
  equipment_profiles: Row[];
  baselines: Row[];
  imports: Row[];
  profiles: Row[];
  session_runs: Row[];
};
export const empty: Store = {
  runs: [],
  sessions: [],
  equipment_profiles: [],
  baselines: [],
  imports: [],
  profiles: [],
  session_runs: [],
};
export async function read(id: string, all = false) {
  if (id === "demo") return { ...empty, runs: demo() };
  if (!db) return (await get<Store>("lab")) || empty;
  const obj = structuredClone(empty);
  await Promise.all(
    (Object.keys(obj) as (keyof Store)[]).map(async (table) => {
      for (let i = 0; ; i += 500) {
        const { data, error } = await db!
          .from(table)
          .select("payload")
          .eq("user_id", id)
          .order(table === "runs" ? "started_at" : "id", { ascending: false })
          .range(i, i + 499);
        if (error) throw error;
        obj[table].push(...data.map((x) => x.payload));
        if (data.length < 500 || (!all && table === "runs" && i >= 4500)) break;
      }
    }),
  );
  return obj;
}
export async function write(
  id: string,
  st: Store,
  table: keyof Store,
  rows: Row[],
) {
  let n = rows.length;
  if (db && id !== "demo" && n) {
    if (table === "runs") {
      n = 0;
      for (let i = 0; i < rows.length; i += 500) {
        const { error, data } = await db.rpc("add_runs", {
          batch: rows.slice(i, i + 500),
        });
        if (error) throw error;
        n += data;
      }
    } else {
      const { error } = await db
        .from(table)
        .upsert(
          rows.map((payload) => ({
            id: payload.id,
            user_id: id,
            payload,
            ...(table === "session_runs"
              ? { session_id: payload.session_id, run_id: payload.run_id }
              : {}),
          })),
        );
      if (error) throw error;
    }
  }
  const ids = new Set(rows.map((x) => x.id));
  const next = {
    ...st,
    [table]: [...st[table].filter((x) => !ids.has(x.id)), ...rows],
  };
  if (id === "local") await set("lab", next);
  return { next, n };
}
export async function clear(id: string) {
  if (id === "local") await del("lab");
  else if (db && id !== "demo") {
    const { error } = await db.rpc("clear_lab");
    if (error) throw error;
  }
}
