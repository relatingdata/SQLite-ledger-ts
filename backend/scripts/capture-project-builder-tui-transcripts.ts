// The terminal transcripts docs/user-manual-ch5b-project-builder-tutorial-tui.md
// embeds, captured by `make tutorial-section-user-manual-project-builder-tui`
// against "Tutorial Dwelling Construction" (built first by `make
// test-e2e-project-builder-tutorial`, the api path of the fixture Chapter
// 5 describes) into docs/manual-images-project-builder-tutorial-tui/.
// Tall enough for the Profit and Loss, the whole business and then each
// project. How each is captured: capture-tui.ts.
import { captureTutorialScreens, clickButton } from './capture-tui.js';

await captureTutorialScreens('Tutorial Dwelling Construction', '../docs/manual-images-project-builder-tutorial-tui', 110, [
  { label: 'Business Structure', name: '08-business-structure', then: [
    { after: 'item-hierarchies', act: clickButton('Item Hierarchies') },
    { after: 'other-hierarchies', act: clickButton('Other Hierarchies') },
  ] },
  { label: 'Employee Directory', name: '09-employees' },
  { label: 'Projects', name: '10-projects' },
  { label: 'Inventory Listing', name: '11-inventory-listing' },
  { label: 'Trial Balance', name: '12-trial-balance' },
  // Then again as of the end of the financial year, after both projects start.
  { label: 'Balance Sheet', name: '13-balance-sheet', then: [
    { after: 'year-end', act: (page) => page.locator('input[type=date] >> nth=0').fill('2027-06-30') },
  ] },
  { label: 'Profit and Loss', name: '14-profit-and-loss' },
]);
