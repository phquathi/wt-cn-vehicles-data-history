# Shared weapon-file dependency history

Generated 2026-12-11T08:35:40.132Z · repo `gszabi99/War-Thunder-Datamine` (master) · window since 2022-01-01T00:00:00Z · 186/186 manifest paths covered · 84 vehicles.

Scope: the 186 weapon, gun, ammunition, missile, sensor and weapon-preset `.blkx` files that the archive currently maps to Chinese vehicles, plus their full commit history and field-level value changes. This is a shared weapon dependency layer, not a per-vehicle dossier. It reads only public upstream data; nothing here asserts historical vehicle ownership of a file.

## 1. Exact counts

| Metric | Value |
| --- | --- |
| Manifest paths | 186 |
| Vehicles referenced (current-reference mapping) | 84 |
| Vehicle-path references | 296 |
| Paths with a change file | 186 |
| Paths with at least one change | 186 (0 with none) |
| Commit rows fetched (path × commit) | 2292 |
| Distinct commits | 197 |
| Blob requests (commits + pre-window baselines) | 2478 |
| Blobs retrieved (HTTP 200) | 2231 (90.03%) |
| Blobs explicitly missing (HTTP 404) | 247 |
| Blob fetch failures | 0 |
| Snapshots parsed | 2228 present + 3 zero-byte + 247 absent + 0 unavailable |
| Snapshot records (pre-window baselines + commits) | 2478 |
| Snapshots needing legacy normalization | 128 (59 root arrays, 1314 merge operations) |
| Snapshot comparisons (diffed pairs) | 2042 |
| Comparisons producing changes | 1811 (231 empty) |
| Within-channel comparisons | 1064 |
| Cross-channel comparisons | 978 |
| **Field-level changes (all)** | **167890** |
| — important (high + medium) | 36596 (21.8% of all) |
| — important and not a format artifact | 36534 |
| — gameplay-relevant (not cosmetic) | 67845 |
| — cosmetic (visual/sound/text/model) | 100045 (59.59%) |
| — content changes | 167559 |
| — format-conversion artifacts flagged | 62 |
| — presence records (file-created / file-absent / file-emptied / file-populated) | 269 |
| — within-channel changes | 104780 |
| — cross-channel changes | 62924 |
| Float changes suppressed by 1e-9 tolerance | 0 |
| Array reorder-only changes | 0 |
| Same-tag re-commit comparisons | 13 |
| Format-conversion-commit comparisons | 92 |
| Failed paths (stage 3) | 0 |

## 2. What was fetched

* Complete commit history per path from the GitHub REST API (`/repos/gszabi99/War-Thunder-Datamine/commits?path=…&since=2022-01-01T00:00:00Z&per_page=100`), paginated until a short page, authenticated with the local `gh` token. Stored oldest-first: `commits/<pathHash>.json`.
* The actual blob at every path-changing commit from `raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/<sha>/<path>`, plus one pre-window baseline (the parent of the oldest in-window commit). Gzip envelope cache: `cache/<pathHash>/<sha>.json.gz` with `httpStatus`, `sha256`, `byteLength`, `sourceUrl`, `rawText`.
* 404s are written as their own envelopes (`httpStatus: 404`, `missing: true`, `reason`) — an explicit record that the path does not exist in that build, never a silent skip.
* Zero-byte blobs (3 snapshots) are recorded as a distinct `empty` presence state (verified HTTP 200 with Content-Length 0 upstream), not as a fetch failure. 2 are immediately followed by the first populated snapshot (`file-populated`); none follows content (`file-emptied` = 0). A zero-byte snapshot is never diffed as a full-tree removal.
* Concurrency 6 with exponential backoff on 429/5xx (`Retry-After` / `x-ratelimit-reset`); each fetched blob is cached immediately, so a rerun resumes from disk and never re-fetches a cached SHA.

Cache footprint: 8.80 MiB gzipped across 2478 blob files; commits 1208 KiB; change files 275.54 MiB.

## 3. Importance triage

Every change carries `importance` (`high`/`medium`/`low`/`none`), `importanceCategory`, `importanceDomain` and `importanceReason`, derived from the leaf field name and value type. High covers the requested gameplay families: shotFreq/reload, bullets/burst/salvo/ammo counts, dispersion, missile range/speed/mach/overload/guidance/seeker/warhead/booster/launch limits, gun/ammo caliber/mass/speed/penetration/damage/explosive, and sensors/radar/IRST/RWR. Unclassified numeric fields are `medium` (kept for review); references, text, containers and presence records are `low`; sfx/sound/fx/anim/model/texture/color keys are `none` and flagged `cosmetic-field`. The classification is a field-name heuristic, not proof of gameplay effect; all raw changes are retained.

| Importance | Changes |
| --- | --- |
| `none` | 100045 |
| `low` | 31249 |
| `high` | 31177 |
| `medium` | 5419 |

| Category | Changes |
| --- | --- |
| `cosmetic` | 100045 |
| `structure` | 28394 |
| `ballistics-ammo` | 16778 |
| `missile` | 13499 |
| `other-numeric` | 5419 |
| `reference` | 1697 |
| `text` | 889 |
| `burst-salvo` | 318 |
| `dispersion` | 312 |
| `presence` | 269 |
| `sensor` | 247 |
| `fire-rate` | 23 |

| Domain | Changes |
| --- | --- |
| `visual` | 100045 |
| `firepower` | 30930 |
| `structure` | 28663 |
| `other` | 5419 |
| `reference` | 1697 |
| `text` | 889 |
| `sensor` | 247 |

Most frequent important leaf fields:

| Field | Important changes |
| --- | --- |
| `angles` | 1743 |
| `countPortion` | 1115 |
| `penetrationScale` | 979 |
| `radiusScale` | 869 |
| `ArmorPower500m` | 856 |
| `ArmorPower0m` | 841 |
| `ArmorPower100m` | 765 |
| `damageScale` | 738 |
| `ArmorPower1500m` | 733 |
| `mass` | 731 |
| `ArmorPower1000m` | 722 |
| `damageType` | 582 |
| `Cx` | 565 |
| `ArmorPower1450m` | 503 |
| `maxDistance` | 459 |
| `relativeVelHitShift` | 445 |
| `relativeVelArmorShift` | 436 |
| `HitPower1000m` | 430 |
| `ArmorPower2000m` | 398 |
| `rendinstDamageRadius` | 388 |

`important-changes.jsonl` flattens exactly these 36596 high/medium records (one JSON object per line, with field path, old/new values and types, version, date, channel, commit and source URLs) so an integration step does not need to parse the 276 MiB of full change files.

## 4. Change categories

**By change type**

| Key | Changes |
| --- | --- |
| `added` | 95827 |
| `modified` | 40141 |
| `removed` | 31458 |
| `type-changed` | 195 |
| `file-created` | 184 |
| `file-absent` | 83 |
| `file-populated` | 2 |

**By top-level section (field prefix)**

| Key | Changes |
| --- | --- |
| `bullet` | 49961 |
| `125mm_china_ATGM` | 5388 |
| `USSR_APDS_FS` | 3887 |
| `30mm_2a42_AP` | 3166 |
| `30mm_2a42_APDS_FS` | 2955 |
| `30mm_2a42_HE` | 2503 |
| `125mm_china_DTW_APDS_FS` | 2490 |
| `125mm_china_APDS_FS` | 2472 |
| `239mm_9m331_aam` | 2452 |
| `50cal_universal` | 2437 |
| `hispano_universal` | 2384 |
| `30mm_2a42_APDS` | 2332 |
| `12mm_usa_M2HB_common` | 2265 |
| `125mm_china_HE_VT` | 2250 |
| `30mm_2a72_AP` | 2240 |

**By channel transition**

| Key | Changes |
| --- | --- |
| `dev->dev` | 95001 |
| `live->dev` | 46194 |
| `dev->live` | 16730 |
| `live->live` | 9779 |
| `none->dev` | 141 |
| `none->live` | 45 |

**By noise flag**

| Key | Changes |
| --- | --- |
| `cosmetic-field` | 100045 |
| `cross-channel-comparison` | 62924 |
| `previous-snapshot-format-conversion` | 1490 |
| `file-absent-at-this-build` | 83 |
| `format-conversion-commit` | 56 |
| `same-version-recommit` | 45 |
| `baseline-before-window` | 22 |
| `scalar-to-pair-format-artifact` | 6 |
| `after-zero-byte-blob` | 2 |

**By target version major**

| Key | Changes |
| --- | --- |
| `2.54` | 47119 |
| `2.50` | 18059 |
| `2.46` | 15789 |
| `2.52` | 14627 |
| `2.27` | 11309 |
| `2.48` | 10910 |
| `2.19` | 5284 |
| `2.20` | 5004 |
| `2.26` | 3523 |
| `2.15` | 2800 |
| `2.13` | 2632 |
| `2.14` | 2624 |
| `2.40` | 2529 |
| `2.30` | 2355 |
| `2.49` | 2213 |

**By destination channel**

| Key | Changes |
| --- | --- |
| `dev` | 141336 |
| `live` | 26554 |

## 5. Dev/live separation

Channel is derived from `data/history/version-index-full.json`, never assumed:

* even minor → **dev** (`dev:<major>` cycle);
* odd minor → **live** when the commit date is on/after that major's official release date, otherwise **dev**.

Across 2478 snapshot records the 167890 changes split by destination channel: **dev 141336** · **live 26554** · **unknown 0**. Each comparison carries `fromChannel`/`toChannel`/`channelPair`/`series`, and every change repeats them.

Version attribution provenance: 2203 snapshots matched a `versions[].commitSha` exactly, 94 matched a version by commit message (datamine `_new_format` re-tags), 181 carry a message-only version (§8).

Rule-vs-index channel cross-check: of 2297 snapshots whose version appears in `version-index-full.json`, 2297 agree with the index channel and 0 disagree. The mandated parity/date rule is what labels every change; the index comparison is an audit, not a replacement.

Cross-channel comparisons are labelled `cross-channel-comparison` and are **not** evidence of a continuous live-server adjustment: they bracket a channel boundary. Consumers wanting a clean per-channel timeline should filter `series == "within-channel"`.

**Why cross-channel pairs occur (978/2042):** the datamine `master` branch alternates dev-build and live-build commits. A weapon file that exists only in dev builds is present in a dev commit and *absent* in the interleaved live commit (hence the 247 404s), then re-added in the next dev commit. The diff engine skips absent snapshots and compares the next present snapshot against the last present one, recording the absence itself as a `file-absent` / `file-created` presence change rather than fabricating a full-file removal.

## 6. Parsing, normalization and noise flags

* Files are ordinary JSON. The legacy datamine encoding (arrays of single-key objects, repeated keys grouped into arrays) is normalized recursively: 59 snapshots were root arrays and 128 needed 1314 merge operations in total. Counts are stored per snapshot (`normalization.mergesApplied`, `rootWasArray`).
* Diffs are recursive over objects, arrays and scalars. Arrays are aligned with an LCS anchor pass and equal-length gaps are paired, so a replaced element reports as one `modified` change instead of an unrelated remove+add pair. Pure reorders report one `reordered` change flagged `array-reorder`.
* **Array index semantics:** an `added`/`removed` record at `[i]` means the element at index `i` of the destination/source array was unpaired by the LCS alignment, not that index `i` was absent from the other snapshot — with an insertion or deletion a shifted element can occupy the same index. `modified` records always carry the exact values found at that path in both blobs. To reconstruct a build state, read the cached blob rather than replaying index deltas.
* No field is dropped: new keys are `added` with their full value (large containers also emit a `containerSummary` record plus one record per leaf), removed keys are `removed`, kind flips are `type-changed`.
* Numeric comparison uses `|a−b| ≤ 1e-9·max(1,|a|,|b|)`; below it a float change is suppressed and counted, above it the change is kept. Strings, booleans and nulls compare exactly.
* Noise flags: `cross-channel-comparison`, `format-conversion-commit`, `previous-snapshot-format-conversion`, `same-version-recommit`, `empty-container-format-artifact`, `scalar-to-pair-format-artifact`, `array-reorder`, `null-to-null`, `whitespace-only`, `minor-float-change`, `file-absent-at-this-build`, `zero-byte-file-at-this-build`, `after-zero-byte-blob`, `baseline-before-window`, `cosmetic-field`.

Format artifacts are flagged, not deleted: legacy↔modern conversion rewrites empty objects as `[]` and single per-side scalars as two-element arrays. 62 changes carry a format-artifact flag.

## 7. Most-changed and most-important paths

| Path | Weapon file | Vehicles | Commits | Changes | Important | Within ch. | Cross ch. | First → last commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `12_7mm_m2_hb_user_machinegun_a127731bef` | 12_7mm_m2_hb_user_machinegun.blkx | 3 | 38 | 10523 | 3028 | 5217 | 5305 | 2022-06-27 → 2026-12-04 |
| `cannonhispano404_ad2ada8dd4` | cannonhispano404.blkx | 1 | 73 | 9648 | 2850 | 7607 | 2040 | 2022-03-11 → 2026-12-04 |
| `gunbrowning50_early_3026c5b83a` | gunbrowning50_early.blkx | 1 | 39 | 9326 | 1721 | 6020 | 3305 | 2022-03-11 → 2026-12-04 |
| `125mm_zpt_98_user_cannon_42d2eb633e` | 125mm_zpt_98_user_cannon.blkx | 4 | 80 | 9322 | 2517 | 5194 | 4127 | 2022-03-11 → 2026-12-04 |
| `30mm_zpz02_user_cannon_c560c6b58e` | 30mm_zpz02_user_cannon.blkx | 1 | 37 | 8738 | 754 | 7563 | 1174 | 2023-04-04 → 2026-12-04 |
| `gunbrowning30_usaaf_48e28a1e16` | gunbrowning30_usaaf.blkx | 1 | 37 | 6532 | 907 | 4240 | 2291 | 2022-06-27 → 2026-12-04 |
| `cannongsh_23l_c5b7959ced` | cannongsh_23l.blkx | 1 | 63 | 6353 | 1377 | 5230 | 1122 | 2022-03-11 → 2026-12-04 |
| `30mm_zpt_99_user_cannon_8afafb8c13` | 30mm_zpt_99_user_cannon.blkx | 2 | 19 | 6024 | 289 | 5250 | 773 | 2024-03-01 → 2026-12-04 |
| `125mm_type_99a_user_cannon_21d0776677` | 125mm_type_99a_user_cannon.blkx | 2 | 70 | 5981 | 1425 | 2287 | 3692 | 2022-06-06 → 2026-12-04 |
| `125mm_l54_cn_user_cannon_8e147357d0` | 125mm_l54_cn_user_cannon.blkx | 1 | 53 | 5771 | 1331 | 2297 | 3473 | 2022-12-20 → 2026-12-04 |
| `gunmac34_72bacd9133` | gunmac34.blkx | 1 | 34 | 5132 | 679 | 3316 | 1815 | 2022-06-27 → 2026-12-04 |
| `125mm_2a46_m1_t_80ud_user_cannon_95b08d67a0` | 125mm_2a46_m1_t_80ud_user_cannon.blkx | 1 | 29 | 3522 | 740 | 1015 | 2506 | 2024-03-01 → 2026-12-04 |

Highest important-change counts:

| Path | Weapon file | Vehicles | Important changes |
| --- | --- | --- | --- |
| `12_7mm_m2_hb_user_machinegun_a127731bef` | 12_7mm_m2_hb_user_machinegun.blkx | 3 | 3028 |
| `cannonhispano404_ad2ada8dd4` | cannonhispano404.blkx | 1 | 2850 |
| `125mm_zpt_98_user_cannon_42d2eb633e` | 125mm_zpt_98_user_cannon.blkx | 4 | 2517 |
| `gunbrowning50_early_3026c5b83a` | gunbrowning50_early.blkx | 1 | 1721 |
| `239mm_9m331_user_cannon_171a4fdcd5` | 239mm_9m331_user_cannon.blkx | 1 | 1464 |
| `152mm_hj_9_launcher_user_cannon_be605ca01b` | 152mm_hj_9_launcher_user_cannon.blkx | 1 | 1458 |
| `125mm_type_99a_user_cannon_21d0776677` | 125mm_type_99a_user_cannon.blkx | 2 | 1425 |
| `cannongsh_23l_c5b7959ced` | cannongsh_23l.blkx | 1 | 1377 |
| `130mm_fb_10_rocket_launcher_e208537531` | 130mm_fb_10_rocket_launcher.blkx | 1 | 1375 |
| `125mm_l54_cn_user_cannon_8e147357d0` | 125mm_l54_cn_user_cannon.blkx | 1 | 1331 |
| `12_7mm_qjc_88a_user_machinegun_dbf895e1c3` | 12_7mm_qjc_88a_user_machinegun.blkx | 11 | 1326 |
| `12_7mm_nsv_user_cannon_1d5544bce1` | 12_7mm_nsv_user_cannon.blkx | 1 | 1324 |

Representative high-importance changes (latest 10):

| Date | Version | Channel | File | Type | Field | Old → New |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-10 | 2.62.0.33 | dev | 140mm_red_arrow_12_rocket_launchr_user_cannon.blkx | modified | `rocket.CxK` | 1.75 → 1.65 |
| 2026-12-10 | 2.62.0.33 | dev | 140mm_red_arrow_12_rocket_launchr_user_cannon.blkx | modified | `rocket.caliber` | 0.14 → 0.127 |
| 2026-12-10 | 2.62.0.33 | dev | 140mm_red_arrow_12_rocket_launchr_user_cannon.blkx | modified | `rocket.cumulativeDamage.armorPower` | 1200 → 800 |
| 2026-12-07 | 2.62.0.25 | dev | 130mm_fb_10_rocket_launcher.blkx | added | `130mm_fb_10_aam.bullet.rocket.guidance.opticalSeeker.backGroundFactor` | null → 0.47265625 |
| 2026-12-07 | 2.62.0.25 | dev | 130mm_fb_10_rocket_launcher.blkx | modified | `130mm_fb_10_aam.bullet.rocket.guidance.opticalSeeker.rangeBand1` | 9000 → 6765 |
| 2026-12-07 | 2.62.0.25 | dev | 130mm_fb_10_rocket_launcher.blkx | added | `130mm_fb_10a_aam.bullet.rocket.guidance.opticalSeeker.backGroundFactor` | null → 0.47265625 |
| 2026-12-04 | 2.62.0.21 | dev | 239mm_9m331_user_cannon.blkx | added | `239mm_9m331_aam.bullet.rocket.shatterDamage.breachConeAngle` | null → 45 |
| 2026-12-04 | 2.62.0.21 | dev | 239mm_9m331_user_cannon.blkx | added | `bullet.rocket.shatterDamage.breachConeAngle` | null → 45 |
| 2026-12-04 | 2.62.0.21 | dev | 151mm_qn502cdd_rocket_launcher.blkx | removed | `bullet.rocket.guidance.guidanceAutopilot.accelControlDiff` | 0.0008 → null |
| 2026-12-04 | 2.62.0.21 | dev | 151mm_qn502cdd_rocket_launcher.blkx | removed | `bullet.rocket.guidance.guidanceAutopilot.accelControlIntg` | 0.025 → null |

## 8. Unresolved and caveated cases

1. **247 blobs are explicitly missing (404).** They are expected build-presence absences, not failures: dev-only files do not exist in live builds. Every one is listed in `summary.json` → `missingBlobs.byPath` with commit SHAs and versions.
2. **73 snapshots have a low-confidence channel.** Their major is outside the version-index range, so no official release date exists; parity still resolves them, but the dev/live status is not verifiable from project data. Listed in `summary.json` → `unresolved.lowConfidenceChannelSnapshots`.
3. **181 snapshots have a version attested only by the commit message** (`message-parse-not-in-index`), e.g. `2.25.1.57` (a known `version-index-full.json` gap) and pre-index builds. No version was invented: each is verbatim from the commit message.
4. **Every path has one pre-window baseline snapshot** (parent of its oldest in-window commit): 22 baselines contain a blob and start a comparison flagged `baseline-before-window` (outside the 2022-01-01+ window); 163 are 404 and 1 zero-byte, so they start no content diff.
5. **13 comparisons pair two commits with the same version tag** (same-tag re-commit); flagged `same-version-recommit`.
6. **Vehicle mapping is current-reference only.** `vehicles` in each change file comes from the manifest, i.e. the archive current mapping of that file to a vehicle. Files can be renamed, re-used or shared across vehicles over time; this dataset does not prove historical ownership.
7. **Path renames are not followed.** History is queried for the exact current path, so a file that previously lived under another name/extension only shows history from the point it took its current path.
8. **231 comparisons are real no-ops** — the commit touched the path without changing content.
9. **Importance is a heuristic label.** It is derived from field names and value types; it is not a claim that every high-tier numeric change is visible in game or that every cosmetic change is inert. Raw changes and raw diff counts are always retained.

## 9. Artifact layout

```
data/history/shared/weapons/
  summary.json                     # counts, categories, vehicle coverage, per-path index, missing blobs, failures
  REPORT.md                        # this file
  changes/<pathHash>.json          # path + vehicles + coverage + snapshots + comparisons + every field-level change
  important-changes.jsonl          # one compact line per high/medium (non-cosmetic) change, for integration
  commits/<pathHash>.json          # paginated commit history for the path (oldest-first)
  cache/<pathHash>/<sha>.json.gz   # gzipped blob envelope (rawText) or explicit 404 record
  cache/<pathHash>/_index.json     # per-path blob order/status index
  _scripts/                        # reproducible pipeline (01 commits, 02 blobs, 03 changes, 04 summary, 05 important jsonl)
  _state/                          # stage progress, totals and failure records
```

Re-run with `node data/history/shared/weapons/_scripts/01-commits.mjs`, `02-blobs.mjs`, `03-changes.mjs`, `04-summary.mjs`, `05-important.mjs`; each stage is idempotent and resumes from existing files.
