# Notices

The notices of the system's defects fixed and changes made, kept as
*Quality and Change Control* (docs/pm-quality-and-change-control.md,
"Defects") says. A critical defect has an emergency fix notice, issued
when it is fixed; every other defect fixed is listed in the changes of
the next general update, and goes with it. `make check-defects` holds
them to the register: each defect fixed is in the notice its entry
names, and in no other.

## Emergency fix notices

### EFN-1: a currency held as cash bought was left out of translation

- **Issued:** 28 December 2026, as drafted; to be sent to every business when the system is first deployed. It is in use nowhere yet, so no record is affected.
- **Defects:** D-2.
- **What happened:** at month end, foreign money held as cash that had been bought (not received from a customer) was not translated, and its home-currency cost was put into the translation reserve.
- **What to do:** for each month end revalued before the fix, keep that day's rates, reopen the period, and translate again, the oldest month first.

### EFN-2: stock held at the quarantine location could leave it unrecorded

- **Issued:** 28 December 2026, as drafted; to be sent to every business when the system is first deployed. It is in use nowhere yet, so no record is affected.
- **Defects:** D-6.
- **What happened:** stock held under a nonconformance report could be sold, moved, counted, written off or used at the quarantine location, or left at an ordinary one when the quarantine location was changed, and stock could be put there under no report.
- **What to do:** list the entries of the quarantine location's products other than `NCR-…` entries; for each, record on its report what became of the stock, or hold it under a new report.

## Changes in the next general update

- D-1: the posting rules were not logged on a fresh checkout, so continuous integration failed.
- D-3: the calls were not logged on a fresh checkout.
- D-4: a posting rule whose posting was refused was logged as posted.
- D-5: the defect gate could be passed by a defect's test commented out, skipped or behind a condition.
- D-7: on a fresh checkout, make test-unit-core did not build the backend its tests start.
- D-8: a read could change the books (opening a contact made its account; reports made what they did not find; listings posted what had fallen due). What falls due is now posted by the system each day.
- D-9: the trial balance and profit and loss comparisons failed once a ledger had a posting.
- D-10: an assembly's preview costed its materials at nothing.
- D-11: an item's place at a location was not kept, so a stock take or a restock was not in walking order.
- D-12: the stock movement report showed stock used on a job, in an assembly or written off as sold or moved.
- D-13: a customer's picking list was not in walking order.
- D-14: two accounts of the same name were compared as one.
- D-15: where stock is kept was built in as a shelf side, rack and level; it is now a place of the business's own hierarchies. Positions given as side, rack and level are to be given again as places.
