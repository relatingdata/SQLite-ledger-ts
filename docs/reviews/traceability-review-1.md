# Review 1 of requirements traceability

- **Reviewed at:** the working tree after commit 0505a0a (the traceability gate and its tests, sections 20f to 20k numbered; committed as eb72ce6)
- **By:** an independent reviewer (Claude, a separate session given only the repository and the review's instructions; it took no part in making the change)
- **On:** 28 December 2026
- **Verdict:** changes needed

The reviewer's findings are listed below as they were settled. Only these
findings were kept, not the full text of the report.

## How each finding was settled

| # | Severity | Finding | Settled by |
|---|---|---|---|
| 1 | major | pm-core-middleware.md was changed but not staged. | Staged and committed with the change. |
| 2 | major | The gate could be passed by putting a tag under a `####` heading or in an unnumbered or mis-headed section, by a code fence, or by a malformed tag. | Each is refused: a tag in no numbered section, a tag not of the form, a heading starting with a number that is of neither form. Code blocks are blanked before reading. Each case is in the gate's tests and was seen to fail first. |
| 3 | minor | The answer history on an inspection's answers ("answered N times; first X") was in no requirement and no test, and its translation was split into fragments. | It is now FR-20k.22, verified by the quality-review standalone test, which answers twice and reads the inspection's answers. It is one translatable phrase with placeholders, not fragments. |
| 4 | major | Some requirements were only partly verified by the tests citing them. | The tags were split (row 5). Tests were added for each part no test checked: a checklist for a location; a check answered fail; released and reworked stock back where it came from; scrap written off at cost; a reagent lot held elsewhere; the bank's user name and user ID checked; a document kept with an expense claim; a card with no limit; and a new test of the calibration window, a good control sample failed, the supplier row, a low rate flagged, and the five-inspection threshold. D-6's test cites FR-20j.13. |
| 5 | major | Tags covered several things each. | 20f to 20k were rewritten as 63 tags, each one thing a test can check. |
| 6 | minor | The fixture scan read every CSV and the whole file. | It reads only shared-fixtures/tests/*.csv and shared-fixtures/*-tutorial-steps.csv, and only the comment lines heading each. |
| 7 | minor | A section's title was rebuilt from its heading (giving "3.1." for `### 3.1 The chart`). | Titles are the heading as written; the backlog lists them that way. |
| 8 | minor | Untagged words inside a numbered section were not refused. | Refused, whether after the last tag of a paragraph or as a paragraph of their own. |
| 9 | minor | The gate's tests were too few, and a case could pass on another case's reason. | Ten more cases. Each case asserts that every problem reported is its own. Two cases show what passes: a tutorial's citation, a `###` subsection, and a parent heading with no text of its own. |
| 10 | minor | A `Verifies:` comment above a commented-out test was taken for the next test. | Only the last comment before a test is read. A case covers this. |
| 11 | minor | pm-testing-unit did not name traceability.ts; the chapter did not say what the gate refuses. | Both are updated; the chapter lists each refusal. |
| 12 | observation | The matrix cut words at 160 characters; nothing said which new tests were seen to fail. | The matrix has the whole words. Seen to fail: the gate's new cases (one more than once, and its reason was then widened to the two problems that are both about the title as written). The new assertions on the system all passed at once. The behaviour was already there, so they guard against regression rather than reproduce a defect. The write-off check failed first only because it read the header account rather than the product account. |
