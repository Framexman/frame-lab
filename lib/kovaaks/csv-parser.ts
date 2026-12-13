import Papa from "papaparse";
import { schema, type Result } from "../data";
export function csv(input: string, filename = ""): Result {
  const result: Result = { success: false, data: [], warnings: [], errors: [] };
  const { data, errors } = Papa.parse<string[]>(input, {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  const keys = [
    "scenario",
    "scenario name",
    "started_at",
    "challenge_start_utc",
    "score",
    "accuracy",
    "scenario_hash",
    "shots_fired",
    "shots_hit",
    "duration_seconds",
  ];
  let header: string[] = [];
  const summary: Record<string, string> = {};
  function add(o: Record<string, string>, i: number) {
    try {
      const time = o.started_at || o.challenge_start_utc;
      if (
        !time ||
        !o.score ||
        !(/(Z|[+-]\d\d:\d\d)$/i.test(time) || /^\d{13}$/.test(time))
      )
        throw Error();
      const row = schema.parse({
        scenario: o.scenario || o["scenario name"],
        started_at: new Date(
          /^\d{13}$/.test(time) ? Number(time) : time,
        ).toISOString(),
        score: Number(o.score),
        accuracy: o.accuracy ? Number(o.accuracy.replace("%", "")) : undefined,
        source: "CSV",
        scenario_hash: o.scenario_hash || undefined,
        ...Object.fromEntries(
          keys
            .slice(7)
            .filter((k) => o[k])
            .map((k) => [k, Number(o[k])]),
        ),
      });
      result.data.push(row);
    } catch {
      result.errors.push(
        "Invalid scenario, UTC timestamp or numeric value at row " + i,
      );
    }
  }
  data.forEach((a, i) => {
    const cells = a.map((x) => x.trim()),
      labels = cells.map((x) => x.toLowerCase().replace(/:$/, ""));
    if (
      labels.includes("score") &&
      labels.some((k) => k.startsWith("scenario"))
    ) {
      header = labels;
      if (labels.some((k) => !keys.includes(k)))
        result.warnings.push("Unknown columns ignored");
      return;
    }
    if (keys.includes(labels[0]) && cells[0].endsWith(":")) {
      summary[labels[0]] = cells[1];
      return;
    }
    if (header.length === a.length)
      add(Object.fromEntries(header.map((k, j) => [k, cells[j]])), i + 1);
    else if (!result.warnings.includes("Unknown sections skipped"))
      result.warnings.push("Unknown sections skipped");
  });
  if (summary.score) {
    const match = filename.match(
      /^(.+) - Challenge - (\d{4})\.(\d{2})\.(\d{2})-(\d{2})\.(\d{2})\.(\d{2}) Stats\.csv$/i,
    );
    if (match) {
      if (!summary.scenario && !summary["scenario name"])
        summary.scenario = match[1];
      if (!summary.started_at && !summary.challenge_start_utc) {
        const stamp = match.slice(2).map(Number);
        const [y, m, d, h, min, sec] = stamp;
        const local = new Date(y, m - 1, d, h, min, sec);
        if (
          [
            local.getFullYear(),
            local.getMonth() + 1,
            local.getDate(),
            local.getHours(),
            local.getMinutes(),
            local.getSeconds(),
          ].every((n, i) => n === stamp[i])
        ) {
          summary.started_at = local.toISOString();
          result.warnings.push(
            "Using the Stats filename time in this device’s timezone. It may be the completion time.",
          );
        }
      }
    }
    add(summary, data.length);
  }
  result.errors.push(...errors.map((x) => x.message));
  if (!result.data.length)
    result.errors.push(
      "Need scenario, score and started_at with timezone or challenge_start_utc in milliseconds.",
    );
  result.success = !!result.data.length;
  return result;
}
