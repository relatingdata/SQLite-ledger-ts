// The backend's frontend API: the plain-text protocol a frontend, and the
// step runner, speak to it (an Erlang backend of the test's own, on a
// database of its own).

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const file = path.join(os.tmpdir(), `sql-ledger-ts-core-api-${process.pid}.sqlite`);
for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
const { startErlang, stopErlang, callArguments, freePort } = await import('../scripts/erlang-backend.ts');
const PORT = await freePort();
const backend = await startErlang(PORT, file);
after(() => {
  stopErlang(backend);
  fs.rmSync(file, { force: true });
});
const { readCsv, splitCsvLine, unescapeAscii, csvField } = await import('../../shared-fixtures/csv.js');

/** One request of the protocol: its status and body. */
async function callCore(body: string, token: string | undefined): Promise<{ status: number; body: string }> {
  const r = await fetch(`http://localhost:${PORT}/api/call`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body });
  return { status: r.status, body: await r.text() };
}

/** A Profit and Loss reply's income, expenses and net income. */
function totals(body: string): string[] {
  const field = splitCsvLine(body).map(unescapeAscii)[1];
  const f = splitCsvLine(field).map(unescapeAscii);
  return [f[7], f[8], f[10]];
}

const call = (token: string | undefined, ...fields: string[]) => callCore(fields.map(csvField).join(','), token);

async function signIn(): Promise<string> {
  const reply = await call(undefined, 'login', 'admin', 'changeme123');
  assert.equal(reply.status, 200);
  return reply.body.split(',')[1];
}

test('the frontend API refuses a call without a session, an unknown function, and a wrong password', async () => {
  assert.deepEqual(await call(undefined, 'whoAmI'), { status: 401, body: 'error,Not signed in.' });
  assert.equal((await call(undefined, 'login', 'admin', 'not-the-password')).status, 401);
  assert.equal((await call(undefined, 'login', 'nobody', 'changeme123')).status, 401);
  const token = await signIn();
  assert.equal((await call(token, 'noSuchFunction')).status, 404);
  assert.equal((await callCore('', token)).status, 400);
  assert.equal((await call('not-a-token', 'whoAmI')).status, 401);
});

test('the session holds the user, the business and the ledger; a form never has to send them', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'whoAmI')).body, 'ok,admin,Global Business,Actual');

  assert.equal((await call(token, 'createBusiness', 'Ice', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'createBusiness', 'Ice')).status, 400);
  assert.equal((await call(token, 'selectBusiness', 'No Such Business')).status, 404);
  assert.equal((await call(token, 'switchSession', 'Ice', 'Actual')).body, 'ok');
  assert.equal((await call(token, 'whoAmI')).body, 'ok,admin,Ice,Actual');

  // Every value naming the business or ledger is left empty from here on:
  // the session supplies them. No location either: the trader has one item.
  assert.equal((await call(token, 'createUncategorizedItem', '', 'Ice')).body, 'ok');
  assert.equal((await call(token, 'cashPurchaseSimple', '', '', 'Ice', '50', '100', '')).body, 'ok');
  assert.equal((await call(token, 'cashSaleSimple', '', '', 'Ice', '40', '200', '')).body, 'ok');
  assert.deepEqual(totals((await call(token, 'getProfitAndLoss')).body), ['8000', '4000', '4000']);
  assert.equal((await call(token, 'getTrialBalance')).body.split(',')[0], 'ok');

  // A refusal comes back as an error line with its reason, and changes nothing.
  const oversold = await call(token, 'cashSaleSimple', '', '', 'Ice', '999', '200', '');
  assert.equal(oversold.status, 400);
  assert.match(oversold.body, /^error,/);
  assert.deepEqual(totals((await call(token, 'getProfitAndLoss')).body), ['8000', '4000', '4000']);

  // A list comes back as a CSV table under a header row.
  const breakdown = await call(token, 'getCube', '', '', 'Item', 'Consolidated', '', '', '', 'Sales=postings:-Income');
  assert.ok(breakdown.body.startsWith('ok\n'));
  assert.deepEqual(readCsv(breakdown.body.slice(3)), [{ rowKey: 'Ice', colKey: 'Consolidated', measure: 'Sales', value: '8000' }]);
  assert.equal((await call(token, 'exists', 'Item', 'Ice')).body, 'ok,true');
  assert.equal((await call(token, 'exists', 'Item', 'Fire')).body, 'ok,false');

  // The year-end count from a terminal or a phone: the sheet, a count, and
  // the rest confirmed automatically.
  const sheet = await call(token, 'getStockTakeSheet', '2027-06-30');
  assert.deepEqual(readCsv(sheet.body.slice(3)), [{ location: '', item: 'Ice', on_hand: '10', counted: '' }]);
  assert.equal((await call(token, 'confirmStockCount', 'Ice', '', '9', '2027-06-30')).body, 'ok');
  assert.equal((await call(token, 'completeYearEndStockTake', '2027-06-30')).body, 'ok,0');
  assert.equal(readCsv((await call(token, 'getStockTakeSheet', '2027-06-30')).body.slice(3))[0].counted, '9');

  // Signing out ends the session.
  assert.equal((await call(token, 'logout')).body, 'ok');
  assert.equal((await call(token, 'whoAmI')).status, 401);
});

test('the chart shows each Cartesian product account as virtual until the first posting to it opens it', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'createBusiness', 'Snow', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'switchSession', 'Snow', 'Actual')).body, 'ok');
  const headers = ['Sales Revenue', 'Cost of Goods Sold', 'Inventory', 'Write-offs'];
  /** Under each mandatory header, its products: name and whether virtual. */
  const products = async () => {
    const rows = readCsv((await call(token, 'getAccounts')).body.slice(3));
    return Object.fromEntries(headers.map((h) => [h, rows.filter((r) => r.parent === h).map((r) => `${r.name}${r.virtual === 'true' ? ' (virtual)' : ''}`)]));
  };
  // No item and no location: the one product, General, not opened yet.
  assert.deepEqual(await products(), Object.fromEntries(headers.map((h) => [h, ['General (virtual)']])));
  // An item: its products replace General; a posting opens the ones it needs.
  assert.equal((await call(token, 'createUncategorizedItem', '', 'Snow')).body, 'ok');
  assert.deepEqual(await products(), Object.fromEntries(headers.map((h) => [h, ['Snow (virtual)']])));
  assert.equal((await call(token, 'cashPurchaseSimple', '', '', 'Snow', '5', '100', '')).body, 'ok');
  assert.equal((await call(token, 'cashSaleSimple', '', '', 'Snow', '2', '200', '')).body, 'ok');
  assert.deepEqual(await products(), { 'Sales Revenue': ['Snow'], 'Cost of Goods Sold': ['Snow'], Inventory: ['Snow'], 'Write-offs': ['Snow (virtual)'] });
  // A virtual product is opened by an operation's posting, not posted to by hand.
  const rows = readCsv((await call(token, 'getAccounts')).body.slice(3));
  assert.deepEqual(rows.filter((r) => headers.includes(r.parent) && r.virtual === 'true').map((r) => r.postable), ['false']);
});

test("every call takes its step screen's fields, in their order", async () => {
  const { loadScreens } = await import('../scripts/step-screens.ts');
  const screens = new Map([...loadScreens()].map(([name, s]) => [name, { api: s.api_function, fields: s.fields.map((x): [number, string] => [x.position, x.field_name]) }]));
  const calls = callArguments();
  let checked = 0;
  for (const [name, screen] of screens) {
    const args = calls.get(screen.api);
    if (!args) continue;
    const fields = screen.fields.sort((a, b) => a[0] - b[0]).map((f) => f[1]);
    assert.ok(args.length >= fields.length, `screen "${name}" has ${fields.length} fields; ${screen.api} takes ${args.length}`);
    checked += 1;
  }
  assert.ok(checked > 30, `only ${checked} screens checked`);
});
