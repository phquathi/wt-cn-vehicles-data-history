# Shared flight-model (FM) dependency history

Generated 2026-12-11T06:59:09.063Z · repo `gszabi99/War-Thunder-Datamine` (master) · window since 2022-01-01T00:00:00Z · 42/42 manifest paths covered.

Scope: the 42 `.blkx` flight-model files that the archive currently maps to Chinese vehicles, plus their full commit history and field-level value changes. This is a shared FM dependency layer, not a per-vehicle dossier. It reads only public upstream data; nothing here asserts historical vehicle ownership of a file.

## 1. Exact counts

| Metric | Value |
| --- | --- |
| Manifest paths | 42 |
| Paths with a change file | 42 |
| Paths with at least one change | 42 (0 with none) |
| Commit rows fetched (path × commit) | 464 |
| Distinct commits | 128 |
| Blob requests (commits + baselines) | 506 |
| Blobs retrieved (HTTP 200) | 438 (86.56%) |
| Blobs explicitly missing (HTTP 404) | 68 |
| Blob fetch failures | 0 |
| Snapshots parsed | 438 present + 68 absent + 0 unavailable |
| Snapshot comparisons (diffed pairs) | 396 |
| Comparisons producing changes | 324 (72 empty) |
| Within-channel comparisons | 226 |
| Cross-channel comparisons | 170 |
| **Field-level changes (all)** | **20385** |
| — content changes | 20200 |
| — format-conversion artifacts flagged | 114 |
| — presence records (file-created / file-absent) | 71 |
| — within-channel changes | 11834 |
| — cross-channel changes | 8509 |
| Float changes suppressed by 1e-9 tolerance | 0 |
| Array reorder-only changes | 0 |
| Presence transitions (file added/absent) | 71 |
| Same-tag re-commit comparisons | 3 |
| Format-conversion-commit comparisons | 42 |

## 2. What was fetched

* Commit history per path from the GitHub REST API (`/repos/gszabi99/War-Thunder-Datamine/commits?path=…&since=2022-01-01T00:00:00Z&per_page=100`), paginated until a short page, authenticated with the local `gh` token. Stored oldest-first so diffs read chronologically: `commits/<pathHash>.json`.
* The actual blob at every path-changing commit from `raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/<sha>/<path>`, plus one pre-window baseline (the parent of the oldest in-window commit). Gzip-cached as JSON envelopes: `cache/<pathHash>/<sha>.json.gz` with `httpStatus`, `sha256`, `byteLength`, `sourceUrl`, `rawText`.
* 404s are written as their own envelopes (`httpStatus: 404`, `missing: true`, `reason`) — an explicit record of "this path does not exist in that build", never silently skipped.
* Concurrency 6, exponential backoff on 429/5xx with `Retry-After` / `x-ratelimit-reset` handling, and per-path progress files so nothing is re-fetched.

Cache footprint: 3.76 MiB gzipped across 506 blob files; commits 245 KiB; change files 27.93 MiB.

## 3. Change categories

**By change type**

| Key | Changes |
| --- | --- |
| `added` | 9871 |
| `removed` | 5234 |
| `modified` | 5162 |
| `type-changed` | 47 |
| `file-created` | 42 |
| `file-absent` | 29 |

**By FM top-level section (field prefix)**

| Key | Changes |
| --- | --- |
| `Aerodynamics` | 6294 |
| `EngineType0` | 3968 |
| `Autopilot` | 2333 |
| `Engine0` | 2055 |
| `PropellerType0` | 835 |
| `Mass` | 739 |
| `Gear` | 487 |
| `Passport` | 441 |
| `Propeller0` | 385 |
| `PropellerType1` | 383 |
| `Engine1` | 332 |
| `Instructor` | 330 |
| `Propeller1` | 322 |
| `Focus` | 215 |
| `AvailableControls` | 133 |

**By channel transition**

| Key | Changes |
| --- | --- |
| `dev->dev` | 9114 |
| `dev->live` | 6524 |
| `live->live` | 2720 |
| `live->dev` | 1985 |
| `none->dev` | 34 |
| `none->live` | 8 |

**By noise flag**

| Key | Changes |
| --- | --- |
| `cross-channel-comparison` | 8509 |
| `previous-snapshot-format-conversion` | 1301 |
| `format-conversion-commit` | 86 |
| `same-version-recommit` | 40 |
| `file-absent-at-this-build` | 29 |
| `scalar-to-pair-format-artifact` | 28 |
| `baseline-before-window` | 3 |
| `empty-container-format-artifact` | 3 |
| `minor-float-change` | 1 |

**By target version major**

| Key | Changes |
| --- | --- |
| `2.19` | 3301 |
| `2.18` | 2780 |
| `2.25` | 2471 |
| `2.58` | 2368 |
| `2.30` | 1591 |
| `2.34` | 1148 |
| `2.31` | 1106 |
| `2.21` | 974 |
| `2.52` | 820 |
| `2.17` | 459 |
| `2.62` | 450 |
| `2.60` | 378 |
| `2.54` | 350 |
| `2.53` | 292 |
| `2.28` | 210 |

**By destination channel**

| Key | Changes |
| --- | --- |
| `dev` | 11133 |
| `live` | 9252 |

## 4. Dev/live separation

Channel is derived from `data/history/version-index-full.json`, never assumed:

* even minor → **dev** (`dev:<major>` cycle);
* odd minor → **live** when the commit date is on/after that major's official release date, otherwise **dev**.

Across 506 snapshots the 20385 changes split by destination channel: **dev 11133** · **live 9252**. Each comparison carries `fromChannel`/`toChannel`/`channelPair`/`series`, and every change repeats them so it is filterable standalone.

Version attribution provenance: 444 snapshots matched a `versions[].commitSha` in the index exactly, 42 matched a version by commit message (datamine `_new_format` re-tags), and 20 have a message-only version (see §7).

Cross-channel comparisons are labelled `cross-channel-comparison` and are **not** evidence of a continuous live-server progression: they bracket a channel boundary (typically the last dev build of a major against the first live build). Consumers wanting a clean per-channel timeline should filter `series == "within-channel"`.

**Why cross-channel pairs are frequent (170/396):** the datamine `master` branch alternates commits of dev-server builds and live builds. A vehicle that exists only in dev builds is present in a dev commit and *absent* in the interleaved live commit (hence the 68 404s), then re-added in the next dev commit. The diff engine therefore skips absent snapshots and compares the next present snapshot against the last present one, recording the absence itself as a `file-absent` / `file-created` presence change. Without that, every live commit would fabricate a full-file removal.

## 5. Parsing, normalization and noise flags

* Files are ordinary JSON. The legacy datamine encoding (arrays of single-key objects, repeated keys grouped into arrays) is normalized recursively; 7 snapshots needed a merge. Normalization counts are stored per snapshot (`normalization.mergesApplied`, `rootWasArray`).
* Diffs are recursive over objects, arrays and scalars. Arrays are aligned with an LCS anchor pass and equal-length gaps are paired, so a replaced element reports as one `modified` change instead of an unrelated remove+add pair. Arrays whose elements are merely reordered report a single `reordered` change flagged `array-reorder`.
* No field is dropped: unknown/new keys are emitted as `added` with their full value (large containers also emit a `containerSummary` record plus one record per leaf), removed keys as `removed`, kind flips as `type-changed`.
* The 1e-9 tolerance is applied to numeric comparisons only (`|a−b| ≤ 1e-9·max(1,|a|,|b|)`); below it a float change is suppressed and counted, above it the change is kept. Strings, booleans and nulls use exact comparison.
* Noise flags: `cross-channel-comparison`, `format-conversion-commit`, `previous-snapshot-format-conversion`, `same-version-recommit`, `empty-container-format-artifact`, `scalar-to-pair-format-artifact`, `array-reorder`, `null_vs_absent`-style `null-to-null`, `whitespace-only`, `minor-float-change`, `file-absent-at-this-build`, `baseline-before-window`.

Format artifacts are flagged, not deleted: legacy↔modern conversion rewrites empty objects as `[]` and single "per-side" scalars as two-element arrays. 114 changes carry a format-artifact flag.

## 6. Most-changed paths

| Path | FM file | Commits | Changes | Within ch. | Cross ch. | First → last commit |
| --- | --- | --- | --- | --- | --- | --- |
| `z_9wa_b67b7dd946` | z_9wa.blkx | 14 | 2826 | 51 | 2773 | 2022-09-07 → 2025-09-23 |
| `z_11wa_989af80ad0` | z_11wa.blkx | 22 | 2768 | 2756 | 5 | 2022-09-02 → 2025-09-23 |
| `jh_7a_bac26575c3` | jh_7a.blkx | 14 | 2729 | 1614 | 1114 | 2023-10-24 → 2026-06-24 |
| `f-84g_abee4c123f` | f-84g.blkx | 12 | 2427 | 2333 | 93 | 2022-06-27 → 2026-09-04 |
| `d_510_95ce7f8382` | d_510.blkx | 6 | 2123 | 2122 | 0 | 2022-06-27 → 2024-02-02 |
| `f_5e_aidc_b87a855de1` | f_5e_aidc.blkx | 16 | 1439 | 45 | 1391 | 2022-06-03 → 2026-03-02 |
| `q_5l_9f99f57634` | q_5l.blkx | 21 | 1376 | 376 | 996 | 2022-10-14 → 2026-10-30 |
| `z_10_ab203cdeff` | z_10.blkx | 25 | 671 | 64 | 603 | 2022-09-06 → 2026-12-04 |
| `f_47n_25_re_china_a884ba2e99` | f_47n_25_re_china.blkx | 10 | 562 | 561 | 0 | 2024-06-03 → 2026-12-04 |
| `f_16a_block_20_mlu_c517ccdaab` | f_16a_block_20_mlu.blkx | 24 | 498 | 97 | 400 | 2022-12-13 → 2026-03-02 |

## 7. Unresolved and caveated cases

1. **68 blobs are explicitly missing (404).** They are expected absences, not failures: dev-only FM files do not exist in live builds. Every one is listed in `summary.json` → `missingBlobs.byPath` with its commit SHAs.
2. **4 snapshots have a low-confidence channel.** Their major is outside the version-index scope (pre-2.17: 2.15.1.141/142/143/151) so no official release date exists; the parity rule still resolves them, but the dev/live status is not verifiable from project data. All 4 are *absent* (404) snapshots, so none is ever a content side of a comparison — the label only reaches `file-absent` presence records. Listed verbatim in `summary.json` → `unresolved.lowConfidenceChannelSnapshots`.
3. **20 snapshots have a version attested only by the commit message** (`message-parse-not-in-index`): 14 × `2.25.1.57` — which `version-index-full.json` itself lists under `tagIndex.missingFromMaster`, a known index gap — plus 6 pre-scope builds (2.15.1.141/142/143/151, 2.16.0.29/32) that predate the index window starting at 2.17.0.8. No version was invented: each is taken verbatim from the commit message.
4. **3 comparisons pair two commits with the same version tag** (datamine "same tag re-committed" cases); these are flagged `same-version-recommit` and are usually format conversions.
5. **Vehicle mapping is current-reference only.** `vehicles` in each change file comes from the manifest, i.e. the archive current mapping of that file to a vehicle. Files can be renamed, re-used or shared across vehicles over time; this dataset does not prove historical ownership.
6. **Path renames are not followed.** History is queried for the exact current path, so a file that previously lived under another name/extension only shows history from the point it took its current path.
7. **Empty comparisons (72) are real no-ops** — the commit touched the path (e.g. re-adding an identical blob after a live-build commit) without changing content.

## 8. Artifact layout

```
data/history/shared/flightmodels/
  summary.json                     # this report's data: counts, categories, per-path index, failures
  REPORT.md                        # this file
  changes/<pathHash>.json          # metadata + snapshots + comparisons + every field-level change + vehicles
  commits/<pathHash>.json          # paginated commit history for the path (oldest-first)
  cache/<pathHash>/<sha>.json.gz   # gzipped blob envelope (rawText) or an explicit 404 record
  cache/<pathHash>/_index.json     # per-path blob order/status index (baseline then commits)
  _scripts/                        # reproducible pipeline (01 commits, 02 blobs, 03 changes, 04 summary)
  _state/                          # stage progress, totals and failure records
```

Re-run with `node data/history/shared/flightmodels/_scripts/01-commits.mjs`, `02-blobs.mjs`, `03-changes.mjs`, `04-summary.mjs` (each stage is idempotent and resumes from what already exists).
