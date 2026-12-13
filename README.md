# FRAME LAB

**[Open FRAME LAB](https://frame-lab-framexman.framexman887291.chatgpt.site)**

A private journal for mouse-control scores. The public dashboard opens your browser-local workspace. Your nine-course Season 1 routine takes 30 minutes and shows personal bests as you import scores. Browser data does not travel between devices or origins. Export before clearing site storage or moving hosts.

## Architecture and setup
Next.js App Router exports a static shell. React renders the interactive dashboard with Tailwind, Lucide and Recharts. Hash navigation works without rewrites. Install Node 24, run `npm ci` and `npm run dev`, then open http://localhost:3000. Run `npm run build` to export out/. No credentials are required for local storage.

## Private accounts
Create separate Supabase projects for development, previews and production. Apply supabase/migrations/001_frame.sql once per fresh project with the SQL editor. Enable email magic links, configure SMTP, set the Site URL and allow the exact callback origins. Copy .env.example to .env.local. Set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY at build time. Never set a service role key. Missing either value currently selects local mode. KOVAAKS_WEB_API_ENABLED defaults to false.

With these variables the UI requires an emailed link for private records. A fresh link restores access without a password. The static shell and synthetic demo remain public. PostgreSQL authenticates writes through Supabase, checks ownership via auth.uid() on every table and enforces unique user/fingerprint pairs. Security-invoker functions batch inserts and clear application data. Settings exports JSON, controls future extra event totals and deletes application rows after confirmation. The login remains.

## Complete Aim V2 · Season 1
Open **Stats folder**. Select **Upload Stats folder** for a single scan or drop the folder into the import area. For ongoing updates, select **Connect Stats folder** in desktop Chrome or Edge. Choose FPSAimTrainer/FPSAimTrainer/stats/. This grants read-only access. Other scenarios remain in History and Analytics without changing the nine-course routine. All dashboard views share the same folder watcher. It checks every 15 seconds when the browser allows it. Closing the browser stops checks. Open Import to reconnect, rescan manually or disconnect. Other browsers can upload files or a folder again.

### Scoresheet and rank
Benchmarks opens on **Targets**. The next rank cell fills as your personal best moves between two thresholds. A score halfway from Iron to Bronze shows 50% in Bronze. Progress toward Iron starts at zero. Use Scores for numeric gaps and Trends for recent averages, change and variation. Select a scenario to inspect its thresholds or open Analytics. Category cards filter the scoresheet. All Season 1 ranks use personal bests from the available history and are independent of the chart date range. No reimport is required.

- **Source** — [Voltaic KovaaK’s Season 5 Novice](https://voltaic.gg/benchmarks/kovaaks_s5) provides the reference scores for Raw Control, Controlsphere, Ground and Aether from Iron through Gold. FRAME LAB uses 80% of those values. Across all tiers, tracking cutoffs are 20% lower and clicking cutoffs are 20% higher than the initial Season 1 values. Switching remains unchanged. These targets are custom and have no percentile calibration. See [benchmark definitions](lib/benchmark.ts).
- **Energy** — Iron starts at 100, each tier adds 100, and Frame caps the scale at 1,000. Interpolate linearly between targets starting at zero. For example, Raw Control at 1,870 is midway between Iron and Bronze and yields 150 energy.
- **Season rank** — Average energy within Tracking, Clicking and Switching, then weight each represented category equally. Displayed energy rounds down. Unplayed courses are excluded and the result is provisional until all nine have scores. Complete rank is the highest tier reached on all nine. This custom system does not grant an official Voltaic rank.
- **Insights** — Closest rank uses the smallest gap divided by the target. Biggest change compares the latest five attempts with the prior five by absolute percentage change. Most consistent uses the smallest coefficient of variation over five runs. Undefined comparisons are excluded.
- **Other scenarios** — These still use the original personal ladder starting at the first positive score and increasing by 5% of that score per tier. They do not affect Season 1.

## File formats
Log runs manually or open Import. For an alternative source, select .perf files from FPSAimTrainer/FPSAimTrainer/performances/. Use the stats/ folder for supported CSV files. Example:

    scenario,started_at,score,accuracy
    Grid,2026-06-01T14:00:00Z,420,88.2

Files up to 10 MiB are parsed locally. Read-only folder handles live in IndexedDB. Reopen Import to scan or reconnect. Imports save valid runs immediately and report duplicates and errors. Avoid mixing both sources for the same run. SHA-256 hashes use scenario hash or name, normalized UTC start, score, duration and shot counts. No complete files are sent. See [assumptions](docs/assumptions.md).

Charts group UTC days. Rolling scores use up to five attempts. The chart average uses five active days. SD is population SD. CV divides by absolute mean. Undefined comparisons show a dash. Save a baseline snapshot to freeze it against older imports. Session ratings are self-reported. Sessions link existing runs in the selected interval.

## Verification and release
Run `npm test` (synthetic parser and statistics tests plus actual migration on PGlite with simulated auth roles), `npm run lint`, `npx tsc --noEmit` and `npm run build`. Block release on policy failure. For browser tests install Playwright Chromium and run `npx playwright test` against a disposable local-mode dev server. The optional auth test needs TEST_AUTH_URL, TEST_AUTH_EMAIL and TEST_INBOX_ENDPOINT returning JSON with a fresh url from the isolated test inbox. Never point tests at production.

Import Framexman/frame-lab in Vercel with the Next.js preset, main as production and automatic PR previews. Configure the two public variables separately for each environment. Verify login, insert, duplicate rejection and cross-user denial on a disposable Supabase project before enabling cloud data. Redeploy after changes.

## Remaining limitations
Hosted Supabase and Vercel require account configuration. Cloud dashboard reads at most the newest 5,000 runs in pages of 500. Statistics and PBs are limited to loaded rows. JSON export queries every page. Local datasets are held in browser memory. Large collections need server aggregates and paged search. No background daemon, leaderboard calls, custom rate limiter or hardened CSP. Review real export samples and run browser and hosted auth tests before production use.

## Checking an import
After selecting a folder, check the saved count and open **View scores**. Overview follows the newest run in a fresh import and starts with all dates. Benchmarks separates the Season 1 board from Other scenarios. Matching ignores spacing, punctuation and case but preserves differences such as difficulty and target size.

If an older upload showed no results, select the same folder again. The parser now handles mixed Windows and Unix line endings within a single Stats.csv. Duplicate fingerprints are skipped. If zero scores are recognized, expand File details to see which files failed. Use the same browser profile and site address to access previously saved data.
