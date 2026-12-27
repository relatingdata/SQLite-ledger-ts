# Review 2 of the change-control pull request

- **Reviewed at commit:** 0505a0a (branch `change-control`; the changes since review 1, `3bca0da..0505a0a`, and the settling of review 1's findings)
- **By:** an independent reviewer (Claude, a separate session given only the repository and the review's instructions; it took no part in making the change)
- **On:** 27 December 2026
- **Verdict:** approve with findings

## How each finding was settled

| # | Severity | Finding | Settled by |
|---|---|---|---|
| 1 | minor | `check-defects` still passed a test commented out after `core-api.test.ts:1888`, a regular expression with an odd number of quote marks; an unclosed `/*` could loop. Review 1's row 4 claimed too much. | Registered as D-5 (major: a control that did not work), reproduced by the gate's own tests on scratch repositories (8180cf5), fixed by parsing the test files with TypeScript. Review 1's row 4 corrected. |
| 2 | minor | Other ways through: `it(`, `describe(`, joined names, `.test.js`, nested braces, `skip: 1` or a variable, `t.skip()`, `describe.skip`, `if (false)`, text in a string, "not yet seen to fail", "Fixed by: -". | Each is a case of the D-5 test, refused for its own reason, which the test asserts. A defect's test must be a plain `test(…)` at the top of its file. |
| 3 | minor | D-1's Fixed by claimed changes are merged only once their run has passed, which nothing enforces yet. | Now "to be made by pull request once `main` is protected". |
| 4 | minor | The "log that cannot be written" halves of D-1 and D-3 passed for indirect reasons (in D-3, the sign-in failing) and were never seen to fail. | Each now asserts the write's own error (`badmatch` with `eexist` or `enotdir`); D-3 asserts it of signing in, the first call. Both seen to fail with the failure ignored again, and to pass with the fix. |
| 5 | minor | The gates table's `check-defects` row was the old one; where a defect's test may live was not said. | Row rewritten; the chapter says a defect's test is a plain `test(…)` at the top of a unit test file, never a standalone fixture. |
| 6 | observation | A rule that posts in a call later refused stays logged. | Stated in D-4's Impact as accepted. |
| 7 | observation | D-2's remedy omitted the buy-rate fallback and that every currency is stated again; D-3's "dozens" was 238. | Both corrected. |
| 8 | observation | "What enforces each step" had no row for step 3. | Added. |

Review 1's findings, as review 2 found them: 1–3 and 5–11 settled; 4 partly, now settled in full by D-5.

## The report

### Scope

Reviewed `git diff 3bca0da..change-control` (c8b5332, 0505a0a): 12 files, +284/−65, with `server/server.erl` `call/3`, `run/5`, `called/1`; `server/loader.erl` `compile/1`, `posting/2`, `only_rules_post/1`, `posted/1`; the `sell`, `require-on-hand`, `translation-rate`, `translate`, `translation` and `free-translate-reference` code in `application/application.entities`; `backend/scripts/erlang-backend.ts`; and every doc named. Ran `make -s check-defects` (PASS), the rewritten gate against a scratch copy with 30 probes, and the GitHub REST API. Did not run `make test`; CI on 0505a0a was still in progress.

### New checks

2. **D-3 fix.** PASS. With `CALLS_LOG` unset or empty `called` returns `ok` before anything, so production calls are unchanged. `try A, B of` matches on B's value; the `throw:` mappings are unchanged; a failed write becomes a 500 `error,{badmatch,…}`. No other caller of `called/1`. On OTP 25 `filelib:ensure_dir` under a regular file returns `{error,eexist}`.
3. **D-4 fix.** PASS. The `let` around `(progn BODY…)` is valid LFE; the bound expression is evaluated outside the `let`'s scope, so `posted-result` (used nowhere in the entities) cannot be captured. The rule's return value is kept; only tail position is lost, and no rule recurses. `only_rules_post` and `posts/1` are unaffected.
4. **The new tests.** PASS with findings. Each would fail if its defect returned (D-3 and D-4 were seen failing in CI on c8b5332). Clean-up holds on failure. The "unwritable" halves are imprecise (Finding 4).
5. **`check-defects.mts`.** FINDING. Refused at the top of a file: comments, skip/todo, other quotes, malformed headings, the wrong file, no "seen to fail". Passed but should not: a commented-out test after `core-api.test.ts:1888`; `it(`, `describe(`, joined names, `.test.js`; nested-brace options, `skip: 1`, `skip: SK`, `t.skip()`, `describe.skip`, `if (false)`; dead text in a template literal; "not yet seen to fail"; `Fixed by: -`.
6. **The chapter.** PASS with minor findings. "What enforces each step" is accurate against the workflow, the hook and the 404 protection, but has no row for step 3. D-2's remedy is correct, with nits. D-3's cause and impact are confirmed by the 3bca0da log: 212 calls made, 238 named as made by no test. D-4 is accurate.
7. **Docs consistency.** PASS with a minor finding: the gates table's `check-defects` row was not updated.

### Findings

1. **Minor.** `scripts/check-defects.mts:16-35`: a regular expression with an odd number of quote marks at `core-api.test.ts:1888` puts the scanner out of step; after it a commented-out D test passes. An unclosed `/*` can loop. Use the TypeScript parser; correct review 1's row 4.
2. **Minor.** `scripts/check-defects.mts:45-47`: the other ways through listed above. Use the AST, or narrow the chapter's claim.
3. **Minor.** `docs/pm-quality-and-change-control.md:140`: D-1's Fixed by claims enforcement that does not exist.
4. **Minor.** `backend/test/core-api.test.ts:96-100, 118-120`: the unwritable halves pass for indirect reasons and were never seen to fail. Assert a 500 with `badmatch`; assert D-1's setup succeeds; for D-3 check `login` itself.
5. **Minor.** `docs/pm-build-and-tooling.md:146`: the `check-defects` row; and say where a D test may live.
6. **Observation.** `server/loader.erl:91-93`: logged after the rule's posting but before the call commits.
7. **Observation.** D-2 remedy: the buy-rate fallback, and keep the rate the first translation used; D-3: 238, not "dozens".
8. **Observation.** No row for step 3 in "What enforces each step".

### Verdict

Approve with findings. The D-3 and D-4 fixes are correct and leave production behaviour unchanged; both tests were seen to fail in CI. The `check-defects` hardening is only partly effective; correct review 1's row 4 and the chapter's claim, or fix the gate, before merging. CI not yet seen green on 0505a0a.
