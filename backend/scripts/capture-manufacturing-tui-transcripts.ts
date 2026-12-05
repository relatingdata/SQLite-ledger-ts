// The terminal transcripts docs/user-manual-ch4b-manufacturing-tutorial-tui.md
// embeds, captured by `make tutorial-section-user-manual-manufacturing-tui`
// against "Tutorial Window & Door Manufacturing" (built first by `make
// test-e2e-manufacturing-tutorial`, the api path of the fixture the web
// chapter's screenshots come from) into
// docs/manual-images-manufacturing-tutorial-tui/. Taller than the retail
// capture: this business's Balance Sheet has many more accounts. How each
// is captured: capture-tui.ts.
import { captureTutorialScreens, clickButton } from './capture-tui.js';

await captureTutorialScreens('Tutorial Window & Door Manufacturing', '../docs/manual-images-manufacturing-tutorial-tui', 60, [
  { label: 'General Journal', name: '05-general-journal' },
  { label: 'Balance Sheet', name: '06-balance-sheet' },
  { label: 'New Business', name: '07-new-business' },
  { label: 'Business Structure', name: '08-business-structure', then: [
    { after: 'item-hierarchies', act: clickButton('Item Hierarchies') },
    { after: 'other-hierarchies', act: clickButton('Other Hierarchies') },
  ] },
  { label: 'Purchase', name: '11-purchase' },
  { label: 'Cash Purchase', name: '12-cash-purchase' },
  { label: 'Purchase Order', name: '13-purchase-order' },
  { label: 'Payment', name: '14-payment' },
  { label: 'Sale', name: '15-ar-sale' },
  { label: 'Cash Sale', name: '16-cash-sale' },
  { label: 'Customers', name: '17-customers' },
  { label: 'POS Terminal (retail register)', name: '18-pos-terminal' },
  { label: 'Sales and Margin', name: '21-sales-and-margin' },
  { label: 'Year End Close', name: '22-year-end-close' },
]);
