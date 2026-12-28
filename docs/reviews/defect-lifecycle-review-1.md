# Review 1 of the defect lifecycle, browser tests in CI, D-7 and D-8

- **Reviewed at commit:** 7f2ace8, against d8f8eee, in a fresh clone.
- **By:** an independent reviewer: Claude, in a separate session given only the repository and the review's instructions; it took no part in the change.
- **On:** 28 December 2026.
- **Verdict:** changes needed. D-7 verified by its reporter.

## D-7, verified

In a fresh clone with nothing built (dependencies copied; `make install` could not reach nodejs.org from the review's machine):
- `make test-unit-core` compiled the core, the server and every generator module, and passed all its tests;
- `make test-unit-gates` passed all its tests.

Then, with 7f2ace8's Makefile change reverted, the D-7 test failed with "the server is not built". With only the generator's variables moved back below `dev`, it failed with "the generator is not built". The Makefile was then restored.

## How each finding was settled

| # | Severity | Finding | Settled by |
|---|---|---|---|
| 1 | major | Reads named otherwise still wrote: `previewTranslation` and `previewReconciliation` made accounts, `qualityReview` made Inspections. The D-8 entry said their lookups were fixed. | A call can declare `(Changes . nothing)`. The loader keeps those names, and the server refuses such a call if it writes, as it does a get or list. Seventeen calls that only read are declared. A preview declares `(Changes . discarded)`: the server runs it as one transaction and always takes it back, so it shows what it would do and keeps nothing. These are `previewTranslation`, `previewReconciliation`, `previewAssembly`, `previewCloseBooks` and `getReconciliation`. `qualityReview` now finds its register made with the business. A test calls every get, list and declared call on a business just made and asserts that none wrote; it was seen to fail with `previewTranslation`, then with `previewReconciliation` and `getReconciliation`. The D-8 entry is corrected. |
| 2 | major | The guard refused ordinary reads on a fresh business: price lists, asset classes, instruments, inspections, projects, checklists, nonconformances, resource bookings, the restock picking list. | That test was seen to fail with thirteen reads (`getFbtReturn`, `getPriceListPrices`, `listPendingCustomers` and the reviewer's ten). Each business's registers are now made with it (`make-business-branches`), as each ledger's already were. The picking list and the pending customers read without making. |
| 3 | major | One failing ledger stopped `postAllDue` for every business, every day. | Each ledger's posting is caught on its own. The others are posted, and the call's reply lists the ledgers that failed, which `daily` logs; they are tried again the next day. Argued from the code: a failing ledger cannot be brought about without moving the clock. |
| 4 | major | The browser job could be fooled (`if: false`, `continue-on-error`, one test only, an environment narrowing it, the line in another job, a workflow run only by hand), and it is not a required check. | The gate now counts browser citations only while the workflow runs on push and pull request and its last job, `browser`, is exactly the expected block (`BROWSER_JOB`). Each of the six ways is a test case, seen to fail first. Branch protection is to require both `check` and `browser` (the chapter's step 5). `ensure-servers` now fails, showing the log, when a server does not start. |
| 5 | major | The defect gate accepted self-verification, notices out of step with the register, and dates and contents never checked. | Refused now, each a test case seen to fail first: any reporter naming the developer verifying their own fix (only the owner may); a reviewer's verification that does not name the review's record under docs/reviews/, or names one that is not there; an open defect in any notice; a non-critical one with an emergency fix notice; an emergency fix notice missing a part, with a Defects line that is not a list, or issued twice; notices.md missing; a day that is no day, a verification or telling before the finding; a How to verify of fewer than three words; a part given twice. The verification of D-3 to D-5 is now kept in docs/reviews/defect-verification-1.md. |
| 6 | minor | The cache was cleared only when a read was refused. | It is cleared whenever a guarded read or a preview fails, refused or not. |
| 7 | minor | `daily` used local time, the core UTC. | `daily` reckons the day in UTC, as `core:today/0` does. |
| 8 | minor | Any signed-in user could make `postAllDue`, credited to the system. | Only the server may: the call refuses any session (401), and the server makes it with none. D-8's test asserts both. |
| 9 | minor | pm-core-middleware still said listing posts what is due. | Corrected. |
| 10 | observation | The server's own call at start counts `postAllDue` as made. | Kept: D-8's test makes the call both ways too. |
| 11 | observation | D-8's How to verify, with the browser, was not tried by the reviewer. | It is the owner's to verify (the developer found D-8). |
