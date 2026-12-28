# Verification of D-3, D-4 and D-5 by their reporter

- **Verified at:** d8f8eee, in a fresh clone.
- **By:** an independent reviewer: Claude, in a separate session given only the repository and the request to verify; it took no part in the fixes. The defects were filed by earlier independent reviews (docs/reviews/change-control-review-1.md and -2.md).
- **On:** 28 December 2026.
- **Result:** D-3, D-4 and D-5 verified.

## What was done

- **D-3, verified.** In a fresh clone (no backend/data), read `server:called`: it makes the log's folder (`filelib:ensure_dir`), and a failed write fails the call inside `run`'s try. Ran the D-3 test and saw it pass. With the folder's making taken out, saw it fail. Put back, it passed again. The test asserts both that the log is written into a folder not yet there and that an unwritable log fails `login` with `badmatch`/`enotdir`.
- **D-4, verified.** Read `loader:compile`: each posting rule's body runs first, then `loader:posted`. Ran the D-4 test and saw it pass. With `loader:posted` moved back before the body, saw it fail ("the refused sale was logged as posted"). Restored, it passed again.
- **D-5, verified.** In a fresh clone, ran the gate's unit tests: all pass. Then made the D-1 test, in turn:
  - commented out by `//` and by `/* */`;
  - `test.skip`;
  - behind `if (process.env.X)` and `if (true)`;
  - given `{ skip: true }`;
  - calling `t.skip()`.

  Each time `check-defects` failed (exit 1), naming D-1. With the test restored, it passed.

## Limits the verifier noted

1. The gate's lifecycle changes, uncommitted at the time, were not in the clone. What was verified is the gate as committed at d8f8eee.
2. On a fresh clone, `make test-unit-core` did not build the backend its tests start. This became D-7.
3. The dependencies were copied from the working repository, not fetched.
