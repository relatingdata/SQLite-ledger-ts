# Review 2 of requirements traceability

- **Reviewed at commit:** cc7c3e3 (`eb72ce6..cc7c3e3`: review 1's findings settled, D-6 fixed)
- **By:** an independent reviewer (Claude, a separate session given only the repository and the review's instructions; it took no part in making the change)
- **On:** 28 December 2026
- **Verdict:** changes needed

## How each finding was settled

Every new gate case was run against the gate as it was at cc7c3e3, and each one failed there.

| # | Severity | Finding | Settled by |
|---|---|---|---|
| 1 | critical | Changing the quarantine location releases all held stock (`quarantined?` compares with the location named now). | D-6 found again (its register entry rewritten, still critical). Reproduced in D-6's test, seen to fail; `setQuarantineLocation` refuses another location while any report holds stock. |
| 2 | critical | A stock take at the quarantine location writes held stock off without `require-on-hand`. | Reproduced in D-6's test, seen to fail. `stock-take` refuses a count at the quarantine location that differs from what is held. |
| 3 | major | A held reagent lot can still be used in an inspection. | Reproduced in D-6's test, seen to fail. `useInInspection` refuses a reagent at the quarantine location. |
| 4 | major | The register and pm-core-middleware say D-6's fix covers every route; the D-6 test leaves out dispatch, issue and assembly. | The register and pm-core-middleware list every route now. D-6's test also covers dispatch, issue and assembly (these were already refused). |
| 5 | minor | Stock can be moved or bought into the quarantine location with no report; FR-20j.13 leaves out rework. | Reproduced in D-6's test, seen to fail. `require-not-into-quarantine` refuses a purchase, receipt, transfer or assembly into the quarantine location. FR-20j.13 now names rework and counting, and FR-20j.19 and FR-20j.20 are new, all verified by D-6's test. |
| 6 | major | A fixture is counted as always running though `make test` runs fixtures on the API path, where browser steps are skipped: FR-20k.22's only check, and the fixture citations of FR-20k.6/7/10/19, FR-20h.6, FR-20g.3, FR-20i.1 and FR-20j.18, never run in CI. | A standalone test cites under `Verifies:` only what its rows check on the API path; what only its browser steps check goes under `Verifies in the browser:`, shown in the matrix but not counted. The gate refuses a `Verifies:` with no API-path check. FR-20k.22 is withdrawn: the screen shows FR-20k.12's data, cited in the browser by quality-review. Whether to run browser tests in CI is left to the owner. |
| 7 | minor | Only the last comment before a test is read, so a `Verifies:` continued on a second line, or followed by a note, is silently dropped. | A citation is the last of the line comments touching its test. It may go on over lines that end in commas, with a note above it. A note or a commented-out test after it is refused with a clear reason. |
| 8 | minor | Untagged words can hide under an unnumbered `###` or `####` heading within a numbered section, or in a `~~~` or indented fence. | A numbered section runs to the next heading of its level or above. Untagged words under any heading within it are refused, and a numbered section with tags may hold no code block; ``` and ~~~ fences are recognised indented up to three spaces. |
| 9 | minor | Test files that make never runs (`.test.mjs`, `.test.js`, untracked) count as verifiers. | Only .test.ts files count. A test also counts only if its `test` is node:test's and its function is not empty. |
| 10 | minor | A leading-zero tag is a new requirement; prose in a citation counts; an empty or shadowed `test()` counts; numbering order is not checked. | Leading zeros, prose in a citation, a citation trailing another statement or parted by a blank line, and numbers out of order or with a gap are all refused. Deleting a requirement with its citation is a change under change control: reviewed, not gated. |
| 11 | major | Citations that claim more than their tests check: FR-20k.1/2/3/6/13/16/18/19, FR-20i.1/3/4, FR-20h.5/6, FR-20g.1/3, FR-20j.2/11/18. FR-20k.3's test shows a lot from the lab used at the kitchen succeeding. | Each citation was rechecked against its requirement's words. FR-20k.3 is reworded (a lot is used from where it is said to be kept), and so are FR-20k.13 and FR-20h.5. New checks: batch-record order across receiving and in-process; a false positive; z of exactly ±2 at five inspections, flagged, and at four, not; on hand at the quarantine location after a hold; a document given again under the same name kept as another. Fixture citations are cut to what their API-path rows check. |
| 12 | — | Review 1's findings: 1, 5, 7, 9, 11, 12 settled; 2, 3, 4, 6, 8, 10 partly (rows 6 to 11 above). | See rows 6 to 11. |
| 13 | observation | A return of stock held by hand needs its supplier named; not documented. | The supplier for a return is the report's, else the one named; refused without one (pm-core-middleware). No change. |

## The report

### Scope

Read the review-1 record, the diff, scripts/traceability.ts, check-traceability.mts and its tests, scripts/defects.ts, spec sections 20f to 20k and the matrix, every cited test and fixture, the quarantine and stock-moving code in the entities (`require-on-hand`, `quarantined?`, `quality-move`, `hold-stock`, `disposeNonconformance`, `stock-take`, `completeStockTake`, `useInInspection`, `setQuarantineLocation`, every posting that credits On Hand), the changed pm chapters, the Makefile, run-step-tests, the step runner's skipping of browser steps, and CI. Ran on a copy: check-traceability and check-defects (both PASS), the gate tests (6/6), check-translations, the 8 cited core-api tests, 16 gate probes and 3 backend probes.

### Reproductions

1. After `holdStock`, a sale at Quarantine is refused; `setQuarantineLocation B Q2` is ok; then `cashSaleSimple` at Quarantine and `transferItemsSimple` Quarantine to Store are ok, and NCR-1 can no longer be disposed of ("Only 0 of Milk on hand at Q2").
2. `createStockTake` at Quarantine, `recordStockTakeCount` Milk 0, `completeStockTake`: all ok; on hand 0, NCR-1 still 6 held, and disposing fails.
3. `holdStock` a lot S-1 of Strips for recall, then `useInInspection` reagent Strips S-1 at Quarantine: ok.
5. `transferItemsSimple` Store to Quarantine and `purchaseGoodsOnAccountSimple` at Quarantine: ok, pooled with held stock under no report.
6. A fixture of only `Page Shows` rows, or only `@skip` rows, citing FR-20j.13 is accepted as its only verifier.
7. `// Verifies: FR-20g.1, FR-20g.2,` then `// FR-20g.3, FR-20g.4` drops the test from all four rows; a note under `// Verifies: FR-20j.13` gives "verified by no test".
8. `### Notes` with an untagged statement inside 20j passes; so under `####`, and inside a fence.
9. backend/test/extra.test.mjs with an empty test is accepted as FR-20j.13's verifier.
10. `[FR-20j.013]` is distinct from FR-20j.13; `Verifies: (not FR-20j.13, see D-6)` counts.
11. FR-20k.3: the test uses TS-2 from Lab for an inspection at Kitchen, and it succeeds; the code checks only the location the caller names. FR-20k.16/18: mutating `(>= z 200)` to `>` or `(>= count 5)` to 6 survives. The others: no refusal, boundary or second case of what the requirement says is checked, or only by a browser step.
