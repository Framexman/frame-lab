import { useRef, useEffectEvent, useEffect, useState } from "react";
import { UploadCloud, FolderOpen } from "lucide-react";
import { courseName, inSeason } from "../lib/season";
import { csv } from "../lib/kovaaks/csv-parser";
import { perf } from "../lib/kovaaks/perf-parser";
import { Run, Row, unique, fingerprint } from "../lib/data";
import {
  droppedFiles,
  forget,
  saved,
  connect,
  scan,
  supportsDirectoryPicker,
} from "../lib/folder";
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
  const picker = useRef<HTMLInputElement>(null);
  const lock = useRef(false),
    seen = useRef(new WeakMap<FileSystemDirectoryHandle, Set<string>>());
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  }, [commit]);
  async function preview(files: File[], autoScan = false) {
    if (lock.current) return false;
    if (!files.length) {
      S(
        "No readable files found. Try Upload Stats folder or select individual CSV files.",
      );
      return false;
    }
    lock.current = true;
    B(true);
    I(null);
    S("Reading files…");
    const rows: Run[] = [],
      warnings: string[] = [],
      errors: string[] = [];
    let unsupported = 0;
    let scanned = 0;
    for (const f of files.sort(
      (a, b) =>
        Number(b.name.endsWith(".perf")) - Number(a.name.endsWith(".perf")),
    )) {
      if (++scanned % 25 === 0)
        S("Reading " + scanned + " of " + files.length + " files…");
      try {
        if (!/\.(csv|perf)$/i.test(f.name)) {
          unsupported++;
          continue;
        }
        if (f.size > 10 * 1024 ** 2 || f.type === "text/html") throw Error();
        const r = /\.perf$/i.test(f.name)
          ? perf(new Uint8Array(await f.arrayBuffer()))
          : csv(await f.text(), f.name);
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
    const info = {
      fresh,
      files: files.length,
      valid: rows.length,
      duplicates: rows.length - fresh.length,
      unsupported,
      errors,
      warnings: [...new Set(warnings)],
    };
    const matches = rows.filter((r) => inSeason(r.scenario)).length;
    const names = [...new Set(rows.map((r) => courseName(r.scenario)))];
    try {
      if (rows.length && (!autoScan || fresh.length)) {
        await latest.current(fresh, {
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          files: info.files,
          duplicates: info.duplicates,
          failed: info.errors.length,
          warnings: info.warnings,
          source:
            [...new Set(info.fresh.map((r: Run) => r.source))].join(", ") ||
            "Rescan",
        });
      }
      I({ ...info, matches, names });
      S(
        !rows.length
          ? "No scores saved. Check the file details below."
          : errors.length
            ? "Some entries could not be read."
            : "Scan complete",
      );
      return true;
    } catch (err) {
      S(
        err instanceof Error
          ? "Could not save scores. " + err.message
          : "Import interrupted. Rescan to retry.",
      );
      return false;
    } finally {
      lock.current = false;
      B(false);
    }
  }
  async function folder(h: any, gesture = false, auto = false) {
    H(h);
    if (
      (await h.queryPermission({ mode: "read" })) !== "granted" &&
      (!gesture || (await h.requestPermission({ mode: "read" })) !== "granted")
    ) {
      S("Reconnect to Sync");
      return;
    }
    const cache = seen.current.get(h) || new Set<string>();
    const key = (f: File) => JSON.stringify([f.name, f.size, f.lastModified]);
    const files = (await scan(h)).filter((f) => !auto || !cache.has(key(f)));
    if (files.length && (await preview(files, auto))) {
      for (const f of files) cache.add(key(f));
      seen.current.set(h, cache);
    } else if (!files.length && !auto) S("No supported files found.");
  }
  const failed = () =>
    S(
      "Live connection unavailable. Use Upload Stats folder for a one-time import, or open this site directly in desktop Chrome or Edge.",
    );
  const restore = useEffectEvent((user: string) => {
    if (supportsDirectoryPicker())
      saved(user)
        .then((h) => h && folder(h))
        .catch(failed);
  });
  useEffect(() => {
    restore(id);
  }, [id]);
  const poll = useEffectEvent(async () => {
    if (!handle || lock.current || document.querySelector("dialog[open]"))
      return;
    const h = await saved(id);
    if (!h) {
      H(undefined);
      return;
    }
    await folder(handle, false, true);
  });
  useEffect(() => {
    const timer = setInterval(
      () => poll().catch(() => S("Folder unavailable. Reconnect to sync.")),
      15000,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <article>
      <h2>Import your Stats folder</h2>
      {handle && (
        <button
          type="button"
          onClick={async () => {
            await forget(id);
            H(undefined);
            S("Folder disconnected");
          }}
        >
          Disconnect folder
        </button>
      )}
      <p>
        Select FPSAimTrainer/FPSAimTrainer/stats/ to track new Stats.csv files.
        Use the same timezone as your game. For best results use one source per
        run. Files are parsed in this browser. Valid runs are saved immediately.
        Upload reads the folder once. Connect keeps it in sync. Connected
        folders are checked every 15 seconds while FRAME LAB is open. Background
        tabs may pause.
      </p>
      <p role="status">
        {handle && <b>{handle.name} · </b>}
        {status}
      </p>
      {info && (
        <section
          className={"outcome" + (!info.valid ? " problem" : "")}
          aria-live="polite"
        >
          <h2>
            {!info.valid
              ? "No valid runs"
              : info.fresh.length
                ? info.fresh.length + " new runs saved"
                : "Already imported"}
          </h2>
          <p>
            {info.files} files · {info.valid} valid runs · {info.duplicates}{" "}
            duplicates · {info.unsupported} unsupported · {info.errors.length}{" "}
            errors
          </p>
          {!!info.valid && (
            <>
              <p>
                {info.matches} of {info.valid} runs match Season 1.{" "}
                {info.valid > info.matches
                  ? "Other scores appear under Other scenarios."
                  : ""}
              </p>
              <p>
                {info.names.slice(0, 3).join(" · ")}
                {info.names.length > 3
                  ? " and " + (info.names.length - 3) + " more"
                  : ""}
              </p>
              <a href="#overview">View scores →</a>
              <a href="#benchmarks">View benchmarks →</a>
            </>
          )}
          {!info.valid && (
            <p>
              Choose the stats folder containing individual Challenge Stats.csv
              files. Extract ZIP archives first.
            </p>
          )}
          {!!(info.warnings.length + info.errors.length) && (
            <details open={!info.valid}>
              <summary>File details</summary>
              {Array.from(new Set<string>(info.errors.concat(info.warnings)))
                .slice(0, 10)
                .map((m) => (
                  <p key={m}>{m}</p>
                ))}
            </details>
          )}
        </section>
      )}
      <div className="folderActions">
        {"webkitdirectory" in document.createElement("input") && (
          <>
            <input
              ref={(node) => {
                picker.current = node;
                if (node) node.webkitdirectory = true;
              }}
              aria-label="Choose Stats directory"
              type="file"
              hidden
              multiple
              onChange={(e) => {
                void preview(Array.from(e.currentTarget.files || []));
                e.currentTarget.value = "";
              }}
            />
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              <UploadCloud />
              Upload Stats folder
            </button>
          </>
        )}
        {supportsDirectoryPicker() && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                connect(id)
                  .then((h) => folder(h))
                  .catch(failed)
              }
            >
              <FolderOpen />
              Connect Stats folder
            </button>
            {handle && (
              <button
                type="button"
                onClick={() => folder(handle, true).catch(failed)}
              >
                {status === "Reconnect to Sync" ? status : "Sync now"}
              </button>
            )}
          </>
        )}
      </div>
      {!supportsDirectoryPicker() && (
        <p>
          Live folder sync requires desktop Chrome or Edge. Upload your Stats
          folder or CSV files again to refresh on this browser.
        </p>
      )}
      <fieldset
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void droppedFiles(e.dataTransfer)
            .then((files) => preview(files))
            .catch(() =>
              S("Could not read the drop. Use Upload Stats folder."),
            );
        }}
      >
        <UploadCloud />
        <h2>Drop your Stats folder or files here</h2>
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
      </fieldset>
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
