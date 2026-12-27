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
| 4. The whole system again | Continuous integration, on every push and pull request. The pre-commit hook runs `make check-manual` only, and can be skipped. |
| 5. A branch and a pull request | GitHub's protection of `main`, a setting of the repository its owner keeps: a pull request required, the `check` run required to pass, administrators included, no force pushes. Until it is set, only people. |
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

A defect's test is a plain `test('D-<n>: …', …)` at the top of a unit
test file (in `backend/test`, `backend/scripts`, `frontend/test` or
`scripts`), never skipped; a standalone fixture cannot be one.
`make check-defects` (`scripts/check-defects.mts` over
`scripts/defects.ts`, a gate of `make check-manual`) parses the test
files with TypeScript, so a test commented out, or only text in a
string, is not there. It fails when an entry lacks any of its parts, is
out of order or twice, or does not say how its test was seen to fail;
when an open entry is fixed by anything but "not yet." or a fixed one
does not say what fixed it; when an entry's test is not in the file it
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

Only the first counts toward a requirement being verified. The matrix
shows both.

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
- **Releases.** Version numbers, release notes naming the requirements
  changed and the defects fixed, and backup and restore tested.

## The defect register

### D-1: the posting rules were not logged on a fresh checkout, so continuous integration failed from 12 December 2026

- **Found:** 27 December 2026, reading the runs of continuous integration on GitHub.
- **Severity:** major.
- **What happened:** `make test-steps-erlang` has each posting rule write its name to `POSTING_RULES_LOG` (`backend/data/posting-rules-used.log`) and then fails naming any rule the run did not post. On a fresh checkout `backend/data/` does not exist, the backend's write failed, the failure was ignored (`loader:posted`), and no rule was logged. Every run of `main` on GitHub failed this way from commit 8b1ab69 (12 December 2026) to bcddc16: 62 runs, while every test passed.
- **Cause:** the log was written into a folder nothing made, and the failure to write it was not reported. Behind that, a process defect: changes went straight to `main` and nobody looked at the runs.
- **Impact on records:** none; no record is wrong. Because `make test` stops at its first failure, over that time nothing after `test-steps-erlang` ran on GitHub: the check that every posting rule was posted, `check-calls-tested`, `check-frontend` and every gate of `make check-manual`. All of them ran on every local run.
- **Test:** `D-1: each posting rule is logged where POSTING_RULES_LOG says, even when its folder does not exist yet, as on a fresh checkout` (`backend/test/core-api.test.ts`); seen to fail with "the log was not written" before the fix (commit c99b8cb, locally and on GitHub). It also checks that a log that cannot be written fails the posting with the write's own error, seen to fail with that failure ignored again.
- **Fixed by:** the log's folder made before it is written, and a write that fails now fails the posting, so it cannot pass unseen (`loader:posted`); changes to be made by pull request once `main` is protected ("What is still open").
- **Status:** fixed.

### D-2: a currency held as cash bought was left out of translation, its home-currency cost put into the reserve

- **Found:** 27 December 2026, building the revaluation of foreign money at month end.
- **Severity:** critical.
- **What happened:** buying a currency posts the foreign cash and its clearing account both under Assets, so that currency's own balance sheet nets to nil. Translation (`preview-translation`) left out any currency whose balance sheet was nil, so cash bought was never stated in the home currency, and the home clearing balance, the whole cost of the cash, went to the translation reserve (or, once chosen, to profit).
- **Cause:** a currency was skipped by its balance sheet's totals, not by its net assets with the clearing half left out.
- **Impact on records:** translations (`TRANSLATE-…`) posted before commit 7a106b2 in a business holding a currency it bought: Foreign Net Assets of that currency nil, and its cost in the reserve. **To correct them:** keep that day's rate first (Currencies, A month end's rate) if it was not kept, since translating uses the rate kept for the day and otherwise today's sell rate (or its buy rate); keep every currency's rate that day as the first translation used it, since translating again states every currency again; reopen the period if it is closed; then translate again at each affected date, the oldest first (FX Adjustment, or the Year End Close's translation). Translating again posts only the difference, which states the currency and moves the cost back out of the reserve.
- **Test:** `D-2: a currency held as cash bought is stated in the home currency when translated, its cost not put into the reserve` (`backend/test/core-api.test.ts`); seen to fail on the code with the fix taken out (the skip tested again on the balance sheet's assets and liabilities): no Foreign Net Assets (USD) line, and the translation's lines `FX Conversion Clearing,-15000` and `Foreign Currency Translation Reserve,15000`, the whole A$150 of cash moved into the reserve.
- **Fixed by:** commit 7a106b2: a currency left out only when its net assets, its clearing half left out, are nil and nothing was stated for it before.
- **Status:** fixed.

### D-3: the calls were not logged on a fresh checkout, so the check that every call is tested could read an incomplete log

- **Found:** 27 December 2026, by the independent review of D-1's fix.
- **Severity:** major.
- **What happened:** `make test` runs the unit tests with `CALLS_LOG` (`backend/data/calls-used.log`), and `check-calls-tested` then fails naming any call no test made and that is not listed as not tested yet. Each call writes its name there (`server:called`), but on a fresh checkout `backend/data/` did not exist when the unit tests ran, the write failed, and the failure was ignored, the same as D-1.
- **Cause:** the same as D-1, in the twin of `loader:posted` for calls.
- **Impact on records:** none; no record is wrong. On a fresh checkout the calls made by the unit tests went unlogged, so `check-calls-tested` failed on calls that were tested: seen on GitHub in the run of 3bca0da, once D-1 was fixed, which counted 212 calls made and named 238 tested calls as made by no test.
- **Test:** `D-3: each call is logged where CALLS_LOG says, even when its folder does not exist yet, as on a fresh checkout` (`backend/test/core-api.test.ts`); seen to fail with "the log was not written" (commit c8b5332). It also checks that a log that cannot be written fails the call with the write's own error (signing in, the first call), seen to fail with that failure ignored again.
- **Fixed by:** the log's folder made before it is written, and a write that fails now fails the call with an error reply (`server:called`, inside the call's own handling of failures in `server:run`).
- **Status:** fixed.

### D-4: a posting rule whose posting was refused was logged as posted

- **Found:** 27 December 2026, by the independent review of D-1's fix.
- **Severity:** minor.
- **What happened:** each posting rule wrote its name to `POSTING_RULES_LOG` first, before its checks and its posting. A rule whose posting its checks refused was still logged, so the check that every posting rule is posted could count a rule that no test ever posted.
- **Cause:** `loader:posted` was called at the start of each rule, not after its posting.
- **Impact on records:** none; no record is wrong. The check that every rule is posted could pass for a rule only ever refused. Still so, and accepted: a rule that posts in a call that is then refused, its posting rolled back with the call, stays logged.
- **Test:** `D-4: a posting rule whose posting is refused is not logged as posted` (`backend/test/core-api.test.ts`); seen to fail with "the refused sale was logged as posted" (commit c8b5332).
- **Fixed by:** each rule says it posted once its posting is made, its body first and then `loader:posted` (`loader:compile`).
- **Status:** fixed.

### D-5: the defect gate could be passed by a defect's test commented out, skipped or behind a condition, or by a test of a defect with no entry

- **Found:** 27 December 2026, by the second independent review of the change-control pull request (docs/reviews/change-control-review-2.md).
- **Severity:** major.
- **What happened:** `check-defects` read the test files with a scanner of its own. A regular expression in `backend/test/core-api.test.ts` with an odd number of quote marks threw it out of step, so from there on a test commented out counted as there. A test could also pass for its defect while skipped by an option (`skip: 1`, a variable, nested braces), skipped from inside (`t.skip()`), in a `describe.skip`, behind an `if`, or only as text in a string; a test of a defect with no entry went unseen when written with `it(`, inside a `describe`, with its name joined from parts, or in a `.test.js` file; and an entry passed with "not yet seen to fail" or "Fixed by: -".
- **Cause:** test files read with a hand-written scanner, not parsed, and the entry's wording matched loosely.
- **Impact on records:** none; no record is wrong. The register's four entries and their tests were in fact right, as both reviews found.
- **Test:** `D-5: the defect gate refuses a defect test commented out, skipped, conditional or misnamed, wherever it is in its file, and an entry that does not say it was seen to fail` (`scripts/check-defects.test.ts`); seen to fail with "not refused: commented out after a regular expression with quotes" (commit 8180cf5).
- **Fixed by:** the test files parsed with TypeScript (`scripts/defects.ts`): only a plain `test(…)` at the top of its file, with a name of one plain string and nothing that skips it, counts as a defect's test, and every test, `it` or `describe` whose name starts `D-<n>: ` needs an entry; an entry's Test refused when it says it was not or never seen to fail, and its Fixed by checked against its Status. The gate's own tests, `scripts/check-defects.test.ts`, each refused for its own reason.
- **Status:** fixed.

### D-6: stock held at the quarantine location could still be sold, moved, written off or used from there

- **Found:** 28 December 2026, checking the tests of FR-20j.3 against the independent review of numbered requirements; found again, by more routes, by review 2 of traceability (docs/reviews/traceability-review-2.md, findings 1 to 5) after the first fix.
- **Severity:** critical.
- **What happened:** holding stock moves it to the quarantine location, so it is no longer on hand where it was. But the quarantine location was a location like any other, so held stock could leave quarantine without its report recording what became of it. A sale, transfer, write-off, dispatch, issue, assembly or use of lots made *at* it was accepted. So were a stock take counting it differently, a held lot used as a reagent in an inspection, and naming another quarantine location while stock was held (which left the held stock at an ordinary location). Stock could also be bought, received, moved or assembled *into* it, pooled with held stock under no report.
- **Cause:** nothing checked, when stock left or reached a location, whether that location was the quarantine location. The first fix checked only the routes through `require-on-hand` and `consume-lots`.
- **Impact on records:** in any business with a quarantine location (from commit 9c267d9, 27 December 2026), stock may have left it by these routes without its nonconformance report recording it, and the report still shows it held. Stock may also have reached it outside any report. And if the quarantine location was changed with stock held, the reports name the old one. To find them, list the entries of the quarantine location's products other than `NCR-…` entries.
- **Test:** `D-6: stock held at the quarantine location cannot be sold, moved, written off or used from there; only released, scrapped or returned` (`backend/test/core-api.test.ts`). Seen to fail with a sale at the quarantine location answered `ok` (commit eb72ce6). With review 2's routes added, seen to fail again with each of these answered `ok`: the stock take, the reagent, the transfer, purchase, lot and assembly into the quarantine location, and the change of quarantine location.
- **Fixed by:** at the quarantine location (`quarantined?`), `require-on-hand` refuses all but a release (a rework is one), a scrapping or a return; every sale, transfer, write-off, dispatch, issue and assembly takes stock through it. `consume-lots` and `useInInspection` refuse to use lots there. `stock-take` refuses a count there that differs from what is held. `require-not-into-quarantine` refuses a purchase, a receipt, a transfer or an assembly into it. `setQuarantineLocation` refuses another location while any report holds stock. An opening correction carried forward at year end is left as it is, since it states again stock already there.
- **Status:** fixed.
