// The terminal transcripts docs/user-manual-ch3b-tutorial-tui.md embeds,
// captured by `make tutorial-section-user-manual-tui` against
// "Tutorial Wine Retail Business" (built first by `make
// test-e2e-tutorial`, the api path of the same tutorial fixture the web
// chapter's screenshots come from) into docs/manual-images-tutorial-tui/.
// How each is captured: capture-tui.ts.
import { captureTutorialScreens, clickButton } from './capture-tui.js';

await captureTutorialScreens('Tutorial Wine Retail Business', '../docs/manual-images-tutorial-tui', 60, [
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
  { label: 'Locations', name: '19-locations' },
  { label: 'Quotation', name: '20-quotation' },
  { label: 'Sales and Margin', name: '21-sales-and-margin' },
  { label: 'Year End Close', name: '22-year-end-close' },
  { label: 'Users', name: '23-users' },
], 'Actual 2027-28');
