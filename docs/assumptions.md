# Import boundaries
1. Current Stats.csv layouts need validation against real files. Explicit timestamps require a timezone or epoch milliseconds. If a summary has no timestamp, a matching Scenario - Challenge - YYYY.MM.DD-HH.MM.SS Stats.csv filename supplies the local time with a warning. It may refer to completion. Use the game machine’s timezone.
2. Undocumented webapp endpoints may change. The integration is disabled and has no network implementation.
3. No documented third-party OAuth or API flow for KovaaK’s was verified.
4. File System Access support and permission behavior vary by browser and version.
5. Persistent handles do not imply permanent permission.
6. FRAME LAB cannot continuously monitor KovaaK’s files after the browser is fully closed without locally installed software.
7. Public leaderboard data cannot be assumed to include full personal history.

[Vendor schema](https://wiki.kovaaks.com/performance.proto) defines v1 wire fields. UTC milliseconds follow [community observations](https://github.com/voidfill/aimcurve/blob/main/docs/perf-format.md). Only synthetic fixtures were tested. Score deltas may differ from a posted final score. Missing shot or duration data may prevent deduplication across formats. Prefer performances alone over paired CSV and PERF imports.
