# Bins, scanning and photos: a plan

Direction from the owner, 30 December 2026. Queued after the tests of
every read and after problem reports (tickets).

- **Bins.** Each shelf position (location, side, rack, level) is a thing
  in its own right, with a barcode label. Where each item is kept is
  already stored (D-11); bins give those positions identity.
- **Two scans.** Picking and counting tick a line only when both match
  the list: the bin's barcode, then the item's. This applies to a sales
  pick, a restock run and a stock take in walking order.
- **Misplaced stock.** An item scanned at a bin it does not belong to is
  offered back to its own: "this belongs at A-3-2: move it?". The move is
  recorded as one.
- **Photos.**
  - A reference photo of each bin and each item is shown beside the line
    to pick.
  - A photo taken on the phone at any discrepancy (a count that differs,
    stock out of place) is attached to the count or the move as
    evidence.
- **On a phone.** In the browser, nothing to install:
  - a Bluetooth or clip-on scanner types like a keyboard, which the
    screens already handle;
  - the camera scans where the browser supports it.
- **Requirements first.** Each is numbered in the Functional
  Specification and tested before it is built, as every requirement is.
