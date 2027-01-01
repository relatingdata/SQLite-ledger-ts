# Quality and Change Control

This system keeps records that quality systems are audited on:
inspections, nonconformances, calibrations, batch records and the books.
No standard certifies software as able to certify an organisation; the
organisation using it must show that the software is fit for its
intended use. This chapter says how the software is built and changed so
that it can be shown to be, to the level of computerised systems in
regulated manufacturing.

## The standards it is to meet

These are the standards the software is being brought to; "What is still
open" below says where it does not yet meet them. Part 11 and Annex 11
apply to the records a user's own regulations require them to keep (the
predicate rules), not to every record. GAMP 5 is a guide to meeting them,
not a standard of its own; FDA's guidance on Computer Software Assurance
takes the same risk-based approach, and Annex 11 is being revised.

| Standard | What it asks of this software |
|---|---|
| GAMP 5 (ISPE, second edition) | A risk-based lifecycle for a computerised system. This is custom software, category 5: requirements, specifications, verification of each, traceability between them, and controlled change. |
| 21 CFR Part 11 (US FDA) | Electronic records and signatures: validation, secure computer-generated audit trails, limited access, authority checks, signatures linked to their records, with the signer's name, time and meaning. |
| EU GMP Annex 11 | Computerised systems: validation, data integrity, audit trails, change and configuration management, periodic review, backup and restore. |
| ISO 9001:2015, 7.5 (and 7.1.5) | Documented information controlled, protected and retained; and, where the software keeps the evidence of calibration or itself measures, measuring resources fit for their purpose. ISO/IEC 90003 applies ISO 9001 to making software. |
| ISO 13485:2016, 4.1.6 | Software used in the quality system validated before first use and after changes, in proportion to its risk. |
| ISO/IEC 17025:2017, 7.11 | A laboratory's data and information management systems validated, protected and controlled. |
| ISO 22000 / HACCP | Records of monitoring at critical control points, their corrective actions and verification, kept and retrievable. |
| ISO/IEC 12207, ISO/IEC/IEEE 29119, ISO/IEC 25010, ISO/IEC 27001 | The software lifecycle, its testing, its quality characteristics, and the security of the information it holds. |

## How every change is made

1. **The requirement first.** What the system is to do is written in
   *Functional Specification* (`docs/spec-functional.md`) and how in
   *Implementation Specification* (`docs/spec-implementation.md`) and
   this manual. The code does nothing more or less than they say. The
   gates of `make check-manual` fail when they and the code part in what
   can be checked mechanically: every route, call, posting rule, kind,
   Makefile target, test and screen named in them, every call and rule
   tested; what the code does is checked by the tests, not by the gates.
2. **A failing test next.** A test of the requirement is written and seen
   to fail before the code that meets it (test-driven development).
3. **The code**, until that test passes.
4. **The whole system again.** `make test` runs every unit test, every
   standalone test and the four tutorials on the Erlang backend, and every
   gate: the full regression, on every change, however small.
5. **A branch and a pull request.** Nothing reaches `main` but through a
   pull request. Continuous integration (`.github/workflows/check.yml`)
   runs `make test` on it; a pull request whose run has not passed is not
   merged. Each pull request follows the template .github/pull_request_template.md:
   what changes, its tests first, the whole system, the independent
   review, and what it does to records already made.
6. **An independent review.** A reviewer that took no part in making the
   change reads it against the specifications and this manual, and its
   report is attached to the pull request and committed under
   docs/reviews/: the commit it reviewed, who reviewed it and when, what
   it checked, what it found, and how each finding was settled.
7. **Approval.** The owner of the system reads the pull request, its run
   and its review, and merges it. That merge is the change's approval.

### Until the system is first deployed

Until the system is first used in earnest, on the owner's instruction of
28 December 2026 ("proceed on main until deployed in anger"), steps 5 and
7 are left out: changes are made on `main` directly, each commit pushed
and its run of continuous integration seen to pass before the next piece
of work is called done. Steps 1 to 4 and the defect procedure hold in
full, and step 6 for each piece of work large enough to be worth it, its
report under docs/reviews/. From the first deployment every change takes
all seven steps, and `main` is protected on GitHub.

### What enforces each step

| Step | Enforced by |
|---|---|
| 1. The requirement first | Partly: the gates of `make check-manual` (`check-specs`, `check-docs-coverage`, `check-calls-tested`, `check-posting-rules-tested`, `check-test-docs` and the rest) for what can be checked by name; the review for the rest. |
| 2. A failing test first | People, and the pull request's history: the failing test is committed and pushed before its code, and the run of continuous integration on that commit shows it fail. For a defect, `check-defects` requires its test to exist and its entry to say how it was seen to fail. |
| 3. The code | The tests of step 2, which pass only once it does what they test. |
| 4. The whole system again | Continuous integration, on every push and pull request: `make test`, and every standalone test in the browser. The pre-commit hook runs `make check-manual` only, and can be skipped. |
| 5. A branch and a pull request | GitHub's protection of `main`, a setting of the repository its owner keeps: a pull request required, the `check` and `browser` runs required to pass, administrators included, no force pushes. Until it is set, only people. |
| 6. An independent review | People: the pull request template and the reports under docs/reviews/. |
| 7. Approval | The owner's merge, which GitHub records with who merged and when. |

## Defects

A defect is anything the system does other than what the specifications
and this manual say, or anything the process lets through that it should
not. Each is handled the same way:

1. It is entered in the register below, `D-<n>`, when found.
2. A test that reproduces it is written, named `D-<n>: …`, and seen to
   fail: on the code as it is, or, for a defect already fixed before it
   was registered, on that code with the fix taken out. How it was seen
   to fail is kept in its entry.
3. It is fixed until that test passes, and the whole system is run again.
4. Its entry says what it did to records already made, and what a user
   must do about them.
5. Whoever reported it is told it is fixed, and how to verify it (its
   entry's How to verify, steps they can follow themselves). Its status
   is then **fixed**.
6. They verify it, and only then is it **closed**: by its reporter, or,
   when the developer found it, by the owner, since whoever made a fix
   does not verify it. Its entry keeps who verified it, when, and what
   they did.
7. A notice of it goes out (docs/notices.md). For a critical defect, this
   is an emergency fix notice, `EFN-<n>`, issued as soon as it is fixed:
   what happened, and what a user must do about records already made. For
   any other defect, it is a line in the changes of the next general
   update, which goes out with that update.

A defect's test is a plain `test('D-<n>: …', …)` at the top of a unit
test file (in `backend/test`, `backend/scripts`, `frontend/test` or
`scripts`), never skipped; a standalone fixture cannot be one.
`make check-defects` (`scripts/check-defects.mts` over
`scripts/defects.ts`, a gate of `make check-manual`) parses the test
files with TypeScript, so a test commented out, or only text in a
string, is not there. It fails when an entry lacks any of its parts, is
out of order or twice, or does not say how its test was seen to fail;
when an open entry is fixed by anything but "not yet.", or has its
reporter told, its fix verified or a notice; when a fixed or closed one
does not say what fixed it, or its reporter has not been told; when a
fixed one is already verified, or a closed one is not, or is verified by
anyone but its reporter (the owner, when the developer reported it);
when its notice is not one there is, or does not list it, or it is in
another; when a critical one's notice is not an emergency fix notice;
when a notice lists a defect there is not; when an entry's test is not in the file it
names, or is there only skipped, left to do, behind a condition, nested,
skipping itself, or not a plain `test(…)`; when a heading starting
`### D-` is not an entry; and when a test, `it` or `describe` of any
file whose name starts `D-<n>: `, however written, has no entry. Its own
tests, `scripts/check-defects.test.ts` (`make test-unit-gates`), try
each of these on scratch repositories.

Severity: **critical**, the books or quality records are wrong or can be
changed unseen; **major**, a control does not work, though no record is
wrong; **minor**, anything else.

## Requirements and their tests

Each requirement of *Functional Specification* (`docs/spec-functional.md`)
is numbered where it is stated, `[FR-<section>.<n>]` after its words: one
thing a test can check. A numbered section is a heading `## 20j. `,
`## 3. ` or `### 3.1 `; a section's statements each end in its tag, so
nothing it says goes untested. Numbers run from 1 in each section, in
order. Each test says which it verifies:

- a unit test by the last line comment just before it, `// Verifies:
  FR-20j.1, FR-20j.2`, a list of requirements and nothing else, going
  on over the next lines while one ends in a comma; a note goes above it;
- a standalone test (shared-fixtures/tests) or a tutorial
  (shared-fixtures/*-tutorial-steps.csv) by a line of the comments heading
  it: `# Verifies: FR-20j.3` for what it checks on the path `make test`
  runs, the API's, and `# Verifies in the browser: FR-20j.4` for what only
  its browser steps (`Page Shows` and the like, skipped on that path)
  check, which `make test-steps-browser` runs.

Both count toward a requirement being verified: the first because `make
test` runs it, the second because continuous integration runs every
standalone test in the browser too (its `browser` job). The gate counts
the second only while the workflow runs `make test-steps-browser`. The
matrix shows both.

`make check-traceability` (`scripts/check-traceability.mts` over
`scripts/traceability.ts`, a gate of `make check-manual`) fails when:

- a requirement is verified by no test that `make test` runs. A unit test
  counts as the defect gate counts one: a plain `test(…)` at the top of a
  .test.ts file, never skipped. Its `test` must be node:test's, and its
  function must not be empty;
- a standalone test cites requirements under `Verifies:` but has no row
  that checks something on the API path: none of its steps has a check,
  or they are browser-only or skipped;
- a citation is not a list of requirements, or a `Verifies:` comment is
  not the last comment just before a test;
- a test cites a requirement there is not;
- a requirement is given twice, out of order, or numbered outside its
  section, or is in no numbered section (under an unnumbered `##`);
- a tag is not of the form, as `[FR-1.3 ]` or `[FR-1.03]`;
- a heading starting with a number is of neither form, as `## 3: Odd`;
- words of a numbered section that has tags follow its last tag in a
  paragraph, or make a paragraph with none, under any heading within the
  section that is not itself numbered;
- a numbered section that has tags holds a code block;
- docs/traceability-matrix.md, the matrix of each requirement, its whole
  words and its tests, is not as `make traceability` writes it.

Elsewhere code blocks (fenced by ``` or ~~~) are passed over: nothing in one is a heading or a tag. Its own
tests are `scripts/check-traceability.test.ts` (`make test-unit-gates`),
each case refused for its own reason only.

Sections are numbered one at a time. A section with no requirement
numbered yet is listed below by its heading as written, and the gate fails
on one that has text of its own and is neither numbered nor listed, on one
listed that is numbered or is no section, and when the count is wrong.
Numbering a section is a change of its own: its statements tagged, each
made one thing a test can check, and a test added for any that none
checks.

### Sections not yet numbered (39)

- 1. Purpose and principles
- 2. Businesses, ledgers, users and sessions
- 3.1 The chart
- 3.2 Product accounts: one account per product
- 3.3 Quantities, commitments and storage
- 4. The journal
- 5. Business events and their postings
- 5.1 Common rules for trading
- 6. Contacts and people
- 7. Locations, hierarchies and rules
- 8. Items
- 9. Buying and selling
- 10. Stock
- 11. Invoices, receipts and payments
- 12. Approval batches
- 13. Banking
- 14. Foreign currency
- 15. Taxes on sales and purchases
- 16. Payroll
- 17. Jobs, projects and shipping
- 18. Fixed assets and depreciation
- 19. Bad and doubtful debts
- 20. Loans and interest
- 20e. The online shop
- 20d. The statement of cash flows
- 20c. Landed costs
- 20b. Price lists
- 20a. Gross profit and stock turns
- 21. Prepayments, accruals and the change of ledgers
- 22. Fringe benefits tax
- 23. Business income tax
- 24. Periods and the year end
- 25. Reports
- 26. Languages, vocabulary, users and tools
- 27. Screens
- 28. Acceptance scenarios
- 28.1 The four tutorials
- 28.2 The standalone scenarios
- 28.3 Scenarios checked directly against the calls

## What is still open

The software does not yet meet the standards above in these respects,
each to be done as its own change:

- **`main` protected on GitHub** (step 5), which the repository cannot
  set itself, at the first deployment ("Until the system is first
  deployed").
- **Requirements numbered:** the sections still listed in
  "Sections not yet numbered".
- **The person is the signed-in user.** An inspection's inspector, a
  calibration's maker and a disposition's decider are typed names; they
  are to be the signed-in user.
- **Electronic signatures.** Finishing an inspection, deciding a
  nonconformance and recording a calibration to be signed: the password
  given again, the meaning (performed, reviewed, approved) and the time
  kept with the record.
- **An audit trail report** of every change to a record, who made it and
  when, from the history the store already keeps.
- **Tamper evidence.** The database file can be changed outside the
  system without trace; each journal entry and change to be chained by a
  hash, and a check to say whether the chain is whole.
- **The validation package.** A risk assessment; for each release the
  run of `make test` kept with the version it tested (operational
  qualification); installation qualification from
  `installation-check.csv`; performance qualification scripts for a
  user to run on their own data.
- **Problems reported from inside the system.** A user to lodge a
  ticket from any page, the server filing it as an issue in the
  repository on GitHub (and keeping it if GitHub cannot be reached), with
  the page and version, a screenshot, the user's recent calls as steps to
  replay, and the server's errors around it; the ticket's reporter then
  told of its fix, to verify it.
- **Releases.** Version numbers; the notices (docs/notices.md) of each
  general update to name the requirements added or changed as well as
  the defects fixed; and backup and restore tested.

## The defect register

### D-1: the posting rules were not logged on a fresh checkout, so continuous integration failed from 12 December 2026

- **Found:** 27 December 2026, reading the runs of continuous integration on GitHub.
- **Severity:** major.
- **What happened:** `make test-steps-erlang` has each posting rule write its name to `POSTING_RULES_LOG` (`backend/data/posting-rules-used.log`) and then fails naming any rule the run did not post. On a fresh checkout `backend/data/` does not exist, the backend's write failed, the failure was ignored (`loader:posted`), and no rule was logged. Every run of `main` on GitHub failed this way from commit 8b1ab69 (12 December 2026) to bcddc16: 62 runs, while every test passed.
- **Cause:** the log was written into a folder nothing made, and the failure to write it was not reported. Behind that, a process defect: changes went straight to `main` and nobody looked at the runs.
- **Impact on records:** none; no record is wrong. Because `make test` stops at its first failure, over that time nothing after `test-steps-erlang` ran on GitHub: the check that every posting rule was posted, `check-calls-tested`, `check-frontend` and every gate of `make check-manual`. All of them ran on every local run.
- **Test:** `D-1: each posting rule is logged where POSTING_RULES_LOG says, even when its folder does not exist yet, as on a fresh checkout` (`backend/test/core-api.test.ts`); seen to fail with "the log was not written" before the fix (commit c99b8cb, locally and on GitHub). It also checks that a log that cannot be written fails the posting with the write's own error, seen to fail with that failure ignored again.
- **Fixed by:** the log's folder made before it is written, and a write that fails now fails the posting, so it cannot pass unseen (`loader:posted`); changes to be made by pull request once `main` is protected ("What is still open").
- **Reported by:** the developer.
- **Reporter told:** 28 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** on a fresh clone, run `make test`: it passes, and the run writes backend/data/posting-rules-used.log; the test D-1 passes (`make test-unit-core`).
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-2: a currency held as cash bought was left out of translation, its home-currency cost put into the reserve

- **Found:** 27 December 2026, building the revaluation of foreign money at month end.
- **Severity:** critical.
- **What happened:** buying a currency posts the foreign cash and its clearing account both under Assets, so that currency's own balance sheet nets to nil. Translation (`preview-translation`) left out any currency whose balance sheet was nil, so cash bought was never stated in the home currency, and the home clearing balance, the whole cost of the cash, went to the translation reserve (or, once chosen, to profit).
- **Cause:** a currency was skipped by its balance sheet's totals, not by its net assets with the clearing half left out.
- **Impact on records:** translations (`TRANSLATE-…`) posted before commit 7a106b2 in a business holding a currency it bought: Foreign Net Assets of that currency nil, and its cost in the reserve. **To correct them:** keep that day's rate first (Currencies, A month end's rate) if it was not kept, since translating uses the rate kept for the day and otherwise today's sell rate (or its buy rate); keep every currency's rate that day as the first translation used it, since translating again states every currency again; reopen the period if it is closed; then translate again at each affected date, the oldest first (FX Adjustment, or the Year End Close's translation). Translating again posts only the difference, which states the currency and moves the cost back out of the reserve.
- **Test:** `D-2: a currency held as cash bought is stated in the home currency when translated, its cost not put into the reserve` (`backend/test/core-api.test.ts`); seen to fail on the code with the fix taken out (the skip tested again on the balance sheet's assets and liabilities): no Foreign Net Assets (USD) line, and the translation's lines `FX Conversion Clearing,-15000` and `Foreign Currency Translation Reserve,15000`, the whole A$150 of cash moved into the reserve.
- **Fixed by:** commit 7a106b2: a currency left out only when its net assets, its clearing half left out, are nil and nothing was stated for it before.
- **Reported by:** the developer.
- **Reporter told:** 28 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-2 (`make test-unit-core`); then `make test-steps-browser TEST=fx-revaluation` and see the currency bought translated at month end, its cost not put into the reserve.
- **Verified by:** not yet.
- **Notice:** EFN-1.
- **Status:** fixed.

### D-3: the calls were not logged on a fresh checkout, so the check that every call is tested could read an incomplete log

- **Found:** 27 December 2026, by the independent review of D-1's fix.
- **Severity:** major.
- **What happened:** `make test` runs the unit tests with `CALLS_LOG` (`backend/data/calls-used.log`), and `check-calls-tested` then fails naming any call no test made and that is not listed as not tested yet. Each call writes its name there (`server:called`), but on a fresh checkout `backend/data/` did not exist when the unit tests ran, the write failed, and the failure was ignored, the same as D-1.
- **Cause:** the same as D-1, in the twin of `loader:posted` for calls.
- **Impact on records:** none; no record is wrong. On a fresh checkout the calls made by the unit tests went unlogged, so `check-calls-tested` failed on calls that were tested: seen on GitHub in the run of 3bca0da, once D-1 was fixed, which counted 212 calls made and named 238 tested calls as made by no test.
- **Test:** `D-3: each call is logged where CALLS_LOG says, even when its folder does not exist yet, as on a fresh checkout` (`backend/test/core-api.test.ts`); seen to fail with "the log was not written" (commit c8b5332). It also checks that a log that cannot be written fails the call with the write's own error (signing in, the first call), seen to fail with that failure ignored again.
- **Fixed by:** the log's folder made before it is written, and a write that fails now fails the call with an error reply (`server:called`, inside the call's own handling of failures in `server:run`).
- **Reported by:** the independent reviewer.
- **Reporter told:** 28 December 2026, by a request to an independent reviewer to verify it, with how to verify it.
- **How to verify:** on a fresh clone, run `make test`: it passes, and the run writes the calls log; the test D-3 passes (`make test-unit-core`).
- **Verified by:** the independent reviewer, 28 December 2026, in docs/reviews/defect-verification-1.md: in a fresh clone (no backend/data), read `server:called` (it makes the log's folder, and a failed write fails the call inside `run`'s try), ran the D-3 test and saw it pass, saw it fail with the folder's making taken out, and pass again once it was put back.
- **Notice:** the next general update.
- **Status:** closed.

### D-4: a posting rule whose posting was refused was logged as posted

- **Found:** 27 December 2026, by the independent review of D-1's fix.
- **Severity:** minor.
- **What happened:** each posting rule wrote its name to `POSTING_RULES_LOG` first, before its checks and its posting. A rule whose posting its checks refused was still logged, so the check that every posting rule is posted could count a rule that no test ever posted.
- **Cause:** `loader:posted` was called at the start of each rule, not after its posting.
- **Impact on records:** none; no record is wrong. The check that every rule is posted could pass for a rule only ever refused. Still so, and accepted: a rule that posts in a call that is then refused, its posting rolled back with the call, stays logged.
- **Test:** `D-4: a posting rule whose posting is refused is not logged as posted` (`backend/test/core-api.test.ts`); seen to fail with "the refused sale was logged as posted" (commit c8b5332).
- **Fixed by:** each rule says it posted once its posting is made, its body first and then `loader:posted` (`loader:compile`).
- **Reported by:** the independent reviewer.
- **Reporter told:** 28 December 2026, by a request to an independent reviewer to verify it, with how to verify it.
- **How to verify:** run the test D-4 (`make test-unit-core`): a refused cash sale leaves `sell` out of the posting-rules log.
- **Verified by:** the independent reviewer, 28 December 2026, in docs/reviews/defect-verification-1.md: read `loader:compile` (each posting rule's body runs before `loader:posted`), ran the D-4 test and saw it pass, saw it fail with "the refused sale was logged as posted" with `loader:posted` moved back before the body, and pass again once restored.
- **Notice:** the next general update.
- **Status:** closed.

### D-5: the defect gate could be passed by a defect's test commented out, skipped or behind a condition, or by a test of a defect with no entry

- **Found:** 27 December 2026, by the second independent review of the change-control pull request (docs/reviews/change-control-review-2.md).
- **Severity:** major.
- **What happened:** `check-defects` read the test files with a scanner of its own. A regular expression in `backend/test/core-api.test.ts` with an odd number of quote marks threw it out of step, so from there on a test commented out counted as there. A test could also pass for its defect while skipped by an option (`skip: 1`, a variable, nested braces), skipped from inside (`t.skip()`), in a `describe.skip`, behind an `if`, or only as text in a string; a test of a defect with no entry went unseen when written with `it(`, inside a `describe`, with its name joined from parts, or in a `.test.js` file; and an entry passed with "not yet seen to fail" or "Fixed by: -".
- **Cause:** test files read with a hand-written scanner, not parsed, and the entry's wording matched loosely.
- **Impact on records:** none; no record is wrong. The register's four entries and their tests were in fact right, as both reviews found.
- **Test:** `D-5: the defect gate refuses a defect test commented out, skipped, conditional or misnamed, wherever it is in its file, and an entry that does not say it was seen to fail` (`scripts/check-defects.test.ts`); seen to fail with "not refused: commented out after a regular expression with quotes" (commit 8180cf5).
- **Fixed by:** the test files parsed with TypeScript (`scripts/defects.ts`): only a plain `test(…)` at the top of its file, with a name of one plain string and nothing that skips it, counts as a defect's test, and every test, `it` or `describe` whose name starts `D-<n>: ` needs an entry; an entry's Test refused when it says it was not or never seen to fail, and its Fixed by checked against its Status. The gate's own tests, `scripts/check-defects.test.ts`, each refused for its own reason.
- **Reported by:** the independent reviewer.
- **Reporter told:** 28 December 2026, by a request to an independent reviewer to verify it, with how to verify it.
- **How to verify:** run `make test-unit-gates`; then, on a scratch copy, comment out, skip or put behind an `if` a test D-<n> and see `make check-defects` fail.
- **Verified by:** the independent reviewer, 28 December 2026, in docs/reviews/defect-verification-1.md: in a fresh clone ran the gate's unit tests (all pass), then made the D-1 test commented out (by `//` and by `/* */`), `test.skip`, behind `if (process.env.X)` and `if (true)`, given `{ skip: true }`, and calling `t.skip()`, and ran `check-defects` each time: it failed each time naming D-1, and passed once the test was restored.
- **Notice:** the next general update.
- **Status:** closed.

### D-6: stock held at the quarantine location could still be sold, moved, written off or used from there

- **Found:** 28 December 2026, checking the tests of FR-20j.3 against the independent review of numbered requirements; found again, by more routes, by review 2 of traceability (docs/reviews/traceability-review-2.md, findings 1 to 5) after the first fix.
- **Severity:** critical.
- **What happened:** holding stock moves it to the quarantine location, so it is no longer on hand where it was. But the quarantine location was a location like any other, so held stock could leave quarantine without its report recording what became of it. A sale, transfer, write-off, dispatch, issue, assembly or use of lots made *at* it was accepted. So were a stock take counting it differently, a held lot used as a reagent in an inspection, and naming another quarantine location while stock was held (which left the held stock at an ordinary location). Stock could also be bought, received, moved or assembled *into* it, pooled with held stock under no report.
- **Cause:** nothing checked, when stock left or reached a location, whether that location was the quarantine location. The first fix checked only the routes through `require-on-hand` and `consume-lots`.
- **Impact on records:** in any business with a quarantine location (from commit 9c267d9, 27 December 2026), stock may have left it by these routes without its nonconformance report recording it, and the report still shows it held. Stock may also have reached it outside any report. And if the quarantine location was changed with stock held, the reports name the old one. To find them, list the entries of the quarantine location's products other than `NCR-…` entries.
- **Test:** `D-6: stock held at the quarantine location cannot be sold, moved, written off or used from there; only released, scrapped or returned` (`backend/test/core-api.test.ts`). Seen to fail with a sale at the quarantine location answered `ok` (commit eb72ce6). With review 2's routes added, seen to fail again with each of these answered `ok`: the stock take, the reagent, the transfer, purchase, lot and assembly into the quarantine location, and the change of quarantine location.
- **Fixed by:** at the quarantine location (`quarantined?`), `require-on-hand` refuses all but a release (a rework is one), a scrapping or a return; every sale, transfer, write-off, dispatch, issue and assembly takes stock through it. `consume-lots` and `useInInspection` refuse to use lots there. `stock-take` refuses a count there that differs from what is held. `require-not-into-quarantine` refuses a purchase, a receipt, a transfer or an assembly into it. `setQuarantineLocation` refuses another location while any report holds stock. An opening correction carried forward at year end is left as it is, since it states again stock already there.
- **Reported by:** the developer.
- **Reporter told:** 28 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-6 (`make test-unit-core`); then `make test-steps-browser TEST=quality-inspection`, and in the browser try to sell, move or count stock held at the quarantine location, and to name another quarantine location while stock is held: each is refused.
- **Verified by:** not yet.
- **Notice:** EFN-2.
- **Status:** fixed.

### D-7: on a fresh checkout, make test-unit-core did not build the backend its tests start

- **Found:** 28 December 2026, by the independent reviewer, verifying the fixes of D-3, D-4 and D-5.
- **Severity:** minor.
- **What happened:** on a fresh clone, `make test-unit-core`, the command D-3's and D-4's How to verify name, stopped with `undef 'app-entities':read`: the backend its tests start could not read the entities. `make test` was not affected, since it builds everything first; nor was any record.
- **Cause:** `test-unit-core` named neither the server's modules nor the generator's as prerequisites. And `GENERATOR_BEAMS` was defined below `dev` and `backend-erlang`, which name it, so make, which reads a rule's prerequisites where it reaches the rule, found it empty there.
- **Impact on records:** none.
- **Test:** `D-7: make test-unit-core builds the backend its tests start, the server and the generator, on a fresh checkout` (`scripts/makefile.test.ts`), which reads what a dry run of each target (`make -n -B`) would build; seen to fail with "the server is not built", and, once `dev` was added to it, with "dev does not build the server".
- **Fixed by:** `SERVER_BEAMS`, `GENERATOR_LFE` and `GENERATOR_BEAMS` defined in the Makefile above the first rule that names them, and `test-unit-core` given `core/ebin/core.beam`, the server's and the generator's modules as prerequisites.
- **Reported by:** the independent reviewer.
- **Reporter told:** 28 December 2026, by a request to an independent reviewer to verify it, with how to verify it.
- **How to verify:** on a fresh clone with its dependencies installed (`make install`), run `make test-unit-core`: it builds the server and the generator and its tests pass; and run `make test-unit-gates`.
- **Verified by:** the independent reviewer, 28 December 2026, in docs/reviews/defect-lifecycle-review-1.md: in a fresh clone with nothing built, ran `make test-unit-core`, which compiled the core, the server and every generator module and passed all its tests, and `make test-unit-gates`, all passing; then, with 7f2ace8's Makefile change reverted, saw the D-7 test fail with "the server is not built", and with only the generator's variables moved back below `dev`, with "the generator is not built".
- **Notice:** the next general update.
- **Status:** closed.

### D-8: a read could change the books: opening a contact made its account, and the reports and listings made what they did not find or posted what had fallen due

- **Found:** 28 December 2026, by the standalone test contact-persons failing now and then in the browser, the first run of every standalone test there (`make test-steps-browser`): replaying a user's recording on a new database left out an account the original had.
- **Severity:** major.
- **What happened:** reading a contact's credit status made the contact's account in the books when it had none, so a user only looking at a supplier changed the books; a recording, which writes down only what changes the books, then held a read as a change, and if the read came as the recording stopped, the replay lacked the account. More reads did the same: the trial balance, gross profit, the cash flow statement and forecast, a currency shortfall, the reconcilable accounts and the listings of accruals, prepayments and loans made accounts or registers they did not find; and nine reads (the listings of journal entries, accruals, prepayments, loans, fixed assets and recurring journals, and the depreciation, loan and tax pool schedules) posted whatever had fallen due by today, so the books depended on when someone last looked.
- **Cause:** the lookups (`contact-account`, `chart-account`, `accounts-root`, `branch`, `cash-at-bank` and the ledgers' registers) make what they do not find, and reads used them; and posting what was due was done by whoever listed it.
- **Impact on records:** none wrong in amount. An account or register may have been made by a read, with its maker recorded as the user reading; postings of what fell due were made by whoever read a listing first, on that day. Nothing needs undoing: these are what the system now makes at a ledger's making and posts each day itself.
- **Test:** `D-8: a read changes nothing, so none is recorded: a contact's credit status, the cash flow forecast, a currency shortfall, the reports and the listings that posted what had fallen due; that is posted by the system each day` (`backend/test/core-api.test.ts`), which records the reads and finds nothing recorded; seen to fail with the credit status and the cash flow forecast recorded, then, once `server.erl` refused every read that writes, with the trial balance, the accounts, gross profit, the cash flow statement, the reconcilable accounts, accruals, prepayments, loans and income tax each refused across the unit tests; and then, in continuous integration's browser job on 7f2ace8, with the screens of income tax, restocking and shipping, whose reads (`getIncomeTax`, `getRestockPickingList`, `listUnshippedDispatches`) still made what they did not find on a business in use. A further test calls every read on a business just made; reads on a business in use are held to it by every test that makes them, the browser's included.
- **Fixed by:** `server.erl` runs every call named `get…` or `list…` as one transaction and refuses it if it changed anything (`invoke`, `reads`). Each ledger's registers are made with it (`make-ledger-registers`). Reads find without making (`existing-accounts-root`, `existing-chart-account`, `existing-cash-at-bank`, `existing-contact-account`, `things-in`, `value-in`). No read posts what is due: the system does, each day, through `postAllDue`, which the server makes when it starts and on each new day (`daily`, `core:system`). A call that only reads under another name declares `(Changes . nothing)` and is guarded the same; a preview declares `(Changes . discarded)` and is always taken back (`previewTranslation`, `previewReconciliation`, `previewAssembly`, `previewCloseBooks`, `getReconciliation`). Each business's registers are made with it too (`make-business-branches`). Only the server may make `postAllDue`; a ledger that fails is left for the next day and the others posted (review 1 of the defect lifecycle).
- **Reported by:** the developer.
- **Reporter told:** 28 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-8 (`make test-unit-core`); then `make test-steps-browser TEST=contact-persons` several times, each passing; and in the browser open a supplier with nothing owed and see in the accounts that no account was made for it.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-9: the trial balance and profit and loss comparisons failed once a ledger had a posting

- **Found:** 30 December 2026, by the developer, writing the first tests of what the reads only swept return (D-8).
- **Severity:** major.
- **What happened:** comparing two ledgers' trial balances, or their profits and losses, answered `500` with `undef` or `badarity` whenever either ledger had any posting; with nothing posted they answered empty. No record was changed, but the comparisons could never be read.
- **Cause:** both took an element of each pair with `(fun erlang element 1)` or `(fun erlang element 2)`, which name a function of one argument that `erlang` does not have, or call one of two arguments with one.
- **Impact on records:** none.
- **Test:** `D-9: the trial balance and profit and loss of two ledgers are compared, once each has postings` (`backend/test/core-api.test.ts`), seen to fail with `undef` from the trial balance comparison.
- **Fixed by:** both take the element with a function of one argument, `(lambda (p) (element 1 p))`, and the profit and loss sums each row's own figure.
- **Reported by:** the developer.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-9 (`make test-unit-core`); then in the browser compare two ledgers that both have postings, on the comparison of trial balances and of profit and loss: each shows its accounts and totals.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-10: an assembly's preview costed its materials at nothing

- **Found:** 30 December 2026, by the developer, writing the first tests of what the reads only swept return (D-8).
- **Severity:** major.
- **What happened:** the preview shown before an assembly is posted listed the materials it would use at a cost of $0.00 each, whatever they cost, so the entry reviewed showed a total cost of nothing.
- **Cause:** `previewAssembly` took no location, and costed each material at no location, where none is held; the screen knew where the components were (its From location) but did not send it.
- **Impact on records:** none: the assembly posted itself at the materials' cost; only the preview was wrong.
- **Test:** `D-10: an assembly's preview costs its materials where they are held` (`backend/test/core-api.test.ts`), seen to fail with the milk costed at 0; widened after the independent review of the first read tests (`docs/reviews/read-tests-review-1.md`), and seen to fail again with a blank location, and one holding none, costed at nothing rather than refused.
- **Fixed by:** `previewAssembly` takes the location the materials come from (`fromLocation`) and costs them there; the Assembly BOM Transfer screen sends its From location. Where too few are held there (or no location is given) the preview refuses with the assembly's own words (`require-on-hand`).
- **Reported by:** the developer.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-10 (`make test-unit-core`); then in the browser, on Assembly BOM Transfer, choose an item with a bill of materials, a quantity and the location its materials are held at: the preview's cost is theirs.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-11: an item's place at a location was not kept, so a stock take or a restock was not in walking order

- **Found:** 30 December 2026, by the developer, writing the first tests of what the reads only swept return (D-8).
- **Severity:** minor.
- **What happened:** setting an item's levels at a location took its position (then a shelf side, rack and level) and kept none of it. The stock take sheet, meant to run in walking order, and the restock picking list came out with no positions and in no walking order.
- **Cause:** `set-item-location-levels` kept only the minimum, maximum and reorder levels; the stock take lines and the picking list had places for the positions and filled them with nothing.
- **Impact on records:** none: no amount or quantity; positions given before the fix are lost and are to be given again, as places.
- **Test:** `D-11: an item's place at a location is kept, and the stock take and the restock picking list walk the places in the business's own order` (`backend/test/core-api.test.ts`), seen to fail with the positions blank; widened after the independent review of the first read tests (`docs/reviews/read-tests-review-1.md`), seen to fail with the positions wiped when the levels were set again; rewritten for places (D-15), seen to fail with no call to keep a place.
- **Fixed by:** first by keeping a built-in shelf side, rack and level, which D-15 found to be wrong. Now: an item's place at a location is a value of each of the business's own hierarchies of places (`setItemPlace`), kept apart from its levels, so setting the levels leaves it as it is; `getItemLocation`, the Inventory Listing (which shows and saves it), the stock take sheet and the restock picking list show it, the last two in walking order (`walking-order`).
- **Reported by:** the developer.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it; told again 2 January 2027 of the fix for places.
- **How to verify:** run the test D-11 (`make test-unit-core`); then make hierarchies of places (say Aisle, Bay, Tier), give items places at a location on the Inventory Listing (`Aisle: North, Bay: 3, Tier: Top`), start a stock take there and see the sheet in walking order; and on Restock, generate a picking list and see its lines in the same order with their places.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-12: the stock movement report showed stock used on a job, in an assembly or written off as sold or moved

- **Found:** 30 December 2026, by the developer, writing the first tests of what the reads only swept return (D-8).
- **Severity:** minor.
- **What happened:** the stock movement report, meant to show what was received, moved and sold, listed stock issued to a job or written off as sold for nothing, and the materials used in an assembly as moved to nowhere.
- **Cause:** it took every entry that only took stock out as a sale, and every entry that both took stock out and put stock in as a transfer, whatever the entry was.
- **Impact on records:** none: a report only.
- **Test:** `D-12: the stock movement report shows only what was received, moved and sold, not stock used or written off` (`backend/test/core-api.test.ts`), seen to fail with the assembly's milk listed as moved to nowhere; widened after the independent review of the first read tests (`docs/reviews/read-tests-review-1.md`), and seen to fail again with stock found at a count listed as received, and a return to the supplier missing.
- **Fixed by:** a transfer is only the same item out of one place and into another; what goes out with no like item coming in (an assembly's materials) is used, and left out; a sale is stock out in an entry that earns income, so stock issued to a job or written off is left out too. After the review, each entry is classified by the quantity accounts it posts to, not by whether it earns income: a receipt is to Units Bought; a return to the supplier, to Returned, is a receipt taken back (a negative receipt); a sale is to Units Sold, at whatever it earned, nothing included (a dispatch, a sale for nothing); stock used, written off, counted or brought forward is left out.
- **Reported by:** the developer.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-12 (`make test-unit-core`); then in the browser issue stock to a job, assemble an item and write stock off, and see none of them on the Stock Movement Report.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-13: a customer's picking list was not in walking order

- **Found:** 30 December 2026, by the independent reviewer of the first read tests (`docs/reviews/read-tests-review-1.md`), finding 8.
- **Severity:** minor.
- **What happened:** the restock picking list was put in walking order (D-11), but a customer's (Pick and Dispatch, `getPickingList`) kept the invoice's order, though the manual says a restock is picked "with the same picking, shelf order, and tick-off confirmation as a customer order".
- **Cause:** positions were not kept before D-11, and D-11 ordered only the stock take and the restock list.
- **Impact on records:** none: the order lines are shown in only.
- **Test:** `D-13: a customer's picking list walks the places in the business's own order, as a restock run's does` (`backend/test/core-api.test.ts`), seen to fail with the lines in the invoice's order and no positions; rewritten for places (D-15), seen to fail again.
- **Fixed by:** `getPickingList` gives each line's place at the location, and lists the lines in walking order (`walking-order`), those with no place last; Pick and Dispatch shows the place.
- **Reported by:** the independent reviewer; the developer is answerable for it.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it; told again 2 January 2027 of the fix for places.
- **How to verify:** run the test D-13 (`make test-unit-core`); then give items places at a location, raise a draft sales invoice of them, and on Pick and Dispatch see its lines in walking order with their places.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-14: two accounts of the same name were compared as one

- **Found:** 30 December 2026, by the independent reviewer of the first read tests (`docs/reviews/read-tests-review-1.md`), finding 10.
- **Severity:** major.
- **What happened:** comparing two ledgers' trial balances or profit and loss, accounts of the same name were matched by name alone: each header's Miscellaneous (under Cost of Goods Sold, Write-offs and the rest) showed as one row, one ledger's amount lost and the other's set against the wrong account.
- **Cause:** the comparison keyed each balance by its account's name.
- **Impact on records:** none: the comparison reports only; the ledgers themselves were right.
- **Test:** `D-14: two accounts of the same name are compared each on its own, not added together` (`backend/test/core-api.test.ts`), seen to fail with one Miscellaneous row of $30 in Actual and $10 in Budget, where there are two.
- **Fixed by:** each balance is keyed by its account's name and its path in the chart (`balances-by-name`), so one account is matched across ledgers, each with its own copy of the chart, and two of one name are kept apart.
- **Reported by:** the independent reviewer; the developer is answerable for it.
- **Reporter told:** 30 December 2026, by message to the owner in the development session, with how to verify it.
- **How to verify:** run the test D-14 (`make test-unit-core`); then post to Cost of Goods Sold and to Write-offs in one ledger, and compare it with another: each Miscellaneous is its own row.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

### D-15: where stock is kept was built in as a shelf side, rack and level

- **Found:** 2 January 2027, by the owner, reading what D-11's fix had added.
- **Severity:** major.
- **What happened:** an item's position at a location was three fixed attributes, a shelf side, a rack and a level counted from the floor, named by the application, always three, sorted by guesswork (racks as text, naturally; levels from the top down). A business whose store is aisles, bays and tiers, or zones and slots, or rooms, cupboards and drawers, could not say so, and the walking order was the application's, not the business's. It was also in the manual (the stock take walked "shelf side, then rack, then top to bottom"), and in the application since its configuration was first made entities.
- **Cause:** places were written into the application as attributes, against its own rule that such things are entities with values the business defines: here, the business's hierarchies, combined as it chooses (a Cartesian product of them).
- **Impact on records:** none: no amount or quantity; positions given as side, rack and level are not carried over, and are to be given again as places.
- **Test:** `D-15: no kind of place is built in: places are of whatever hierarchies the business names, as many as it likes, walked in its own order` (`backend/test/core-api.test.ts`), seen to fail with no call to keep a place; it also checks that the application names no side, rack or shelf level.
- **Fixed by:** the side, rack and level, their sorting (`natural-key`, `shelf-before?`, `shelf-of`) and their columns are gone, and `setItemLocationLevels` takes levels only. An item's place at a location is a value of each of the business's hierarchies it names (`setItemPlace`), walked by each hierarchy in turn in the order of its values (`walking-order`); the screens show it in the business's own words (`Aisle: North, Bay: 3`), under one column, Place. The manual says so (functional specification, items: Place; the Stock Take and Restock screens).
- **Reported by:** the owner.
- **Reporter told:** 2 January 2027, by message in the development session, with how to verify it.
- **How to verify:** run the test D-15 (`make test-unit-core`); then make two hierarchies of places of your own, with values in the order you walk them, give items places, and see a stock take follow your order, not the alphabet.
- **Verified by:** not yet.
- **Notice:** the next general update.
- **Status:** fixed.

