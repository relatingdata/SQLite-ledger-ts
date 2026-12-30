# Review 1 of the read tests

- **Reviewed at commit:** ecea1f6 (the first tests of what the 48 swept reads return, and D-9 to D-12)
- **By:** an independent reviewer (Claude, a separate session given only the repository and the review's instructions; it took no part in making the change)
- **On:** 30 December 2026
- **Verdict:** changes needed

## How each finding was settled

Each finding that is a defect was reproduced by a test first and seen to fail; each strengthened assertion was run against the code and, where it found a fault, is a defect too. The severities are the developer's, given at settlement, by the register's scale.

| # | Severity | Finding | Settled by |
|---|---|---|---|
| 1 | major | D-11's shelf positions are wiped by the only levels screen, and no screen can enter them. | D-11 widened; its test, extended, seen to fail with the positions wiped. Setting levels without a position keeps it (`-` clears it); the Inventory Listing shows and saves side, rack and level. |
| 2 | major | D-12 drops real sales: one for nothing, a dispatch (`dispatchStockQuantitySimple`, Units Sold) and a supplier's return; and lists stock found at a count, or returned from a job, as received. | D-12 widened; its test, extended to each case, seen to fail with the count's gain listed as received and the return missing. Each entry is classified by the quantity accounts it posts to (Units Bought, Returned, Units Sold); the rest are left out. |
| 3 | minor | The `getUserRoleMatrix` test uses `includes`, so extra users or roles pass. | Exact: the business's users (the user who made it, and its own administrator) and each one's Administrator role, nothing more. |
| 4 | minor | Weak read tests: `getBelowReorderStock` filtered and never above reorder; `getRestockPickingList` never picked; `getInvoiceById` lines and amounts unchecked; `getHealth` not the real version; `getSalesReport` group summary unchecked; `listAssemblyItems` with `includes`; `getHierarchyAssignments` filtered. | Each now exact: below reorder unfiltered, then empty once above it; a line confirmed picked reads true and only it; the invoice's line, status and totals; the version read from `VERSION`; the summary by an item hierarchy (Fresh, and the untagged under a blank name); exactly Cheese; exactly Store. All passed: no further defect. |
| 5 | minor | The shelf sort puts a missing rack first, and compares racks as text with case. | D-11 widened, seen to fail: `natural-key` sorts racks naturally and without case (A9 before a10); no rack goes last. |
| 6 | minor | A shelf level is not validated. | D-11 widened, seen to fail: a level that is not a whole number from 0 up is refused, with the bad value named. |
| 7 | major | D-10: a blank `fromLocation`, or one holding none, is previewed at a cost of 0. | D-10 widened; its test, seen to fail, checks the preview refuses exactly as the assembly would (`require-on-hand`), with no location, from one holding none, and for more than is held. |
| 8 | minor | A customer's picking list (`getPickingList`) has no shelf order, though the spec says a restock has the same shelf order as a customer order. | D-13, a new defect: reproduced, seen to fail; `getPickingList` gives each line's position and lists them in walking order. The spec's words stand. |
| 9 | minor | Tests reckon today in the test, which near midnight UTC can differ from the server's day. | The trading reads and D-12 read the day back from the server's own posting. |
| 10 | major | The trial balance comparison matches accounts by name: two Miscellaneous (under different headers) would merge. | D-14, a new defect: reproduced with postings to Cost of Goods Sold and Write-offs, seen to fail with one row; the profit and loss comparison had the same fault. Both match by name and chart path. |

## The report

The reviewer's report was taken down in the development session as the ten findings above. It was not kept there word for word, so this record gives them as taken down, not the report's own text.

### Scope

The commit's new tests of what each read returns (`backend/test/core-api.test.ts`: the installation's reference reads, a business's set-up reads, a business's trading reads), and the fixes D-9 to D-12 with their tests and register entries.

### What it asked for

The findings in the table, each with a test that would catch the fault, and a second look at whether any assertion only checks that something is present rather than what it is.
