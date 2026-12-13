import { useEffectEvent, useEffect, useState } from "react";
import { UploadCloud, FolderOpen } from "lucide-react";
import { csv } from "../lib/kovaaks/csv-parser";
import { perf } from "../lib/kovaaks/perf-parser";
import { Run, Row, unique, fingerprint } from "../lib/data";
import { saved, connect, scan, supportsDirectoryPicker } from "../lib/folder";
export default function Importer({
  id,
  runs,
  commit,
  raw,
}: {
  id: string;
  runs: Run[];
  commit: (rows: Run[], job: Row) => Promise<void>;
  raw: boolean;
}) {
  const [handle, H] = useState<any>(),
    [info, I] = useState<any>(),
    [status, S] = useState(""),
    [busy, B] = useState(false);
  async function preview(files: File[]) {
    B(true);
    I(null);
    S("Reading files…");
    const rows: Run[] = [],
      warnings: string[] = [],
      errors: string[] = [];
    let unsupported = 0;
    for (const f of files.sort(
      (a, b) =>
        Number(b.name.endsWith(".perf")) - Number(a.name.endsWith(".perf")),
    )) {
      try {
        if (!/\.(csv|perf)$/i.test(f.name)) {
          unsupported++;
          continue;
        }
        if (f.size > 10 * 1024 ** 2 || f.type === "text/html") throw Error();
        const r = /\.perf$/i.test(f.name)
          ? perf(new Uint8Array(await f.arrayBuffer()))
          : csv(await f.text());
        warnings.push(...r.warnings);
        errors.push(...r.errors.map((e) => f.name + " · " + e));
        for (const item of r.data) {
          if (!raw) delete item.raw_metadata;
          rows.push({
            ...item,
            id: crypto.randomUUID(),
            source_fingerprint: await fingerprint(item),
          });
        }
      } catch {
        errors.push(f.name + " · Unsupported content or exceeds 10 MB");
      }
    }
    const fresh = unique(rows, runs);
    I({
      fresh,
      files: files.length,
      valid: rows.length,
      duplicates: rows.length - fresh.length,
      unsupported,
      errors,
      warnings: [...new Set(warnings)],
    });
    S("");
    B(false);
  }
  async function folder(h: any, gesture = false) {
    H(h);
    if (
      (await h.queryPermission({ mode: "read" })) !== "granted" &&
      (!gesture || (await h.requestPermission({ mode: "read" })) !== "granted")
    ) {
      S("Reconnect to Sync");
      return;
    }
    await preview(await scan(h));
  }
  const failed = () => S("Cannot read folder. Reconnect or upload files.");
  const restore = useEffectEvent((user: string) => {
    if (supportsDirectoryPicker())
      saved(user)
        .then((h) => h && folder(h))
        .catch(failed);
  });
  useEffect(() => {
    restore(id);
  }, [id]);
  return (
    <article>
      <h2>Import runs</h2>
      <p>
        Choose the performances folder for .perf files, or import CSV exports.
        Files are parsed in this browser. Only normalized results are saved.
      </p>
      {supportsDirectoryPicker() && (
        <div className="buttons">
          <button
            type="button"
            onClick={() =>
              connect(id)
                .then((h) => folder(h))
                .catch(failed)
            }
          >
            <FolderOpen />
            Connect KovaaK’s Folder
          </button>
          {handle && (
            <button
              type="button"
              onClick={() => folder(handle, true).catch(failed)}
            >
              {status === "Reconnect to Sync" ? status : "Sync now"}
            </button>
          )}
        </div>
      )}
      <fieldset
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          preview(Array.from(e.dataTransfer.files));
        }}
      >
        <UploadCloud />
        <h2>Drop .perf or .csv files here</h2>
        <p>10 MB per file</p>
        <label>
          Select files
          <input
            disabled={busy}
            type="file"
            accept=".csv,.perf"
            multiple
            onChange={(e) => {
              preview(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
        {"webkitdirectory" in document.createElement("input") && (
          <label>
            Upload folder
            <input
              type="file"
              multiple
              {...{ webkitdirectory: "" }}
              onChange={(e) => preview(Array.from(e.target.files || []))}
            />
          </label>
        )}
      </fieldset>
      <p role="status">{status}</p>
      {info && (
        <>
          <h2>Import preview</h2>
          <p>
            {info.files} files · {info.valid} valid runs · {info.duplicates}{" "}
            duplicates · {info.unsupported} unsupported · {info.errors.length}{" "}
            errors · {info.fresh.length} to insert
          </p>
          {Array.from(new Set<string>(info.warnings.concat(info.errors)))
            .slice(0, 10)
            .map((m) => (
              <p key={m}>{m}</p>
            ))}
          <button
            type="button"
            className="primary"
            disabled={busy || !info.valid}
            onClick={async () => {
              B(true);
              try {
                await commit(info.fresh, {
                  id: crypto.randomUUID(),
                  date: new Date().toISOString(),
                  files: info.files,
                  duplicates: info.duplicates,
                  failed: info.errors.length,
                  warnings: info.warnings,
                  source:
                    [...new Set(info.fresh.map((r: Run) => r.source))].join(
                      ", ",
                    ) || "Rescan",
                });
                I(null);
              } catch {
                S("Import interrupted. Rescan to retry.");
              } finally {
                B(false);
              }
            }}
          >
            Import New Runs
          </button>
        </>
      )}
      <p>
        CSV header example · scenario,started_at,score,accuracy
        <br />
        Use ISO dates with a timezone. FRAME LAB cannot continuously monitor
        KovaaK’s files after the browser is fully closed without locally
        installed software.
      </p>
    </article>
  );
}
