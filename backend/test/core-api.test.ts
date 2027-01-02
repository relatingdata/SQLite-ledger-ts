import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
// The backend's frontend API: the plain-text protocol a frontend, and the
// step runner, speak to it (an Erlang backend of the test's own, on a
// database of its own).

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const file = path.join(os.tmpdir(), `sql-ledger-ts-core-api-${process.pid}.sqlite`);
// Where the backends write a user's recording (docs/pm-debugging.md).
const recordings = fs.mkdtempSync(path.join(os.tmpdir(), 'sql-ledger-ts-recordings-'));
process.env.RECORDING_DIR = recordings;
for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
const { startErlang, stopErlang, callArguments, freePort } = await import('../scripts/erlang-backend.ts');
const PORT = await freePort();
const backend = await startErlang(PORT, file);
after(() => {
  stopErlang(backend);
  fs.rmSync(file, { force: true });
  fs.rmSync(recordings, { recursive: true, force: true });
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

/** One line of a call's lines, each field as the wire writes it. */
function csvEscapeLine(line: string): string {
  return line.split(',').map((f) => csvField(f)).join(',');
}

async function signIn(): Promise<string> {
  const reply = await call(undefined, 'login', 'admin', 'changeme123');
  assert.equal(reply.status, 200);
  return reply.body.split(',')[1];
}

/** A backend of its own, its environment changed by `env` while it starts
 * (a child copies the environment when it is spawned), on a database of its
 * own; `fn` is given a way to call it signed in (signing in first), and a
 * way to call it without signing in. The environment, the backend and the
 * database are put back or removed whatever happens. */
async function withOwnBackend(env: Record<string, string>, fn: (at: (line: string) => Promise<string>, raw: (line: string) => Promise<string>) => Promise<void>): Promise<void> {
  const db = path.join(os.tmpdir(), `sql-ledger-ts-own-${process.pid}-${Date.now()}.sqlite`);
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  let own: Awaited<ReturnType<typeof startErlang>> | undefined;
  try {
    const port = await freePort();
    Object.assign(process.env, env);
    try {
      own = await startErlang(port, db);
    } finally {
      for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    const post = (body: string, token?: string) => fetch(`http://localhost:${port}/api/call`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body }).then((r) => r.text());
    let token: string | undefined;
    const at = async (line: string) => {
      token ??= (await post('login,admin,changeme123')).split(',')[1];
      return post(line, token);
    };
    await fn(at, (line) => post(line));
  } finally {
    if (own) stopErlang(own);
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(db + suffix, { force: true });
  }
}

/** A folder of its own that nothing has made yet, under one that is removed afterwards. */
function unmadeFolder(name: string): { folder: string; cleanUp: () => void } {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), `sql-ledger-ts-${name}-`));
  return { folder: path.join(top, 'not-made-yet'), cleanUp: () => fs.rmSync(top, { recursive: true, force: true }) };
}

test('D-1: each posting rule is logged where POSTING_RULES_LOG says, even when its folder does not exist yet, as on a fresh checkout', async () => {
  const { folder, cleanUp } = unmadeFolder('rules');
  const log = path.join(folder, 'posting-rules-used.log');
  try {
    await withOwnBackend({ POSTING_RULES_LOG: log }, async (at) => {
      for (const line of ['createBusiness,Rules AU,2026-27,sole trader,AUD,,', 'switchSession,Rules AU,Actual', 'addBusinessCurrency,Rules AU,USD',
                          'setCurrencyExchangeRate,Rules AU,USD,AUD,15000,15500', 'buyCurrency,Rules AU,Actual,USD,10000,15000,2026-11-15'])
        assert.match(await at(line), /^ok/, line);
    });
    assert.ok(fs.existsSync(log), 'the log was not written');
    assert.match(fs.readFileSync(log, 'utf8'), /^currency-purchase$/m);
    // A log that cannot be written (its folder would be under a file) fails the posting with the write's own error, so it cannot pass unseen.
    fs.writeFileSync(path.join(path.dirname(folder), 'a-file'), '');
    await withOwnBackend({ POSTING_RULES_LOG: path.join(path.dirname(folder), 'a-file', 'rules.log') }, async (at) => {
      for (const line of ['createBusiness,Rules AU,2026-27,sole trader,AUD,,', 'switchSession,Rules AU,Actual', 'addBusinessCurrency,Rules AU,USD',
                          'setCurrencyExchangeRate,Rules AU,USD,AUD,15000,15500'])
        assert.match(await at(line), /^ok/, line);
      assert.match(await at('buyCurrency,Rules AU,Actual,USD,10000,15000,2026-11-15'), /^error,.*badmatch.*(eexist|enotdir)/);
    });
  } finally {
    cleanUp();
  }
});

test('D-3: each call is logged where CALLS_LOG says, even when its folder does not exist yet, as on a fresh checkout', async () => {
  const { folder, cleanUp } = unmadeFolder('calls');
  const log = path.join(folder, 'calls-used.log');
  try {
    await withOwnBackend({ CALLS_LOG: log }, async (at) => {
      assert.match(await at('createBusiness,Calls AU,2026-27,sole trader,AUD,,'), /^ok/);
    });
    assert.ok(fs.existsSync(log), 'the log was not written');
    assert.match(fs.readFileSync(log, 'utf8'), /^createBusiness$/m);
    // A log that cannot be written (its folder would be under a file) fails the call with the write's own error, so it cannot pass unseen: signing in, the first call, fails so.
    fs.writeFileSync(path.join(path.dirname(folder), 'a-file'), '');
    await withOwnBackend({ CALLS_LOG: path.join(path.dirname(folder), 'a-file', 'calls.log') }, async (_at, raw) => {
      assert.match(await raw('login,admin,changeme123'), /^error,.*badmatch.*(eexist|enotdir)/);
    });
  } finally {
    cleanUp();
  }
});

test('D-4: a posting rule whose posting is refused is not logged as posted', async () => {
  const { folder, cleanUp } = unmadeFolder('refused');
  const log = path.join(folder, 'posting-rules-used.log');
  try {
    await withOwnBackend({ POSTING_RULES_LOG: log }, async (at) => {
      for (const line of ['createBusiness,Refused AU,2026-27,sole trader,AUD,,', 'switchSession,Refused AU,Actual', 'createAndConfigureLocation,,Store',
                          'createUncategorizedItem,,Milk'])
        assert.match(await at(line), /^ok/, line);
      // Nothing on hand: the sale is refused by the sell rule's own check.
      assert.match(await at('cashSaleSimple,,Store,Milk,1,300,'), /^error,.*on hand/);
    });
    const logged = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    assert.doesNotMatch(logged, /^sell$/m, 'the refused sale was logged as posted');
  } finally {
    cleanUp();
  }
});

test('D-8: a read changes nothing, so none is recorded: a contact\'s credit status, the cash flow forecast, a currency shortfall, the reports and the listings that posted what had fallen due; that is posted by the system each day', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Reads AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createContact', 'Sea Co', 'Provider');
  const recording = path.join(recordings, 'admin.recording');
  const before = fs.existsSync(recording) ? fs.readFileSync(recording, 'utf8').length : 0;
  assert.equal(await ok('startRecording'), 'ok,true');
  // A contact with nothing owed yet has no account of its own: reading its credit status must not make one.
  assert.match(await ok('getCreditStatus', 'Sea Co'), /^ok,0,/);
  await ok('getCashFlowForecast', B, 'Actual', '2026-12-31', '30');
  await ok('currencyShortfall', B, 'Actual', 'Sea Co', '100');
  // The reports and listings that made what they did not find, or posted what had fallen due.
  for (const read of ['getTrialBalance', 'getAccounts', 'getReconcilableAccounts', 'listAccruals', 'listPrepayments', 'listLoans', 'listRecurringJournals', 'listFixedAssets']) await ok(read, B, 'Actual');
  await ok('getCashFlowStatement', B, 'Actual', '2026-07-01', '2026-12-31');
  await ok('getGrossProfit', B, 'Actual', '', '', '', '', '');
  await ok('listJournalEntries', B, 'Actual', '', '');
  await ok('listBusinessCurrencies', B);
  assert.equal(await ok('stopRecording'), 'ok,false');
  // What falls due is posted by the system, each day (the server's own call, with no session): no user may make it.
  assert.deepEqual(await call(token, 'postAllDue'), { status: 401, body: 'error,"Only the system posts what falls due, each day."' });
  // Made with no session, as the server makes it, it posts in every business and lists no ledger as failed.
  assert.equal((await call(undefined, 'postAllDue')).body, 'ok\nbusiness,ledger,reason\n');
  // The recording opens with the session's business and ledger; anything after it is a change.
  const recorded = fs.readFileSync(recording, 'utf8').slice(before).split('\n').filter((l) => l.startsWith('"Call"')).slice(1);
  // The recording file is the user's, shared with the other tests: left as it was found.
  fs.writeFileSync(recording, fs.readFileSync(recording, 'utf8').slice(0, before));
  assert.deepEqual(recorded, [], 'a read changed the books');
});

test('no call named get or list, nor any declared to change nothing, changes a business just made, called with blank values or the business\'s own names (D-8, review 1 of the defect lifecycle)', async () => {
  const token = await signIn();
  const B = 'Fresh AU';
  for (const [name, ...values] of [['createBusiness', B, '2026-27', 'sole trader', 'AUD', '', ''], ['switchSession', B, 'Actual'], ['createContact', 'Sea Co', 'Provider'],
    ['createContact', 'Cust Co', 'Customer'], ['createAndConfigureLocation', '', 'Store'], ['createUncategorizedItem', '', 'Milk']]) {
    assert.equal((await call(token, name, ...values)).status, 200, name);
  }
  const entities = fs.readFileSync(path.join(import.meta.dirname, '../../application/application.entities'), 'utf8');
  const reads = entities.split(/\n(?=      \()/).flatMap((block) => {
    const name = block.match(/^      \(([A-Za-z]+) :Call\b/)?.[1];
    return name && (/^(get|list)[A-Z]/.test(name) || /^        \(Changes \. (nothing|discarded)\)$/m.test(block)) ? [name] : [];
  });
  assert.ok(reads.length > 100 && reads.includes('qualityReview'), `only ${reads.length} reads found`);
  const wrote: string[] = [];
  for (const name of reads) {
    for (const values of [[B, 'Actual'], [], [B], ['Sea Co'], ['Milk'], [B, 'Actual', '2026-07-01', '2026-12-31'], [B, 'Actual', 'Cash and Bank', '2026-12-31']]) {
      const r = await call(token, name, ...values);
      if (/would have changed the books/.test(r.body)) wrote.push(`${name}(${values.join(',')})`);
    }
  }
  assert.deepEqual(wrote, []);
  // A preview shows what it would do, and keeps none of it: the books are as they were.
  const before = (await call(token, 'getAccounts')).body;
  assert.equal((await call(token, 'previewTranslation', B, 'Actual', '2026-12-31')).status, 200);
  assert.equal((await call(token, 'getAccounts')).body, before);
});

test('D-9: the trial balance and profit and loss of two ledgers are compared, once each has postings', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Compare AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createLedgerSimple', B, 'Budget');
  await ok('createCustomerSimple', B, 'Mrs Smith', '');
  // Actual: $200 owed by Mrs Smith for a sale. Budget: $150 of sales, banked.
  await ok('createSalesInvoiceSimple', B, 'Mrs Smith', 'INV-1', '20000', '');
  await ok('postSalesInvoiceSimple', B, 'INV-1');
  await ok('stageJournalLine', 'BUD-1', B, 'Budget', 'Cash and Bank', '15000');
  await ok('stageJournalLine', 'BUD-1', B, 'Budget', 'Sales Revenue', '-15000');
  await ok('postJournalEntrySimple', 'BUD-1', B, 'Budget');
  // Each account (a sale to the Sales Revenue header posts to its Miscellaneous): Actual's debit and credit, then Budget's.
  const tb = splitCsvLine((await ok('getTrialBalanceComparison', B, 'Actual', 'Budget')).slice(3));
  assert.deepEqual(tb.slice(0, 2), ['Actual', 'Budget']);
  const rows = Object.fromEntries(splitCsvLine(tb[2]).map((r) => { const f = splitCsvLine(r); return [f[1], f.slice(3)]; }));
  assert.deepEqual(rows, { 'Cash and Bank': ['0', '0', '15000', '0'], 'Mrs Smith': ['20000', '0', '0', '0'], Miscellaneous: ['0', '20000', '0', '15000'] });
  // Income, expenses and profit in each, and the difference: Budget less Actual.
  const pl = splitCsvLine((await ok('getProfitAndLossComparison', B, 'Actual', 'Budget')).slice(3));
  assert.deepEqual(pl.slice(0, 2), ['Actual', 'Budget']);
  assert.deepEqual(splitCsvLine(pl[2]).map((r) => splitCsvLine(r)), [['Miscellaneous', '', '20000', '15000', '-5000']]);
  assert.equal(pl[3], '', 'no expenses in either');
  assert.deepEqual(pl.slice(4), ['20000', '15000', '0', '0', '20000', '15000', '-5000']);
});

test('each journal entry is numbered in its book: manual, sales, purchases, receipts, payments, stock, payroll or adjustments, in sequence with no gaps', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Books Numbered AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Store', 'Shop']) await ok('createAndConfigureLocation', '', l);
  await ok('createUncategorizedItem', '', 'Milk');
  await ok('createCustomerSimple', B, 'Mrs Smith', '');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '10', '150');
  await ok('cashPurchaseSimple', '', 'Store', 'Milk', '5', '100', '');
  await ok('cashSaleSimple', '', 'Store', 'Milk', '1', '300', '');
  await ok('createSalesInvoiceSimple', B, 'Mrs Smith', 'INV-1', '20000', '');
  await ok('postSalesInvoiceSimple', B, 'INV-1');
  await ok('recordSettlement', 'AR', B, 'Actual', 'Mrs Smith', 'R-1', '5000', '', '', '');
  await ok('recordSettlement', 'AP', B, 'Actual', 'Dairy Co', 'P-1', '3000', '', '', '');
  await ok('transferItemsSimple', B, 'Milk', 'Store', 'Shop', '2', 'T-1', 'Actual');
  await ok('stageJournalLine', 'J-1', B, 'Actual', 'Cash and Bank', '100');
  await ok('stageJournalLine', 'J-1', B, 'Actual', 'Miscellaneous', '-100');
  await ok('postJournalEntrySimple', 'J-1', B, 'Actual');
  // A sale refused (more than is held) takes no number: the next is the next in the book.
  assert.notEqual((await call(token, 'cashSaleSimple', '', 'Shop', 'Milk', '99', '300', '')).status, 200);
  await ok('cashSaleSimple', '', 'Shop', 'Milk', '1', '300', '');
  const entries = readCsv((await ok('listJournalEntries', B, 'Actual', '', '')).slice(3));
  const booked = entries.map((e) => [e.reference, e.description]);
  const own = (prefix: string) => entries.map((e) => e.description).find((d) => d.startsWith(prefix))!;
  assert.deepEqual(booked.sort(), [
    ['MAN-000 000 001', 'J-1'],
    ['PAY-000 000 001', own('PURCHASE-')],
    ['PAY-000 000 002', 'P-1'],
    ['PUR-000 000 001', own('B-1')],
    ['REC-000 000 001', entries.filter((e) => e.description.startsWith('SALE-')).map((e) => e.description).sort()[0]],
    ['REC-000 000 002', 'R-1'],
    ['REC-000 000 003', entries.filter((e) => e.description.startsWith('SALE-')).map((e) => e.description).sort()[1]],
    ['SAL-000 000 001', 'INV-1'],
    ['STK-000 000 001', 'T-1'],
  ]);
  // An entry is found by its own reference, as before, or by its number in its book.
  assert.equal(await ok('getEntry', 'SAL-000 000 001', B, 'Actual'), await ok('getEntry', 'INV-1', B, 'Actual'));
  // Each ledger numbers its own books.
  await ok('createLedgerSimple', B, 'Budget');
  await ok('stageJournalLine', 'J-1', B, 'Budget', 'Cash and Bank', '100');
  await ok('stageJournalLine', 'J-1', B, 'Budget', 'Miscellaneous', '-100');
  await ok('postJournalEntrySimple', 'J-1', B, 'Budget');
  assert.deepEqual(readCsv((await ok('listJournalEntries', B, 'Budget', '', '')).slice(3)).map((e) => [e.reference, e.description]), [['MAN-000 000 001', 'J-1']]);
});

test('the code is refused if any posting rule names no book, so every entry is numbered in one', () => {
  // A posting form with a book is made; one without is refused, naming the rule.
  const run = (clauses: string) => spawnSync('erl', ['-noshell', '-pa', new URL('../../server/ebin', import.meta.url).pathname, '-eval',
    `try loader:posting(<<"made-up-rule">>, [amount], [${clauses}]), io:format("made~n") catch error:E -> io:format("~p~n", [E]) end, halt().`], { encoding: 'utf8' });
  assert.equal(run('[book, <<"MAN">>], [reference, <<"R-1">>]').stdout, 'made\n');
  assert.equal(run('[reference, <<"R-1">>]').stdout, 'The posting rule made-up-rule names no book.\nposting_rule_names_no_book\n');
});

test('D-14: two accounts of the same name are compared each on its own, not added together', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const records = (f: string) => splitCsvLine(f).map((r) => splitCsvLine(r));
  const B = 'Same Names AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createLedgerSimple', B, 'Budget');
  // Actual: $30 to Cost of Goods Sold and $20 to Write-offs, each header posting to its
  // own Miscellaneous. Budget: $10 to Write-offs.
  const lines = { Actual: [['Cost of Goods Sold', '3000'], ['Write-offs', '2000'], ['Cash and Bank', '-5000']], Budget: [['Write-offs', '1000'], ['Cash and Bank', '-1000']] };
  for (const [ledger, ls] of Object.entries(lines)) {
    for (const [account, amount] of ls) await ok('stageJournalLine', 'J-1', B, ledger, account, amount);
    await ok('postJournalEntrySimple', 'J-1', B, ledger);
  }
  // Two rows named Miscellaneous, each of its own account: Actual's two, Budget's
  // against Write-offs' only.
  const tb = splitCsvLine((await ok('getTrialBalanceComparison', B, 'Actual', 'Budget')).slice(3));
  const rows = records(tb[2]);
  assert.deepEqual(rows.map((f) => [f[1], ...f.slice(3)]).sort(),
    [['Cash and Bank', '0', '5000', '0', '1000'], ['Miscellaneous', '2000', '0', '1000', '0'], ['Miscellaneous', '3000', '0', '0', '0']]);
  assert.equal(new Set(rows.map((f) => f[0])).size, 3, 'each row its own account');
  const pl = splitCsvLine((await ok('getProfitAndLossComparison', B, 'Actual', 'Budget')).slice(3));
  assert.deepEqual(records(pl[3]).sort(), [['Miscellaneous', '', '2000', '1000', '-1000'], ['Miscellaneous', '', '3000', '0', '-3000']]);
});

test('D-10: an assembly\'s preview costs its materials where they are held', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Assemble AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  for (const it of ['Milk', 'Cheese']) await ok('createUncategorizedItem', '', it);
  await ok('setBomComponent', 'Cheese', B, 'Milk', '2', 'each');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '10', '150');
  // Two cheeses use four milks from the store, at $1.50 each.
  assert.deepEqual(readCsv((await ok('previewAssembly', B, 'Actual', 'Cheese', '2', 'Store')).slice(3)).map((r) => [r.component, r.quantity, r.cost_minor]), [['Milk', '4', '600']]);
  // With no location, from one holding none, or for more than the store holds, the
  // preview refuses as the assembly itself would, rather than costing it at nothing.
  await ok('createAndConfigureLocation', '', 'Shop');
  for (const [from, quantity] of [['', '2'], ['Shop', '2'], ['Store', '6']]) {
    const preview = await call(token, 'previewAssembly', B, 'Actual', 'Cheese', quantity, from);
    const assembly = await call(token, 'assembleFromBomSimple', B, 'Actual', 'Cheese', quantity, from, from, 'ASM-1');
    assert.notEqual(assembly.status, 200, `assembling ${quantity} from "${from}"`);
    assert.deepEqual([preview.status, preview.body], [assembly.status, assembly.body], `previewing ${quantity} from "${from}"`);
  }
});

test('D-11: an item\'s place at a location is kept, and the stock take and the restock picking list walk the places in the business\'s own order', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Places AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  // The business's own hierarchies of places, each value in the order the business walks it:
  // bays 1, 2, 3, then 10 (not as text would have it), tiers from the top down.
  for (const [h, values] of [['Aisle', ['North', 'South']], ['Bay', ['1', '2', '3', '10']], ['Tier', ['Top', 'Middle', 'Bottom']]] as const) {
    await ok('createHierarchySimple', B, h, 'Locations');
    for (const v of values) await ok('createHierarchyValueSimple', B, h, v);
  }
  const places: [string, string][] = [['Milk', 'North,3,Middle'], ['Cheese', 'North,1,Bottom'], ['Butter', 'South,1,Top'], ['Yoghurt', 'North,1,Top'], ['Honey', 'South,10,Top'], ['Eggs', '']];
  for (const [item, place] of places) {
    await ok('createUncategorizedItem', '', item);
    await ok('purchaseGoodsOnAccountSimple', B, 'Actual', `B-${item}`, 'Dairy Co', '', 'Store', item, '10', '100');
    await ok('setItemLocationLevels', item, 'Store', '20', '50', '15', B, 'Actual');
    if (place) await ok('setItemPlace', B, item, 'Store', 'Aisle,Bay,Tier', place);
  }
  assert.deepEqual(splitCsvLine(await ok('getItemLocation', 'Milk', 'Store')), ['ok', '10', '20', '50', '15', 'Aisle: North, Bay: 3, Tier: Middle']);
  // Levels set again leave the place as it was.
  await ok('setItemLocationLevels', 'Milk', 'Store', '25', '50', '15', B, 'Actual');
  assert.deepEqual(splitCsvLine(await ok('getItemLocation', 'Milk', 'Store')), ['ok', '10', '25', '50', '15', 'Aisle: North, Bay: 3, Tier: Middle']);
  // A place is a value of each of the hierarchies it names, each one the business has.
  for (const [hs, vs, refusal] of [['Aisle,Shelf', 'North,1', 'No hierarchy named ""Shelf"".'], ['Aisle,Tier', 'North,Roof', '""Tier"" has no value ""Roof"".'], ['Aisle,Tier', 'North', 'A place is a value of each of its hierarchies.']]) {
    assert.equal((await call(token, 'setItemPlace', B, 'Milk', 'Store', hs, vs)).body, `error,${refusal.includes('"') ? `"${refusal}"` : refusal}`);
  }
  // The stock listing shows each item's place, for the screen to show and change.
  const listed = readCsv((await ok('getInventoryListingByLocation', B, '')).slice(3)).filter((r) => r.location === 'Store');
  assert.deepEqual(listed.map((r) => [r.item, r.place]).sort(), [['Butter', 'Aisle: South, Bay: 1, Tier: Top'], ['Cheese', 'Aisle: North, Bay: 1, Tier: Bottom'], ['Eggs', ''],
    ['Honey', 'Aisle: South, Bay: 10, Tier: Top'], ['Milk', 'Aisle: North, Bay: 3, Tier: Middle'], ['Yoghurt', 'Aisle: North, Bay: 1, Tier: Top']]);
  // Walking order: each hierarchy in turn, its values in the business's order; the eggs, placed nowhere, last.
  const walk = ['Yoghurt', 'Cheese', 'Milk', 'Butter', 'Honey', 'Eggs'];
  const placeOf = Object.fromEntries(listed.map((r) => [r.item, r.place]));
  const take = splitCsvLine(await ok('createStockTake', 'Store', '2026-12-30', B))[1];
  const sheet = splitCsvLine((await ok('getStockTake', take)).slice(3));
  assert.deepEqual(splitCsvLine(sheet[4]).map((r) => splitCsvLine(r)).map((f) => [f[1], f[2], f[3]]), walk.map((w) => [w, placeOf[w], '10']));
  // A restock run picked from the store in the same order, each line keeping its number.
  const r = await callCore([['getRestockPickingList', 'RUN-1', 'Store'], ['Milk', '2'], ['Cheese', '1'], ['Yoghurt', '3'], ['Butter', '1']].map((l) => l.map(csvField).join(',')).join('\n'), token);
  assert.equal(r.status, 200, r.body);
  assert.deepEqual(readCsv(r.body.slice(3)).map((x) => [x.invoiceLineId, x.item, x.quantity, x.place, x.picked]),
    [['3', 'Yoghurt', '3', placeOf.Yoghurt, 'false'], ['2', 'Cheese', '1', placeOf.Cheese, 'false'], ['1', 'Milk', '2', placeOf.Milk, 'false'], ['4', 'Butter', '1', placeOf.Butter, 'false']]);
  // The milk confirmed picked: its line, and only its line, reads as picked.
  await ok('confirmRestockPickedLine', 'RUN-1', 'Milk', B, 'Actual');
  const again = await callCore([['getRestockPickingList', 'RUN-1', 'Store'], ['Milk', '2'], ['Cheese', '1'], ['Yoghurt', '3'], ['Butter', '1']].map((l) => l.map(csvField).join(',')).join('\n'), token);
  assert.deepEqual(readCsv(again.body.slice(3)).map((x) => [x.item, x.picked]), [['Yoghurt', 'false'], ['Cheese', 'false'], ['Milk', 'true'], ['Butter', 'false']]);
  // A place taken away: the milk then walks last, placed nowhere.
  await ok('setItemPlace', B, 'Milk', 'Store', '', '');
  assert.deepEqual(splitCsvLine(await ok('getItemLocation', 'Milk', 'Store')), ['ok', '10', '25', '50', '15', '']);
});

test('D-15: no kind of place is built in: places are of whatever hierarchies the business names, as many as it likes, walked in its own order', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Zones AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createAndConfigureLocation', '', 'Depot');
  // Two hierarchies no one would build in, their values out of any text order: Z9 is walked before Z1.
  for (const [h, values] of [['Zone', ['Dry', 'Cold']], ['Slot', ['Z9', 'Z1']]] as const) {
    await ok('createHierarchySimple', B, h, 'Locations');
    for (const v of values) await ok('createHierarchyValueSimple', B, h, v);
  }
  for (const [item, place] of [['Peas', 'Cold,Z9'], ['Rice', 'Dry,Z1'], ['Oats', 'Dry,Z9']]) {
    await ok('createUncategorizedItem', '', item);
    await ok('cashPurchaseSimple', '', 'Depot', item, '5', '100', '');
    await ok('setItemPlace', B, item, 'Depot', 'Zone,Slot', place);
  }
  const take = splitCsvLine(await ok('createStockTake', 'Depot', '2026-12-30', B))[1];
  const sheet = splitCsvLine((await ok('getStockTake', take)).slice(3));
  assert.deepEqual(splitCsvLine(sheet[4]).map((r) => splitCsvLine(r)).map((f) => [f[1], f[2]]),
    [['Oats', 'Zone: Dry, Slot: Z9'], ['Rice', 'Zone: Dry, Slot: Z1'], ['Peas', 'Zone: Cold, Slot: Z9']]);
  // The levels of an item at a location are its levels only: no position among them.
  assert.equal(splitCsvLine(await ok('getItemLocation', 'Peas', 'Depot')).length, 6);
  // And the application names no kind of place: no side, rack or shelf level of its own.
  const source = readFileSync(new URL('../../application/application.entities', import.meta.url), 'utf8');
  for (const word of ['#"Shelf Side"', '#"Rack"', '#"Level"', 'shelf_side', 'shelfSide']) assert.ok(!source.includes(word), `the application names ${word}`);
});

test('D-12: the stock movement report shows only what was received, moved and sold, not stock used or written off', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const records = (f: string) => (f === '' ? [] : splitCsvLine(f).map((r) => splitCsvLine(r)));
  const B = 'Moves AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Store', 'Shop', 'Quarantine']) await ok('createAndConfigureLocation', '', l);
  await ok('setQuarantineLocation', B, 'Quarantine');
  for (const it of ['Milk', 'Cheese']) await ok('createUncategorizedItem', '', it);
  await ok('setBomComponent', 'Cheese', B, 'Milk', '2', 'each');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('createCustomerSimple', B, 'Mrs Smith', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '10', '150');
  // The day as the server dated the purchase: the day each movement below is dated too.
  const today = readCsv((await ok('listJournalEntries', B, 'Actual', '', '')).slice(3))[0].occurrence_date;
  // Received 10; moved 2 to the shop; sold 1 there, and 1 more for nothing; 1 dispatched as sold from the store.
  await ok('transferItemsSimple', B, 'Milk', 'Store', 'Shop', '2', 'T-1', 'Actual');
  await ok('cashSaleSimple', '', 'Shop', 'Milk', '1', '300', '');
  await ok('cashSaleSimple', '', 'Shop', 'Milk', '1', '0', '');
  await ok('dispatchStockQuantitySimple', 'DQ-1', B, 'Actual', 'Milk', 'Store', '1');
  // Used: 1 on a job, 2 in a cheese, 1 written off. None of these is received, moved or sold.
  await ok('openJobSimple', B, 'Refit', 'Mrs Smith');
  await ok('issueToJobSimple', B, 'Refit', 'SC-1', 'Milk', 'Store', '1');
  await ok('assembleFromBomSimple', B, 'Actual', 'Cheese', '1', 'Store', 'Store', 'ASM-1');
  await ok('writeOffItems', B, 'Actual', 'W-1', 'Milk', '1', '150', '', '', 'spoilt', today, 'Store');
  // One held (moved to quarantine) and returned to Dairy Co: a receipt taken back.
  await ok('holdStock', B, 'Actual', 'Milk', 'Store', '', '1', today, 'complaint');
  await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'return', '', today, 'Dairy Co', 'sour');
  // Two found at a count of the store: an adjustment, not a receipt.
  const take = splitCsvLine(await ok('createStockTake', 'Store', today, B))[1];
  await ok('recordStockTakeCount', take, 'Milk', '4');
  await ok('completeStockTake', take, B, 'Actual', '', '', '');
  const moves = splitCsvLine((await ok('getStockMovementReport', B, 'Actual', '', '')).slice(3));
  assert.deepEqual(records(moves[0]), [['Milk', '', '10', today, 'Store', 'Dairy Co'], ['Milk', '', '-1', today, 'Quarantine', 'Dairy Co']], 'receipts');
  assert.deepEqual(records(moves[1]), [['Milk', '', '2', today, 'Store', 'Shop'], ['Milk', '', '1', today, 'Store', 'Quarantine']], 'transfers');
  assert.deepEqual(records(moves[2]), [['Milk', '', '1', today, 'Shop', '', '300'], ['Milk', '', '1', today, 'Shop', '', '0'], ['Milk', '', '1', today, 'Store', '', '0']], 'sales');
});

test('the installation\'s reference reads: its version, languages, roles, business types and their charts, vocabulary, contact person types and FBT prototypes', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  assert.equal(await ok('getHealth'), `ok,true,${readFileSync(new URL('../../VERSION', import.meta.url), 'utf8').trim()}`);
  assert.deepEqual((await rows('getLanguages')).map((r) => r.name), ['Arabic', 'Danish', 'English', 'French', 'German', 'Hebrew', 'Italian']);
  assert.deepEqual((await rows('getRoles')).map((r) => r.name), ['Accountant', 'Administrator', 'Bookkeeper', 'Developer', 'Read-Only', 'Security Administrator']);
  const types = await rows('getBusinessTypes');
  assert.deepEqual(types.map((r) => r.name), ['Incorporated Company', 'Partnership', 'Pty Ltd Company', 'Sole Trader']);
  assert.equal(types.find((r) => r.name === 'Sole Trader')!.questions, 'Owner name');
  assert.equal(types.find((r) => r.name === 'Partnership')!.questions, 'Number of partners,Names of partners,Profit-sharing ratio');
  // A sole trader's chart: each type, then its accounts.
  assert.deepEqual((await rows('getBusinessTypeAccounts', 'Sole Trader')).map((r) => r.name), [
    'Asset', 'Accounts Receivable', 'Cash and Bank', 'Fixed Assets', 'Inventory', 'Purchases Tax Claimed',
    'Equity', "Owner's Capital", "Owner's Drawings", 'Retained Earnings',
    'Expense', 'Cost of Goods Sold', 'Miscellaneous', 'Office', 'Rent', 'Utilities', 'Electricity', 'Gas', 'Internet', 'Telephone', 'Water', 'Wages', 'Write-offs',
    'Income', 'Other Income', 'Sales Discounts', 'Sales Revenue',
    'Liability', 'Accounts Payable', 'Loans Payable', 'Sales Tax Payable']);
  assert.equal((await call(token, 'getBusinessTypeAccounts', 'Hobby Farm')).body, 'error,"No business type ""Hobby Farm""."');
  // The words a business may call otherwise, each with the texts it is given.
  const words = async () => (await rows('getVocabularyWords')).map((r) => [r.word, r.language, r.text]);
  assert.deepEqual(await words(), [['Balance Sheet', '', ''], ['Customer', '', ''], ['Profit and Loss Statement', '', ''], ['Provider', '', ''], ['Trial Balance', '', '']]);
  await ok('setTranslationSimple', 'Customer', 'French', 'Client');
  assert.deepEqual((await words()).filter((w) => w[0] === 'Customer'), [['Customer', 'French', 'Client']]);
  assert.deepEqual((await rows('listContactPersonTypes')).map((r) => r.name), ['Credit Manager', 'Dispatch', 'Emergency Contact', 'Primary Contact', 'Sales Clerk', 'Store Man']);
  assert.deepEqual((await rows('listFbtPrototypes')).map((r) => r.name), ['Australia: FBT']);
});

test('a business\'s set-up reads: its ledgers and periods, users, tax codes, asset classes, benefit categories, address bindings, shapes, people, tills, hierarchies, items, contacts and banks', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const B = 'Setup AU';
  // Its financial year from 1 July, reported quarterly.
  assert.match(await ok('Create Business', B, '2026-27', 'sole trader', '', '', '2026-07-01', 'quarterly', 'AUD'), /^ok,Setup AU,Actual,Budget,Setup AU Admin,/);
  await ok('switchSession', B, 'Budget');
  assert.equal(await ok('getActiveLedger', B), 'ok,Budget');
  await ok('switchSession', B, 'Actual');
  assert.equal(await ok('getActiveLedger', B), 'ok,Actual');
  assert.deepEqual((await rows('getLedgers', B)).map((r) => r.name), ['Actual', 'Budget']);
  assert.deepEqual((await rows('getReportingPeriods', B, '2026-12-31')).map((r) => [r.label, r.startDate, r.endDate]), [['Q1 2026-27', '2026-07-01', '2026-09-30'], ['Q2 2026-27', '2026-10-01', '2026-12-31']]);
  assert.deepEqual((await rows('getReportingPeriods', B, '2026-08-15')).map((r) => r.label), ['Q1 2026-27']);
  // Its users and their roles: the user who made it and its own administrator,
  // made with it, each its Administrator and nothing more.
  const matrix = splitCsvLine((await ok('getUserRoleMatrix', B)).slice(3));
  assert.deepEqual(splitCsvLine(matrix[0]), ['admin', 'Setup AU Admin']);
  assert.deepEqual(splitCsvLine(matrix[1]), ['Accountant', 'Administrator', 'Bookkeeper', 'Developer', 'Read-Only', 'Security Administrator']);
  assert.deepEqual(splitCsvLine(matrix[2]), ['admin,Administrator', 'Setup AU Admin,Administrator']);
  // Its tax codes, asset classes and benefit categories.
  assert.deepEqual(await rows('listTaxCodes', B), []);
  await ok('setTaxRate', B, 'GST', '1000', 'Australia');
  assert.deepEqual((await rows('listTaxCodes', B)).map((r) => [r.name, r.rate, r.jurisdiction]), [['GST', '1000', 'Australia']]);
  await ok('setAssetClass', B, 'Tools', 'Straight line', '3', '', '', 'Table', '', '', '100', '', '', '');
  assert.deepEqual((await rows('listAssetClasses', B)).map((r) => [r.name, r.method, r.life, r.account]), [['Tools', 'Straight line', '3', 'Tools']]);
  assert.deepEqual(await rows('listBenefitCategories', B), []);
  assert.equal(await ok('applyFbtPrototype', B, 'Australia: FBT'), 'ok,10');
  const categories = await rows('listBenefitCategories', B);
  assert.equal(categories.length, 10);
  assert.deepEqual(categories.find((c) => c.name === 'Car (statutory formula)'), { name: 'Car (statutory formula)', method: 'Statutory', grossUpType: '1', reportable: 'yes' });
  assert.deepEqual(categories.find((c) => c.name === "Child care on the business's premises"), { name: "Child care on the business's premises", method: 'Exempt', grossUpType: '', reportable: 'no' });
  // Its locations grouped by a hierarchy of its own; an address line bound to it; a product shape of it.
  for (const l of ['Store', 'Shop']) await ok('createAndConfigureLocation', '', l);
  await ok('createHierarchySimple', B, 'Division', 'Locations');
  await ok('createHierarchyValueSimple', B, 'Division', 'Setup North');
  await ok('setHierarchyParentSimple', B, 'Store', 'Division', 'Setup North');
  assert.deepEqual((await rows('getHierarchy', B)).map((r) => [r.hierarchy, r.of, r.value]), [['Division', 'Locations', 'Setup North']]);
  assert.deepEqual((await rows('getHierarchyAssignments', 'Division')).map((r) => [r.entityName, r.parentName]), [['Store', 'Setup North']]);
  assert.equal(await ok('getHierarchyTag', 'Store', 'Division'), 'ok,Setup North');
  assert.equal(await ok('getHierarchyTag', 'Shop', 'Division'), 'ok,');
  const north = (await rows('getEntityTree')).find((e) => e.name === 'Setup North')!.id;
  assert.deepEqual((await rows('getHierarchyLinksPointingAt', north)), [{ entityName: 'Store', hierarchyName: 'Division' }]);
  assert.deepEqual(await rows('listAddressBindings', B), []);
  await ok('bindAddressLine', B, 'city', 'Division');
  assert.deepEqual((await rows('listAddressBindings', B)).map((r) => [r.line, r.hierarchy]), [['city', 'Division']]);
  assert.deepEqual(await rows('getProductShapes', B), []);
  await ok('defineProductShape', B, 'Division,Division');
  // A shape is listed by its dimensions, each with the hierarchy it is of.
  assert.deepEqual((await rows('getProductShapes', B)).map((r) => r.shape), ['Division,Division']);
  // Its people: the organization chart by that hierarchy, and an employee's hours.
  await ok('createEmployeeAt', B, 'Kim', 'Store');
  assert.deepEqual((await rows('getOrganizationChart', B)).map((r) => [r.section, r.group, r.location, r.employee]), [['group', 'Setup North', 'Store', 'Kim'], ['group', 'Shop', 'Shop', '']]);
  assert.deepEqual(await rows('getEmployeeSchedule', 'Kim'), []);
  const schedule = await callCore([['setEmployeeSchedule', 'Kim', 'Store'], ['Monday', '09:00', '17:00'], ['Tuesday', '09:00', '13:00']].map((l) => l.map(csvField).join(',')).join('\n'), token);
  assert.equal(schedule.status, 200, schedule.body);
  assert.deepEqual((await rows('getEmployeeSchedule', 'Kim')).map((r) => [r.location, r.day, r.starts_at, r.ends_at]), [['Store', 'Monday', '09:00', '17:00'], ['Store', 'Tuesday', '09:00', '13:00']]);
  // Its tills: one with a drawer for each of two currencies, one with a single drawer.
  await ok('createPosTerminal', 'Shop', 'Setup Till 1', 'AUD USD', B);
  await ok('createPosTerminal', 'Shop', 'Setup Till 2', '', B);
  assert.deepEqual((await rows('getPosTerminals', 'Shop')).map((r) => [r.name, r.drawers]), [['Setup Till 1', 'AUD USD'], ['Setup Till 2', '']]);
  assert.deepEqual((await rows('getTerminalDrawers', 'Setup Till 1')).map((r) => r.currency), ['AUD', 'USD']);
  assert.deepEqual(await rows('getTerminalDrawers', 'Setup Till 2'), []);
  // Its items, one found by its barcode.
  await ok('createUncategorizedItem', '', 'Milk');
  await ok('saveCatalogItemSimple', B, '', 'Setup Cola', 'goods', '', 'each', '9300000000017', '250');
  assert.deepEqual((await rows('listItems', B, '', '')).map((r) => [r.name, r.unit_of_measure, r.upc, r.retail_price_minor, r.totalCount]), [['Milk', '', '', '', '2'], ['Setup Cola', 'each', '9300000000017', '250', '2']]);
  assert.deepEqual((await rows('listItems', B, '1', '1')).map((r) => [r.name, r.totalCount]), [['Setup Cola', '2']]);
  assert.match(await ok('lookupByUpc', '9300000000017'), /^ok,Setup Cola,,each,9300000000017,250,/);
  assert.equal((await call(token, 'lookupByUpc', '9300000000099')).body, 'error,No item with barcode 9300000000099.');
  // A contact's details as kept.
  await ok('createCustomerSimple', B, 'Pat Setup', '');
  assert.equal(await ok('getContact', 'Pat Setup'), 'ok,1,,,,,,,,,,,,,,0,');
  await ok('setContact', 'Pat Setup', 'Setup Pty', '07 3000 0000', 'pat@example.com', '1 Main St', 'Level 2', 'Brisbane', 'QLD', '4000', 'Australia', '30', '500000', '', '', 'French');
  assert.equal(await ok('getContact', 'Pat Setup'), 'ok,1,Setup Pty,07 3000 0000,pat@example.com,1 Main St,Level 2,Brisbane,QLD,4000,Australia,30,500000,,,0,French');
  assert.equal(await ok('getContact', 'Nobody Setup'), 'ok,0');
  // Its bank accounts: one registered, with its balance.
  assert.deepEqual(await rows('getBankAccounts', B, 'Actual'), []);
  await ok('registerBankAccount', 'Cash and Bank', B, B, '100000');
  assert.deepEqual((await rows('getBankAccounts', B, 'Actual')).map((r) => [r.name, r.balance_minor, r.currency, r.overdraft_limit_minor, r.scope]), [['Cash and Bank', '0', 'AUD', '100000', B]]);
});

test('a business\'s trading reads: what is owed and its history, an allocation, an invoice, the sales and stock movement reports, stock below reorder, bills of materials, a job\'s cards, dispatches, staged payments, a reconciliation and a journal entry', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const field = async (...args: string[]) => splitCsvLine((await ok(...args)).slice(3));
  const records = (f: string) => (f === '' ? [] : splitCsvLine(f).map((r) => splitCsvLine(r)));
  const B = 'Trade AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Store', 'Shop']) await ok('createAndConfigureLocation', '', l);
  for (const it of ['Milk', 'Cheese']) await ok('createUncategorizedItem', '', it);
  await ok('setBomComponent', 'Cheese', B, 'Milk', '2', 'each');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('createCustomerSimple', B, 'Mrs Smith', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '10', '150');
  // The day the server dated the purchase: the day it dates all made now, read back
  // rather than reckoned here, which near midnight UTC could be another day.
  const today = (await rows('listJournalEntries', B, 'Actual', '', ''))[0].occurrence_date;
  await ok('createSalesInvoiceSimple', B, 'Mrs Smith', 'INV-1', '20000', '');
  await ok('postSalesInvoiceSimple', B, 'INV-1');
  // What Mrs Smith owes, and its history.
  assert.deepEqual((await rows('getAgedSummary', B, 'Actual', 'AR', today)).map((r) => [r.counterparty, r.outstanding_minor, r.oldest_days_overdue]), [['Mrs Smith', '20000', '0']]);
  assert.deepEqual((await rows('getAgedSummary', B, 'Actual', 'AP', today)).map((r) => [r.counterparty, r.outstanding_minor]), [['Dairy Co', '1500']]);
  const later = new Date(Date.parse(today) + 60 * 86400000).toISOString().slice(0, 10);
  // Sixty days on, with the usual thirty days' terms: thirty days overdue.
  assert.deepEqual((await rows('getAgedSummary', B, 'Actual', 'AR', later)).map((r) => r.oldest_days_overdue), ['30']);
  assert.deepEqual((await rows('getCounterpartyHistory', B, 'Actual', 'Mrs Smith')).map((r) => Object.values(r)), [['INV-1', today, 'invoice', 'INV-1', '', '', '20000']]);
  // A payment from her allocated to what she owes: no more than that.
  const invoiceId = (await rows('proposeAllocation', B, 'Actual', 'AR', 'Mrs Smith', '15000'))[0].invoice_id;
  assert.deepEqual((await rows('proposeAllocation', B, 'Actual', 'AR', 'Mrs Smith', '15000')).map((r) => [r.reference, r.invoice_date, r.outstanding_minor, r.credit_minor, r.allocate_minor]), [['INV-1', today, '20000', '0', '15000']]);
  assert.deepEqual((await rows('proposeAllocation', B, 'Actual', 'AR', 'Mrs Smith', '25000')).map((r) => r.allocate_minor), ['20000']);
  const invoice = await field('getInvoiceById', invoiceId);
  assert.equal(invoice[0], '1');
  const header = splitCsvLine(invoice[1]);
  assert.deepEqual(header.slice(0, 12), [invoiceId, 'AR', 'invoice', '', B, 'Actual', 'INV-1', 'Mrs Smith', today, '', '', 'posted']);
  // Its one line, of $200.00 and no tax, and its totals.
  assert.deepEqual(records(header[header.length - 4]).map((l) => l.slice(1, 6)), [['INV-1', '', '', '20000', '0']]);
  assert.deepEqual(header.slice(-3, -1), ['20000', '0']);
  // The sales report: the invoice's line, and the totals; none after today.
  const sales = await field('getSalesReport', B, 'Actual', '', '', '');
  assert.deepEqual(records(sales[0]), [[today, 'INV-1', '', 'INV-1', '', '', '20000']]);
  assert.deepEqual(sales.slice(2, 4), ['0', '20000']);
  assert.deepEqual((await field('getSalesReport', B, 'Actual', '2099-01-01', '', '')).slice(2, 4), ['0', '0']);
  // Stock: two milks moved to the shop, one sold there, one used on a job.
  await ok('transferItemsSimple', B, 'Milk', 'Store', 'Shop', '2', 'T-1', 'Actual');
  await ok('cashSaleSimple', '', 'Shop', 'Milk', '1', '300', '');
  await ok('openJobSimple', B, 'Refit', 'Mrs Smith');
  await ok('issueToJobSimple', B, 'Refit', 'SC-1', 'Milk', 'Store', '1');
  const moves = await field('getStockMovementReport', B, 'Actual', '', '');
  assert.deepEqual(records(moves[0]), [['Milk', '', '10', today, 'Store', 'Dairy Co']]);
  assert.deepEqual(records(moves[1]), [['Milk', '', '2', today, 'Store', 'Shop']]);
  assert.deepEqual(records(moves[2]), [['Milk', '', '1', today, 'Shop', '', '300']]);
  // Below its reorder level at the store: seven left of fifteen.
  await ok('setItemLocationLevels', 'Milk', 'Store', '20', '50', '15', B, 'Actual');
  assert.deepEqual((await rows('getBelowReorderStock')).map((r) => Object.values(r)), [['Milk', 'Store', '7', '15', '20', '50']]);
  // Above it, nothing: with the level at five, seven is enough.
  await ok('setItemLocationLevels', 'Milk', 'Store', '2', '50', '5', B, 'Actual');
  assert.deepEqual(await rows('getBelowReorderStock'), []);
  // The bill of materials, and the items that have one.
  assert.deepEqual((await rows('getBomComponents', 'Cheese')).map((r) => Object.values(r)), [['Milk', '2', 'each']]);
  assert.deepEqual((await rows('listAssemblyItems')).map((r) => r.item), ['Cheese']);
  // The job's cards: the milk it used, at cost.
  assert.deepEqual((await rows('getJobCards', B, 'Refit')).map((r) => Object.values(r)), [['stores', 'SC-1', today, 'Milk', '1', '150']]);
  // A dispatch not shipped, then shipped.
  await ok('dispatchSalesOrderSimple', B, 'Mrs Smith', 'SO-1', 'DISP-1', '4', '2500', '0');
  assert.deepEqual((await rows('listUnshippedDispatches', B, 'Actual')).map((r) => Object.values(r)), [['DISP-1', 'Mrs Smith', today]]);
  await ok('recordShipment', B, 'Actual', 'DISP-1', 'StarTrack', 'ST1', today, '1850');
  assert.deepEqual(await rows('listUnshippedDispatches', B, 'Actual'), []);
  // A payment staged to Dairy Co, balanced.
  await ok('stageAPPayment', 'PAY-1', B, 'Actual', 'Dairy Co', '1500', '2026-12-10', 'December');
  assert.deepEqual((await rows('listStagedPayments', B, 'Actual')).map((r) => Object.values(r)), [['PAY-1', '2026-12-10', 'December', '2', '1500', '1500', 'true']]);
  // A journal entry: the invoice, Mrs Smith debited and the sale credited.
  const entry = (await rows('listJournalEntries', B, 'Actual', '', '')).find((e) => e.description === 'INV-1')!;
  const detail = await field('getJournalEntry', B, 'Actual', entry.journal_id, entry.occurrence_date);
  // Its header: its number in the sales book as its reference, the invoice's own as its description.
  assert.deepEqual(detail.slice(0, 4), [entry.journal_id, today, 'SAL-000 000 001', 'INV-1']);
  assert.deepEqual(records(detail[detail.length - 1]).map((l) => [l[0], l[2]]), [['Mrs Smith', '20000'], ['Miscellaneous', '-20000']]);
  // The bank reconciled to a statement: what the ledger has that the statement has not yet.
  // Nothing yet on a statement: the freight paid is unpresented, the sale's takings uncredited.
  const recon = await field('previewReconciliation', B, 'Actual', 'Cash and Bank', today, '300');
  assert.deepEqual(recon.slice(0, 2), ['', ''], 'no statement lines, nothing matched');
  assert.deepEqual(records(recon[2]).map((l) => [l[1].replace(/-\d+$/, ''), l[3]]), [['SHIP-DISP', '-1850']]);
  assert.deepEqual(records(recon[3]).map((l) => [l[1].replace(/-\d+-\d+$/, ''), l[3]]), [['SALE', '300']]);
  // Matched, the ledger's balance, the statement's, and the difference: a statement of $3.00 is $3.00 out; one of nothing agrees.
  assert.deepEqual(recon.slice(4), ['0', '-1550', '300', '300']);
  assert.deepEqual((await field('previewReconciliation', B, 'Actual', 'Cash and Bank', today, '0')).slice(4), ['0', '-1550', '0', '0']);
  // The sales report summed by a hierarchy of the items: milk tagged Fresh, the
  // rest untagged, summed together under a blank name.
  await ok('createHierarchySimple', B, 'Range', 'Items');
  await ok('createHierarchyValueSimple', B, 'Range', 'Fresh');
  await ok('setHierarchyParentSimple', B, 'Milk', 'Range', 'Fresh');
  const r = await callCore([['createInvoice', 'AR', B, 'Actual', 'INV-2', 'Mrs Smith', today, 'Order', ''], ['Milk', '2', '300', '600', '0', 'Milk', ''], ['Cheese', '1', '900', '900', '0', 'Cheese', '']].map((l) => l.map(csvField).join(',')).join('\n'), token);
  assert.equal(r.status, 200, r.body);
  await ok('postSalesInvoiceSimple', B, 'INV-2');
  const byRange = await field('getSalesReport', B, 'Actual', '', '', 'Range');
  assert.deepEqual(records(byRange[1]), [['', '1', '20900'], ['Fresh', '2', '600']]);
  assert.deepEqual(byRange.slice(2), ['3', '21500', 'Range']);
});

// Verifies: FR-20j.13, FR-20j.19, FR-20j.20
test('D-6: stock held at the quarantine location cannot be sold, moved, written off or used from there; only released, scrapped or returned', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const held = /held at the quarantine location/;
  const refusedWith = async (why: RegExp, ...args: string[]) => assert.match((await call(token, args[0], ...args.slice(1))).body, why, args[0]);
  const B = 'D-6 AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Store', 'Quarantine']) await ok('createAndConfigureLocation', '', l);
  await ok('setQuarantineLocation', B, 'Quarantine');
  await ok('saveCatalogItemSimple', B, '', 'Milk', 'goods', '', 'carton', '', '300');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '10', '150');
  await ok('holdStock', B, 'Actual', 'Milk', 'Store', '', '6', '2026-12-10', 'complaint');
  // From the quarantine location: no sale, no transfer, no write-off.
  await refusedWith(held, 'cashSaleSimple', '', 'Quarantine', 'Milk', '1', '300', '');
  await refusedWith(held, 'transferItemsSimple', B, 'Milk', 'Quarantine', 'Store', '1', 'T-1', 'Actual');
  await refusedWith(held, 'writeOffItems', B, 'Actual', 'W-1', 'Milk', '1', '150', '', '', 'spoilt', '2026-12-11', 'Quarantine');
  // A lot held there is not used either.
  await ok('createUncategorizedItem', '', 'Yoghurt');
  await ok('createHierarchy', B, 'Batch', 'Items');
  await ok('receiveLot', B, 'Actual', 'LOT-7', 'Yoghurt', 'Store', 'Batch', 'B-7', '2026-12-01', '2026-12-20', '5');
  await ok('holdStock', B, 'Actual', 'Yoghurt', 'Store', 'B-7', '5', '2026-12-10', 'recall');
  await refusedWith(held, 'consumeFromLots', B, 'Actual', 'U1', 'Yoghurt', 'Quarantine', '1', '');
  // Nor dispatched, issued to a job, or assembled into something else from there.
  await refusedWith(held, 'dispatchStockQuantitySimple', 'D-1', B, 'Actual', 'Milk', 'Quarantine', '1');
  await ok('createCustomerSimple', B, 'Mrs Smith', '');
  await ok('openJobSimple', B, 'Refit', 'Mrs Smith');
  await refusedWith(held, 'issueToJobSimple', B, 'Refit', 'SC-1', 'Milk', 'Quarantine', '1');
  await ok('createUncategorizedItem', '', 'Cheese');
  await ok('setBomComponent', 'Cheese', B, 'Milk', '2', 'each');
  await refusedWith(held, 'assembleFromBomSimple', B, 'Actual', 'Cheese', '1', 'Quarantine', 'Store', 'ASM-1');
  // Nor counted away by a stock take there (review 2, finding 2).
  const take = splitCsvLine(await ok('createStockTake', 'Quarantine', '2026-12-11', B))[1];
  await ok('recordStockTakeCount', take, 'Milk', '0');
  await refusedWith(held, 'completeStockTake', take, B, 'Actual', '', '', '');
  // Nor is a held lot used as a reagent in an inspection (finding 3).
  await ok('createChecklist', B, 'Milk check', 'in-process', 'Milk', '', '');
  await ok('addCheck', B, 'Milk check', 'Looks right', 'pass-fail', '', '', '');
  const inspection = (await ok('startInspection', B, 'Actual', 'Milk check', 'Milk', 'Store', '', '1', '2026-12-11', 'Ann')).slice(3);
  await refusedWith(held, 'useInInspection', B, inspection, 'reagent', 'Yoghurt', 'B-7', 'Quarantine');
  // Stock reaches the quarantine location only by being held: not moved, bought or received into it (finding 5).
  const intoQuarantine = /goes to the quarantine location only when held/;
  await refusedWith(intoQuarantine, 'transferItemsSimple', B, 'Milk', 'Store', 'Quarantine', '1', 'T-2', 'Actual');
  await refusedWith(intoQuarantine, 'purchaseGoodsOnAccountSimple', B, 'Actual', 'B-2', 'Dairy Co', '', 'Quarantine', 'Milk', '3', '150');
  await refusedWith(intoQuarantine, 'receiveLot', B, 'Actual', 'LOT-9', 'Yoghurt', 'Quarantine', 'Batch', 'B-9', '2026-12-01', '2026-12-20', '5');
  await refusedWith(intoQuarantine, 'assembleFromBomSimple', B, 'Actual', 'Cheese', '1', 'Store', 'Quarantine', 'ASM-2');
  // And the quarantine location is not changed while stock is held there (finding 1).
  await ok('createAndConfigureLocation', '', 'Cool Room');
  await refusedWith(/held under NCR-1, NCR-2/, 'setQuarantineLocation', B, 'Cool Room');
  // What a report decides still moves it: released back, scrapped, returned.
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'release', '2', '2026-12-12', '', ''), 'ok,4');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'scrap', '2', '2026-12-12', '', ''), 'ok,2');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'return', '', '2026-12-12', 'Dairy Co', ''), 'ok,0');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-2', 'release', '', '2026-12-12', '', ''), 'ok,0');
  // Stock at an ordinary location is sold as before.
  assert.match(await ok('cashSaleSimple', '', 'Store', 'Milk', '1', '300', ''), /^ok/);
  // Nothing held: another quarantine location can be named.
  assert.equal(await ok('setQuarantineLocation', B, 'Cool Room'), 'ok');
});

test('D-2: a currency held as cash bought is stated in the home currency when translated, its cost not put into the reserve', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'D-2 AU';
  await ok('createBusiness', B, '2026-27', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('addBusinessCurrency', B, 'USD');
  await ok('setCurrencyExchangeRate', B, 'USD', 'AUD', '15000', '15500');
  // US$100 bought for A$150: at the A$1.55 sell rate it is A$155, so A$5 goes to the reserve, not A$150.
  await ok('buyCurrency', B, 'Actual', 'USD', '10000', '15000', '2026-11-15');
  const preview = await ok('previewTranslation', B, 'Actual', '2026-11-30');
  assert.match(preview, /Foreign Net Assets \(USD\),15500/);
  assert.match(preview, /Foreign Currency Translation Reserve,-500/);
});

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

test('each mandatory header is a total account over Miscellaneous and the Cartesian products, virtual until the first posting to each', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'createBusiness', 'Snow', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'switchSession', 'Snow', 'Actual')).body, 'ok');
  const headers = ['Sales Revenue', 'Cost of Goods Sold', 'Inventory', 'Write-offs'];
  /** Under each mandatory header, its products: name and whether virtual. */
  const products = async () => {
    const rows = readCsv((await call(token, 'getAccounts')).body.slice(3));
    return Object.fromEntries(headers.map((h) => [h, rows.filter((r) => r.parent === h).map((r) => `${r.name}${r.virtual === 'true' ? ' (virtual)' : ''}`)]));
  };
  // No item and no location: Miscellaneous alone, not opened yet.
  assert.deepEqual(await products(), Object.fromEntries(headers.map((h) => [h, ['Miscellaneous (virtual)']])));
  // An item: its products after Miscellaneous; a posting opens the ones it needs.
  assert.equal((await call(token, 'createUncategorizedItem', '', 'Snow')).body, 'ok');
  assert.deepEqual(await products(), Object.fromEntries(headers.map((h) => [h, ['Miscellaneous (virtual)', 'Snow (virtual)']])));
  assert.equal((await call(token, 'cashPurchaseSimple', '', '', 'Snow', '5', '100', '')).body, 'ok');
  assert.equal((await call(token, 'cashSaleSimple', '', '', 'Snow', '2', '200', '')).body, 'ok');
  assert.deepEqual(await products(), {
    'Sales Revenue': ['Miscellaneous (virtual)', 'Snow'], 'Cost of Goods Sold': ['Miscellaneous (virtual)', 'Snow'],
    Inventory: ['Miscellaneous (virtual)', 'Snow'], 'Write-offs': ['Miscellaneous (virtual)', 'Snow (virtual)'],
  });
  // A header is a total, never posted to; its Miscellaneous is posted to by
  // hand by the header's name, a product by its path from the header.
  const rows = readCsv((await call(token, 'getAccounts')).body.slice(3));
  assert.deepEqual(rows.filter((r) => headers.includes(r.name)).map((r) => [r.header, r.postable]), headers.map(() => ['true', 'false']));
  assert.deepEqual(rows.filter((r) => headers.includes(r.parent) && r.name === 'Miscellaneous').map((r) => [r.postable, r.post_as === r.parent]), headers.map(() => ['true', true]));
  assert.deepEqual(rows.filter((r) => headers.includes(r.parent) && r.name !== 'Miscellaneous' && r.virtual === 'true').map((r) => [r.postable, r.post_as]), [['true', 'Write-offs › Snow']]);
  // Posting by hand to a header opens its Miscellaneous, to a virtual
  // product's path opens its account; the Expense account called
  // Miscellaneous is still reached by its own name.
  const entry = await callCore(['createRecurringJournal,,,ADJ-1,2026-07-01,monthly,Adjust,1', 'Write-offs,700,Adjust,', 'Miscellaneous,300,Adjust,', 'Write-offs › Snow,50,Adjust,', 'Cash and Bank,-1050,Adjust,'].map(csvEscapeLine).join('\n'), token);
  assert.equal(entry.status, 200, entry.body);
  assert.equal((await call(token, 'listRecurringJournals')).status, 200);
  const after = readCsv((await call(token, 'getAccounts')).body.slice(3));
  const balance = (parent: string, name: string) => after.find((r) => r.parent === parent && r.name === name)?.balance_minor;
  assert.deepEqual([balance('Write-offs', 'Miscellaneous'), balance('Expense', 'Miscellaneous'), balance('Write-offs', 'Snow')], ['700', '300', '50']);
});

test('the fundamental product account is a location and an item, then what tells items apart (a Cartesian product); divisions and categories are reported on top; any of them opens on its first posting, by hand or not', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); };
  await ok('createBusiness', 'Hail', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Hail', 'Actual');
  await ok('createHierarchy', '', 'Division', 'Locations');
  await ok('createHierarchyValue', '', 'Division', 'North', '');
  await ok('createHierarchy', '', 'Category', 'Items');
  await ok('createHierarchyValue', '', 'Category', 'Rainwear', '');
  await ok('createHierarchy', '', 'Size', 'Items');
  await ok('createHierarchyValue', '', 'Size', 'Small', '');
  await ok('createHierarchyValue', '', 'Size', 'Large', '');
  await ok('createUncategorizedItem', '', 'Umbrella');
  await ok('createUncategorizedItem', '', 'Boots');
  await ok('setHierarchyTag', 'Umbrella', 'Category', 'Rainwear');
  await ok('createAndConfigureLocation', '', 'Main Street');
  await ok('createAndConfigureLocation', '', 'Pier');
  await ok('setHierarchyTag', 'Main Street', 'Division', 'North');
  // Size tells one umbrella from another: a product shape names it.
  await ok('defineProductShape', '', 'Size,Size');
  const accounts = async () => readCsv((await call(token, 'getAccounts')).body.slice(3));
  const under = (rows: Record<string, string>[], path: string) =>
    rows.filter((r) => r.path.startsWith(`Income › Sales Revenue › ${path}`)).map((r) => `${r.path.slice('Income › Sales Revenue › '.length)}${r.header === 'true' ? ' (total)' : ''}${r.virtual === 'true' ? ' (virtual)' : ''}`);

  // Location, then Item, then Size: the Division (Main Street is North's)
  // and the Category (Umbrella is Rainwear) are not levels of the chart.
  let rows = await accounts();
  assert.deepEqual(under(rows, 'Main Street › '), [
    'Main Street › Umbrella (total) (virtual)', 'Main Street › Umbrella › Small (virtual)', 'Main Street › Umbrella › Large (virtual)',
    'Main Street › Boots (total) (virtual)', 'Main Street › Boots › Small (virtual)', 'Main Street › Boots › Large (virtual)',
  ]);
  assert.equal(rows.filter((r) => /North|Rainwear/.test(r.path)).length, 0);
  assert.ok(under(rows, 'Pier › Umbrella › Large').length === 1);
  const large = rows.find((r) => r.path === 'Income › Sales Revenue › Main Street › Umbrella › Large')!;
  assert.deepEqual([large.postable, large.post_as], ['true', 'Sales Revenue › Main Street › Umbrella › Large']);

  // By hand: a virtual account's path opens it and the totals above it; a
  // total is refused.
  const post = (lines: string[]) => callCore([`createRecurringJournal,,,J-${lines.length},2026-07-01,monthly,Adjust,1`, ...lines].map(csvEscapeLine).join('\n'), token);
  assert.equal((await post(['Write-offs › Main Street,5,Adjust,', 'Cash and Bank,-5,Adjust,'])).status, 400);
  const opened = await post(['Write-offs › Pier › Umbrella › Large,700,Adjust,', 'Cash and Bank,-700,Adjust,']);
  assert.equal(opened.status, 200, opened.body);
  await ok('listRecurringJournals');
  // Not by hand: a purchase gives no size, so Miscellaneous.
  await ok('cashPurchaseSimple', '', 'Main Street', 'Umbrella', '5', '100', '');
  rows = await accounts();
  const at = (path: string) => rows.find((r) => r.path === path);
  assert.deepEqual([at('Expense › Write-offs › Pier › Umbrella › Large')?.balance_minor, at('Expense › Write-offs › Pier')?.virtual], ['700', 'false']);
  assert.equal(at('Expense › Write-offs › Main Street')?.virtual, 'true');
  assert.equal(at('Asset › Inventory › Main Street › Umbrella › Miscellaneous')?.balance_minor, '500');
  // The Category is reported on top: the Profit and Loss by Category puts
  // Pier's umbrella write-off with Rainwear.
  assert.match((await call(token, 'getProfitAndLossByAxis', '', '', 'Category', 'Consolidated')).body, /Rainwear/);

  // A statement's lines name a product's account by its item and what
  // its shape tells apart (the size, here): its location and category are
  // the tree it is nested in.
  assert.match((await call(token, 'getTrialBalance')).body, /,Umbrella \\u\{2014\} Large,,700,0,/);
});

test('a location\'s storage is an account per space, any combination of hierarchies\' values, virtual until its capacity is set', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Frost', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Frost', 'Actual');
  await ok('createAndConfigureLocation', '', 'Cellar');
  const storage = async () => readCsv((await call(token, 'getAccounts')).body.slice(3)).filter((r) => r.type === 'Storage')
    .map((r) => `${r.path} ${r.balance_minor}${r.virtual === 'true' ? ' (virtual)' : ''}`);
  // No space defined: no storage.
  assert.deepEqual(await storage(), []);
  // Spaces are what the business defines: here Temperature × Container.
  await ok('createHierarchy', '', 'Temperature', 'Items');
  await ok('createHierarchyValue', '', 'Temperature', 'Cold', '');
  await ok('createHierarchyValue', '', 'Temperature', 'Ambient', '');
  await ok('createHierarchy', '', 'Container', 'Items');
  await ok('createHierarchyValue', '', 'Container', 'Keg', '');
  await ok('defineProductShape', '', 'Temperature,Temperature,Container,Container');
  assert.deepEqual(await storage(), ['Storage 0', 'Storage › Cellar 0 (virtual)',
    'Storage › Cellar › Keg 0 (virtual)', 'Storage › Cellar › Keg › Cold 0 (virtual)', 'Storage › Cellar › Keg › Ambient 0 (virtual)']);
  // Setting a capacity posts it (storage-definition); a change posts the difference.
  await ok('setStorageCapacity', '', 'Cellar', 'Temperature,Temperature,Container,Container', 'Cold,Keg', '40');
  await ok('setStorageCapacity', '', 'Cellar', 'Temperature,Temperature,Container,Container', 'Cold,Keg', '30');
  assert.deepEqual(await storage(), ['Storage 0', 'Storage › Cellar 0',
    'Storage › Cellar › Keg 0', 'Storage › Cellar › Keg › Cold 30', 'Storage › Cellar › Keg › Ambient 0 (virtual)']);
  // A product received with those values takes that space.
  await ok('createUncategorizedItem', '', 'Lager');
  await ok('receiveIntoStorageStock', 'Cellar', '', '', '', 'Lager', '4', '', 'Cold,Keg', 'Temperature,Temperature,Container,Container');
  assert.match(await ok('getStorageSpaceReport'), /Cellar,SPACE-KEG-COLD,30,4,26,true/);
  // Never posted to by hand.
  assert.equal(readCsv((await call(token, 'getAccounts')).body.slice(3)).filter((r) => r.type === 'Storage' && r.postable === 'true').length, 0);
});

test('a lot is a value of a hierarchy the business names, the expiring lots report finds it by its expiration date, and stock is used from the lot that expires first', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Thaw', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Thaw', 'Actual');
  await ok('createUncategorizedItem', '', 'Yoghurt');
  await ok('createAndConfigureLocation', '', 'Dairy');
  // No hierarchy is built in: the lot's must exist.
  assert.equal((await call(token, 'receiveLot', 'Thaw', 'Actual', '', 'Yoghurt', 'Dairy', 'Batch', 'B-7', '2026-12-01', '2026-12-20', '12')).status, 404);
  await ok('createHierarchy', '', 'Batch', 'Items');
  await ok('receiveLot', 'Thaw', 'Actual', '', 'Yoghurt', 'Dairy', 'Batch', 'B-7', '2026-12-01', '2026-12-20', '12');
  assert.match(await ok('getExpiringStock', '2026-12-15', '30'), /Yoghurt,B-7,2026-12-20,12,5/);
  // Stock used from its lots, the one that expires first first: 15 is the
  // 12 of B-7 and 3 of B-8; more than the lots hold is refused.
  await ok('receiveLot', 'Thaw', 'Actual', '', 'Yoghurt', 'Dairy', 'Batch', 'B-8', '2026-12-05', '2027-01-10', '10');
  assert.equal(await ok('consumeFromLots', 'Thaw', 'Actual', 'USE-1', 'Yoghurt', 'Dairy', '15', '2026-12-16'),
    'ok\nlot_number,consumed,expiration_date\nB-7,12,2026-12-20\nB-8,3,2027-01-10\n');
  assert.match(await ok('getExpiringStock', '2026-12-16', '60'), /Yoghurt,B-8,2027-01-10,7,25/);
  assert.doesNotMatch(await ok('getExpiringStock', '2026-12-16', '60'), /B-7/);
  assert.deepEqual(await call(token, 'consumeFromLots', 'Thaw', 'Actual', '', 'Yoghurt', 'Dairy', '8', ''), { status: 400, body: 'error,Only 7 of Yoghurt is held in lots at Dairy.' });
});

test('pay is the business\'s own pay items: withholdings and on-costs by rate or scale, each cost once, direct with the time booked to a job and the rest indirect', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Payroll Co', 'Actual', account, ''))[1]);
  await ok('createBusiness', 'Payroll Co', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Payroll Co', 'Actual');
  await ok('createAndConfigureLocation', '', 'Yard');
  await ok('createEmployeeAt', 'Payroll Co', 'Kim', 'Yard');
  await ok('setEmployeeWageSimple', 'Kim', '5000');
  await ok('createProviderSimple', 'Payroll Co', 'Tax Office', '');
  await ok('createProviderSimple', 'Payroll Co', 'Super Fund', '');
  await ok('createCustomerSimple', 'Payroll Co', 'Ann', '');
  // No department, no built-in levy or super: the business's own items.
  assert.equal((await call(token, 'listDepartments', 'Payroll Co')).status, 404);
  await ok('setPayPeriods', 'Payroll Co', '52');
  await ok('setPayItem', 'Payroll Co', 'Income tax', 'Withholding', '', '0:0,1820000:19,4500000:32.5', 'Pay', '', '', 'Tax Office', '', '');
  await ok('setPayItem', 'Payroll Co', 'Superannuation', 'On-cost', '12', '', '', 'Superannuation Expense', '', 'Super Fund', '', '');
  await ok('setPayItem', 'Payroll Co', 'Payroll tax', 'On-cost', '', '0:0,100000:5', 'Business year to date', 'Payroll Tax', 'Payroll Tax Payable', '', '', '');
  assert.equal(readCsv((await ok('listPayItems', 'Payroll Co')).slice(3)).length, 3);
  // Ten hours on a job: a direct cost of it, owed to Kim when booked.
  await ok('openJobSimple', 'Payroll Co', 'Fence', 'Ann');
  await ok('bookTimeToJobSimple', 'Payroll Co', 'Fence', 'TC-1', 'Kim', '10');
  // A week of 40 hours: $2,000 gross, $500 of it already the job's.
  // Income tax on $104,000 a year by the scale, over 52: $466.67. Super
  // 12%: $240, a quarter of it the job's. Payroll tax on the year to date
  // above $1,000: $50, a quarter the job's.
  assert.equal(await ok('payEmployeeWages', 'Payroll Co', 'Actual', 'Kim', '40', '', '', ''), 'ok,0,,200000,46667,29000,153333');
  assert.equal(await balance('Wages'), 150000);
  assert.equal(await balance('Work in Progress \u2014 Fence'), 50000 + 6000 + 1250);
  assert.equal(await balance('Superannuation Expense'), 18000);
  assert.equal(await balance('Payroll Tax'), 3750);
  // Another week, all indirect: payroll tax on the year to date, less what it came to.
  assert.equal(await ok('payEmployeeWages', 'Payroll Co', 'Actual', 'Kim', '40', '', '', ''), 'ok,0,,200000,46667,34000,153333');
  assert.equal(await balance('Wages'), 350000);
  assert.equal(await balance('Payroll Tax'), 13750);
  // More time booked than a pay comes to is refused.
  await ok('bookTimeToJobSimple', 'Payroll Co', 'Fence', 'TC-2', 'Kim', '50');
  assert.match((await call(token, 'payEmployeeWages', 'Payroll Co', 'Actual', 'Kim', '10', '', '', '')).body, /was booked to jobs/);
});

test('a classification is data: a hierarchy groups locations, contacts and addresses, and rules stated in hierarchies limit where locations sell, restock and transfer', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const refused = async (pattern: RegExp, ...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.ok(r.status >= 400, `${args[0]} was not refused`); assert.match(r.body, pattern); };
  const names = async (...args: string[]) => readCsv((await ok(...args)).slice(3)).map((r) => r.name);
  await ok('createBusiness', 'Sort', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Sort', 'Actual');
  // City groups anything; Location Type only locations.
  await ok('createHierarchy', '', 'City', 'Anything');
  await ok('createHierarchy', '', 'Location Type', 'Locations');
  for (const v of ['Adelaide', 'Mount Barker']) await ok('createHierarchyValueSimple', 'Sort', 'City', v);
  for (const v of ['Retail', 'Warehouse']) await ok('createHierarchyValueSimple', 'Sort', 'Location Type', v);
  const places: [string, string, string][] = [['Head Office', 'Adelaide', 'Warehouse'], ['Main Street Cellar', 'Adelaide', 'Retail'], ['Mount Barker Depot', 'Mount Barker', 'Warehouse'], ['Hills Cellar', 'Mount Barker', 'Retail']];
  for (const [l, city, type] of places) {
    await ok('createAndConfigureLocation', '', l);
    await ok('setLocationGroup', 'Sort', l, 'City', city);
    await ok('setLocationGroup', 'Sort', l, 'Location Type', type);
  }
  const listed = readCsv((await ok('listLocations', 'Sort')).slice(3));
  assert.equal(listed.find((r) => r.name === 'Main Street Cellar')?.classes, 'Adelaide, Retail');
  await ok('createCustomerSimple', 'Sort', 'Gamma', '');
  await refused(/hierarchy of locations/, 'setHierarchyTag', 'Gamma', 'Location Type', 'Retail');
  await ok('setHierarchyTag', 'Gamma', 'City', 'Adelaide');
  // An address's city line bound to City: a value of it, grouping the address.
  await ok('bindAddressLine', 'Sort', 'city', 'City');
  await refused(/not a value of City/, 'setTypedAddress', 'Gamma', 'Delivery', '', '1 Main St', '', 'Perth', '', '', '');
  await ok('setTypedAddress', 'Gamma', 'Delivery', '', '1 Main St', '', 'Adelaide', 'SA', '5000', '');
  await ok('setTypedAddress', 'Hills Cellar', 'Delivery', '', '9 Hill Rd', '', 'Mount Barker', '', '', '');
  await refused(/hierarchy of locations/, 'tagAddress', 'Gamma', 'Delivery', 'Location Type', 'Retail');
  await ok('tagAddress', 'Hills Cellar', 'Delivery', 'Location Type', 'Retail');
  const tree = readCsv((await ok('getHierarchyTree', 'Sort', 'City')).slice(3));
  assert.deepEqual(tree.filter((n) => n.parent === 'Adelaide').map((n) => `${n.kind}:${n.name}`).sort(),
    ['address:Gamma: Delivery', 'contact:Gamma', 'location:Head Office', 'location:Main Street Cellar']);
  assert.ok(tree.some((n) => n.kind === 'address' && n.name === 'Hills Cellar: Delivery' && n.parent === 'Mount Barker'));
  // No rules, no limit.
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Transfer', 'Head Office'), ['Main Street Cellar', 'Mount Barker Depot', 'Hills Cellar']);
  // The rules the application once had built in, stated in the business's own hierarchies.
  await ok('addLocationRule', 'Sort', 'Transfer', 'City', '', '', 'yes');
  await ok('addLocationRule', 'Sort', 'Restock', 'City', '', '', 'yes');
  await ok('addLocationRule', 'Sort', 'Restock', 'Location Type', 'Warehouse', 'Retail', '');
  await ok('addLocationRule', 'Sort', 'Point of Sale', 'Location Type', 'Retail', '', '');
  await refused(/only the value/, 'addLocationRule', 'Sort', 'Point of Sale', 'City', 'Adelaide', 'Adelaide', '');
  assert.equal(readCsv((await ok('listLocationRules', 'Sort')).slice(3)).length, 4);
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Transfer', 'Head Office'), ['Main Street Cellar']);
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Restock', 'Head Office'), ['Main Street Cellar']);
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Restock', 'Main Street Cellar'), []);
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Point of Sale', ''), ['Main Street Cellar', 'Hills Cellar']);
  await refused(/do not allow transfer from \W+Head Office\W+ to \W+Mount Barker Depot/, 'transferItemsSimple', 'Sort', 'Anything', 'Head Office', 'Mount Barker Depot', '1', '', '');
  const back = await callCore(['dispatchRestockRun,R-1,Sort,,Main Street Cellar,Head Office,', 'Anything,1'].join('\n'), token);
  assert.match(back.body, /do not allow restock from \W+Main Street Cellar\W+ to \W+Head Office/);
  // A return from a shop to its warehouse is one more rule.
  await ok('addLocationRule', 'Sort', 'Restock', 'Location Type', 'Retail', 'Warehouse', '');
  assert.deepEqual(await names('allowedLocations', 'Sort', 'Restock', 'Main Street Cellar'), ['Head Office']);
  await ok('removeLocationRule', 'Sort', 'Transfer: City: any to any (same)');
  assert.equal((await names('allowedLocations', 'Sort', 'Transfer', 'Head Office')).length, 3);
});

test('a payroll prototype makes a country\'s or a province\'s pay items, accounts and payees the business\'s own', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const protos = readCsv((await ok('listPayrollPrototypes')).slice(3));
  assert.equal(protos.length, 16);
  assert.ok(protos.some((p) => p.name === 'Canada: Ontario' && p.extends === 'Canada'));
  // Australia, New South Wales: a fortnightly salary of $91,000 a year.
  await ok('createBusiness', 'Proto AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Proto AU', 'Actual');
  assert.equal(await ok('applyPayrollPrototype', 'Proto AU', 'Australia: New South Wales'), 'ok,5');
  assert.equal(await ok('getPayPeriods', 'Proto AU'), 'ok,26');
  assert.ok((await ok('listContacts', 'Proto AU', 'Provider')).includes('Australian Taxation Office'));
  await ok('createAndConfigureLocation', '', 'Office');
  await ok('createEmployeeAt', 'Proto AU', 'Sam', 'Office');
  await ok('setEmployeeSalarySimple', 'Sam', '9100000');
  await ok('setHierarchyTag', 'Sam', 'Tax-Free Threshold', 'Claimed');
  // Tax $17,820 a year over 26: $685.38; Medicare 2%: $70; super 12%: $420;
  // payroll tax nothing below the $1.2m threshold.
  assert.equal(await ok('payEmployeeWages', 'Proto AU', 'Actual', 'Sam', '', '', '', ''), 'ok,0,,350000,75538,42000,274462');
  // United States, California: a single employee, 80 hours at $50 a fortnight.
  await ok('createBusiness', 'Proto US', '2026', 'sole trader', 'USD', '', '');
  await ok('switchSession', 'Proto US', 'Actual');
  assert.equal(await ok('applyPayrollPrototype', 'Proto US', 'United States: California'), 'ok,12');
  await ok('createAndConfigureLocation', '', 'Shop');
  await ok('createEmployeeAt', 'Proto US', 'Lee', 'Shop');
  await ok('setEmployeeWageSimple', 'Lee', '5000');
  await ok('setHierarchyTag', 'Lee', 'Filing Status', 'Single');
  // Withheld: federal $613.15, Social Security $248, Medicare $58,
  // California $229.60, SDI $52. On top: Social Security $248, Medicare
  // $58, FUTA $24, UI $136, ETT $4.
  assert.equal(await ok('payEmployeeWages', 'Proto US', 'Actual', 'Lee', '80', '', '', ''), 'ok,0,,400000,120075,47000,279925');
  // A business's own pay items saved as a prototype any business can apply.
  await ok('savePayrollPrototype', 'Proto US', 'Our California staff');
  assert.equal(readCsv((await ok('listPayrollPrototypes')).slice(3)).find((p) => p.name === 'Our California staff')?.items.split('; ').length, 12);
});

test('a tax prototype makes the codes, return boxes and authority; purchases claim their tax and the return settles it', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][]) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  assert.ok(readCsv((await ok('listTaxPrototypes')).slice(3)).some((p) => p.name === 'United Kingdom: VAT'));
  // Australia: $1,000 of stock bought with GST, four sold at $500 with GST,
  // and a $200 purchase whose GST cannot be claimed.
  await ok('createBusiness', 'Tax AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Tax AU', 'Actual');
  await ok('applyTaxPrototype', 'Tax AU', 'Australia: GST');
  assert.ok((await ok('listContacts', 'Tax AU', 'Provider')).includes('Australian Taxation Office'));
  await ok('createAndConfigureLocation', '', 'Shop');
  await ok('createUncategorizedItem', 'Tax AU', 'Widget');
  await ok('createUncategorizedItem', 'Tax AU', 'Lunch');
  await withLines(['completeCashPurchase', 'Tax AU', 'Actual', 'Shop', '', 'GST', '', '2026-08-01'], [['Widget', '10', '10000', '']]);
  await withLines(['completeCashPurchase', 'Tax AU', 'Actual', 'Shop', '', 'GST not claimable', '', '2026-08-02'], [['Lunch', '1', '20000', '']]);
  await withLines(['completePosSale', 'Tax AU', 'Actual', 'Shop', '', '', 'GST', '', '', '2026-08-03', '', ''], [['Widget', '4', '50000', '']]);
  const ret = readCsv((await ok('getTaxReturn', 'Tax AU', 'Actual', 'Australia', '2026-07-01', '2026-09-30')).slice(3));
  const box = (b: string) => ret.find((r) => r.box === b)?.amount;
  assert.equal(box('G1'), '220000');
  assert.equal(box('G11'), '132000');
  assert.equal(box('1A'), '20000');
  assert.equal(box('1B'), '10000');
  assert.equal(box('Net'), '10000');
  // The GST that cannot be claimed is part of the lunch's cost.
  assert.equal(await ok('settleTaxReturn', 'Tax AU', 'Actual', 'Australia', '2026-07-01', '2026-09-30').then((b) => b.split(',')[2]), '10000');
  assert.equal((await call(token, 'settleTaxReturn', 'Tax AU', 'Actual', 'Australia', '2026-07-01', '2026-09-30')).status, 400);
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Tax AU', 'Actual', account, ''))[1]);
  assert.equal(await balance('GST Payable'), 0);
  assert.equal(await balance('Australian Taxation Office'), -10000); // owed: a credit
  // Settled in the Actual ledger only: a Budget ledger has its own returns,
  // and its own register of fixed assets.
  await ok('createLedgerSimple', 'Tax AU', 'Budget');
  await ok('switchSession', 'Tax AU', 'Budget');
  assert.equal(readCsv((await ok('listTaxJurisdictions', 'Tax AU')).slice(3)).find((j) => j.name === 'Australia')?.settledThrough, '');
  await ok('switchSession', 'Tax AU', 'Actual');
  assert.equal(readCsv((await ok('listTaxJurisdictions', 'Tax AU')).slice(3)).find((j) => j.name === 'Australia')?.settledThrough, '2026-09-30');
  // United Kingdom: a reverse charge purchase is both output and input VAT.
  await ok('createBusiness', 'Tax UK', '2026-27', 'sole trader', 'GBP', '', '');
  await ok('switchSession', 'Tax UK', 'Actual');
  await ok('applyTaxPrototype', 'Tax UK', 'United Kingdom: VAT');
  await ok('createAndConfigureLocation', '', 'Unit');
  await ok('createUncategorizedItem', 'Tax UK', 'Service');
  await withLines(['completeCashPurchase', 'Tax UK', 'Actual', 'Unit', '', 'Reverse charge', '', '2026-08-01'], [['Service', '1', '100000', '']]);
  const uk = readCsv((await ok('getTaxReturn', 'Tax UK', 'Actual', 'United Kingdom', '2026-07-01', '2026-09-30')).slice(3));
  const ukBox = (b: string) => uk.find((r) => r.box === b)?.amount;
  assert.equal(ukBox('1'), '20000');
  assert.equal(ukBox('4'), '20000');
  assert.equal(ukBox('5'), '0');
});

test('a fixed asset is bought on a purchase invoice, depreciated by its recurring journal, scheduled for tax by its class, and sold on a sales invoice at a gain or a loss', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  assert.equal(readCsv((await ok('listDepreciationPrototypes')).slice(3)).length, 3);
  // Australia: a $40,000 van bought on 1 July 2024, GST claimed as a capital
  // purchase; straight line over 8 years, a charge each 30 June, posted by
  // its recurring journal as it falls due; diminishing value at 25% for tax.
  await ok('createBusiness', 'Assets AU', '2024-25', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Assets AU', 'Actual');
  await ok('applyTaxPrototype', 'Assets AU', 'Australia: GST');
  assert.equal(await ok('applyDepreciationPrototype', 'Assets AU', 'Australia: ATO effective lives'), 'ok,5');
  await ok('createProviderSimple', 'Assets AU', 'Van Dealer', '');
  await ok('createCustomerSimple', 'Assets AU', 'Car Buyer', '');
  assert.equal(await ok('acquireFixedAsset', 'Assets AU', 'Actual', 'Van', 'Motor vehicles (cars)', '4000000', '2024-07-01', '', 'GST on capital purchases', 'Van Dealer', 'VD-881'), 'ok,VD-881');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Assets AU', 'Actual', account, ''))[1]);
  assert.equal(await balance('Motor Vehicles'), 4000000);
  assert.equal(await balance('Van Dealer'), -4400000); // owed on the purchase invoice
  const bas = readCsv((await ok('getTaxReturn', 'Assets AU', 'Actual', 'Australia', '2024-07-01', '2024-09-30')).slice(3));
  assert.equal(bas.find((b) => b.box === 'G10')?.amount, '4400000');
  assert.equal(bas.find((b) => b.box === '1B')?.amount, '400000');
  const schedule = await table('getDepreciationSchedule', 'Assets AU', 'Actual', 'Van');
  assert.equal(schedule.length, 8);
  assert.deepEqual(schedule.slice(0, 3).map((y) => [y.yearEnd, y.depreciation, y.status]),
    [['2025-06-30', '500000', 'Posted'], ['2026-06-30', '500000', 'Posted'], ['2027-06-30', '500000', 'To come']]);
  assert.ok(readCsv((await ok('listRecurringJournals', 'Assets AU', 'Actual')).slice(3)).some((r) => r.reference === 'DEP-Van'));
  assert.equal(await balance('Depreciation'), 1000000);
  const tax = await table('getTaxDepreciation', 'Assets AU', 'Actual', 'Van', '');
  assert.deepEqual(tax.slice(0, 2).map((y) => [y.yearEnd, y.depreciation]), [['2025-06-30', '1000000'], ['2026-06-30', '750000']]);
  // Sold for $27,000 plus GST on 20 December 2026: 173 days of the year's
  // $5,000 charge, its recurring journal ended, a loss on its book value.
  assert.equal(await ok('disposeFixedAsset', 'Assets AU', 'Actual', 'Van', '2026-12-20', '2700000', 'Car Buyer', 'GST', '').then((b) => b.split(',')[2]), '-63014');
  assert.equal(await balance('Depreciation'), 1236986);
  assert.equal(await balance('Motor Vehicles'), 0);
  assert.equal(await balance('Accumulated Depreciation: Motor Vehicles'), 0);
  assert.equal(await balance('Loss on Disposal of Assets'), 63014);
  assert.equal(await balance('Car Buyer'), 2970000); // owes the sale and its GST
  assert.equal((await table('getDepreciationSchedule', 'Assets AU', 'Actual', 'Van'))[2].status, 'Ended');
  assert.equal((await table('listFixedAssets', 'Assets AU', 'Actual'))[0].status, 'Disposed');
  // A disposal dated before a charge already posted: nothing is removed;
  // the charge after the day is reversed, and the part year depreciated.
  await ok('acquireFixedAsset', 'Assets AU', 'Actual', 'Old van', 'Motor vehicles (cars)', '800000', '2023-07-01', '', '', 'Van Dealer', '');
  assert.equal(await balance('Depreciation'), 1236986 + 300000);
  assert.equal(await ok('disposeFixedAsset', 'Assets AU', 'Actual', 'Old van', '2025-12-31', '', '', '', '').then((b) => b.split(',')[2]), '-549589');
  assert.equal(await balance('Depreciation'), 1236986 + 250411);
  assert.equal(await balance('Accumulated Depreciation: Motor Vehicles'), 0);
  assert.deepEqual((await table('getDepreciationSchedule', 'Assets AU', 'Actual', 'Old van')).slice(0, 3).map((y) => y.status), ['Posted', 'Posted', 'Ended']);
  // United States: MACRS 5-year property, the half-year table year by year.
  await ok('createBusiness', 'Assets US', '2026', 'sole trader', 'USD', '', '');
  await ok('switchSession', 'Assets US', 'Actual');
  await ok('applyDepreciationPrototype', 'Assets US', 'United States: MACRS');
  await ok('createProviderSimple', 'Assets US', 'Shop', '');
  await ok('acquireFixedAsset', 'Assets US', 'Actual', 'Laptops', '5-year property (computers, cars, light trucks)', '1000000', '2026-03-01', '', '', 'Shop', '');
  assert.deepEqual((await table('getTaxDepreciation', 'Assets US', 'Actual', 'Laptops', '')).map((y) => y.depreciation), ['200000', '320000', '192000', '115200', '115200', '57600']);
  // Real property: straight line over 39 years from the middle of the
  // month it went into service, 9.5 months of 2026.
  await ok('acquireFixedAsset', 'Assets US', 'Actual', 'Office', 'Nonresidential real property (39-year)', '3900000', '2026-03-15', '', '', 'Shop', '');
  assert.deepEqual((await table('getTaxDepreciation', 'Assets US', 'Actual', 'Office', '')).slice(0, 2).map((y) => y.depreciation), ['79167', '100000']);
  // The United Kingdom: the main pool, written down together at 18% a
  // year; a lathe bought in 2024 and sold in 2026 for more than the pool
  // holds leaves a balancing charge.
  await ok('createBusiness', 'Assets UK', '2024-25', 'sole trader', 'GBP', '', '');
  await ok('switchSession', 'Assets UK', 'Actual');
  await ok('applyDepreciationPrototype', 'Assets UK', 'United Kingdom: capital allowances');
  await ok('createProviderSimple', 'Assets UK', 'Machine Co', '');
  await ok('createCustomerSimple', 'Assets UK', 'Machine Buyer', '');
  await ok('acquireFixedAsset', 'Assets UK', 'Actual', 'Lathe', 'Plant and machinery (main pool)', '1000000', '2024-04-06', '', '', 'Machine Co', '');
  assert.deepEqual(await table('getTaxDepreciation', 'Assets UK', 'Actual', 'Lathe', ''), []);
  assert.deepEqual((await table('getTaxPool', 'Assets UK', 'Actual', 'Main pool', '')).map((y) => [y.yearEnd, y.additions, y.allowance, y.closing]),
    [['2025-04-05', '1000000', '180000', '820000'], ['2026-04-05', '0', '147600', '672400'], ['2027-04-05', '0', '121032', '551368']]);
  await ok('disposeFixedAsset', 'Assets UK', 'Actual', 'Lathe', '2026-06-01', '900000', 'Machine Buyer', '', '');
  assert.deepEqual((await table('getTaxPool', 'Assets UK', 'Actual', 'Main pool', '')).slice(2).map((y) => [y.disposals, y.allowance, y.balancingCharge, y.closing]),
    [['900000', '0', '227600', '0']]);
  // A class of the business's own.
  assert.equal(await ok('setAssetClass', 'Assets UK', 'Tools', 'Straight line', '3', '', '', 'Table', '', '', '100', '', '', ''), 'ok,Tools');
  assert.equal((await call(token, 'setAssetClass', 'Assets UK', 'Bad', 'Sum of digits', '', '', '', '', '', '', '', '', '', '')).status, 400);
  assert.equal((await call(token, 'setAssetClass', 'Assets UK', 'Bad', 'Straight line', '3', '', '', 'Pool', '', '18', '', '', '', '')).status, 400); // a pool is named
});

test('a business adds its own contact, address and phone types and retires the application\'s, removing nothing', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const names = async (c: string) => readCsv((await ok(c)).slice(3)).map((r) => r.name);
  await ok('createBusiness', 'Types Co', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Types Co', 'Actual');
  assert.ok((await names('listAddressTypes')).includes('Shipping'));
  await ok('addContactDetailType', 'Types Co', 'Address Types', 'Warehouse Dock', '');
  await ok('addContactDetailType', 'Types Co', 'Phone Types', 'Satellite', '');
  await ok('addContactDetailType', 'Types Co', 'Contact Types', 'Agent', 'Accounts Receivable');
  assert.equal((await call(token, 'addContactDetailType', 'Types Co', 'Contact Types', 'Broker', '')).status, 400); // a contact type names its header account
  assert.equal((await call(token, 'addContactDetailType', 'Types Co', 'Colours', 'Red', '')).status, 400);
  assert.ok((await names('listAddressTypes')).includes('Warehouse Dock'));
  assert.ok((await names('listContactTypes')).includes('Agent'));
  // A contact of the business's own type, with an address and a phone of
  // its own types.
  await ok('createContact', 'Ace Agency', 'Agent');
  await ok('setTypedAddress', 'Ace Agency', 'Warehouse Dock', '', '1 Dock Rd', '', 'Brisbane', 'QLD', '4000', 'Australia');
  await ok('setTypedPhone', 'Ace Agency', 'Satellite', '+870 776 123', '');
  // Retired, a type is off the list, and what has it keeps it.
  await ok('retireContactDetailType', 'Types Co', 'Address Types', 'Warehouse Dock');
  await ok('retireContactDetailType', 'Types Co', 'Phone Types', 'Fax');
  assert.ok(!(await names('listAddressTypes')).includes('Warehouse Dock'));
  assert.ok(!(await names('listPhoneTypes')).includes('Fax'));
  assert.equal((await call(token, 'setTypedPhone', 'Ace Agency', 'Fax', '07 3000 0000', '')).status, 400);
  assert.ok((await ok('getTypedAddresses', 'Ace Agency')).includes('1 Dock Rd'));
  // Added again, it is back.
  await ok('addContactDetailType', 'Types Co', 'Phone Types', 'Fax', '');
  assert.ok((await names('listPhoneTypes')).includes('Fax'));
});

test('a loan is drawn, repaid by its recurring journal with interest on what is owed, repaid early, paid out, and its interest accrued at the year end', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  await ok('createBusiness', 'Loans AU', '2024-25', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Loans AU', 'Actual');
  await ok('createProviderSimple', 'Loans AU', 'Big Bank', '');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Loans AU', 'Actual', account, ''))[1]);
  // $12,000 over a year at 6%, monthly principal and interest of $1,032.80,
  // less a $120 fee spread over the twelve instalments: all of them due by
  // now, so the loan is repaid with $393.58 of interest.
  await ok('borrowLoan', 'Loans AU', 'Actual', 'Van loan', 'Big Bank', '1200000', '6', '2025-01-01', '12', 'monthly', 'Principal and interest', '12000', '', '');
  const vanSchedule = await table('getLoanSchedule', 'Loans AU', 'Actual', 'Van loan');
  assert.equal(vanSchedule.length, 12);
  assert.deepEqual([vanSchedule[0].date, vanSchedule[0].payment, vanSchedule[0].interest, vanSchedule[0].status], ['2025-02-01', '103280', '6000', 'Posted']);
  assert.equal(vanSchedule[11].payment, '103278');
  assert.equal(await balance('Loan: Van loan'), 0);
  assert.equal(await balance('Interest Expense'), 39358);
  assert.equal(await balance('Borrowing Costs'), 12000);
  assert.equal(await balance('Unamortised Borrowing Costs'), 0);
  assert.equal(await balance('Cash and Bank'), 1200000 - 12000 - 1239358);
  assert.ok(readCsv((await ok('listRecurringJournals', 'Loans AU', 'Actual')).slice(3)).some((r) => r.reference === 'LOAN-Van loan'));
  assert.equal((await table('listLoans', 'Loans AU', 'Actual'))[0].status, 'Repaid');
  // $100,000 over 20 years at 5%: $10,000 repaid early in June, and the
  // interest since the June instalment accrued at 30 June and reversed the
  // next day; paid out in November, the December instalment already posted
  // is reversed, and the rest of the fee charged.
  await ok('borrowLoan', 'Loans AU', 'Actual', 'Mortgage', 'Big Bank', '10000000', '5', '2026-01-01', '240', 'monthly', 'Principal and interest', '24000', '', 'Big Bank');
  await ok('repayLoan', 'Loans AU', 'Actual', 'Mortgage', '2026-06-15', '1000000', '');
  const owedJune = Number((await table('getLoanSchedule', 'Loans AU', 'Actual', 'Mortgage')).find((r) => r.date === '2026-06-01')!.owed) - 1000000;
  const accrued = await table('accrueLoanInterest', 'Loans AU', 'Actual', '2026-06-30');
  assert.deepEqual(accrued.map((a) => [a.loan, a.interest]), [['Mortgage', String(Math.floor(owedJune * 5 * 29 / 36500 + 0.5))]]);
  assert.equal(await balance('Accrued Interest'), 0); // reversed on 1 July
  const before = await table('getLoanSchedule', 'Loans AU', 'Actual', 'Mortgage');
  assert.equal(before.find((r) => r.date === '2026-12-01')?.status, 'Posted');
  const paid = await ok('repayLoan', 'Loans AU', 'Actual', 'Mortgage', '2026-11-15', '99999999', '');
  assert.equal(paid.split(',')[2], 'yes');
  assert.equal(await balance('Loan: Mortgage'), 0);
  assert.equal(await balance('Unamortised Borrowing Costs'), 0);
  assert.equal(await balance('Borrowing Costs'), 12000 + 24000);
  const after = await table('getLoanSchedule', 'Loans AU', 'Actual', 'Mortgage');
  assert.equal(after.find((r) => r.date === '2026-12-01'), undefined);
  assert.equal((await table('listLoans', 'Loans AU', 'Actual')).find((l) => l.name === 'Mortgage')?.status, 'Paid out');
  assert.equal((await call(token, 'repayLoan', 'Loans AU', 'Actual', 'Mortgage', '2026-12-01', '100', '')).status, 400);
  assert.equal((await call(token, 'borrowLoan', 'Loans AU', 'Actual', 'Bad', 'Big Bank', '100000', '5', '2026-01-01', '12', 'fortnightly', '', '', '', '')).status, 400);
});

test('doubtful debts are provided for by the business\'s own rules, written off with their GST claimed back, and recovered', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  await ok('createBusiness', 'Debts AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Debts AU', 'Actual');
  await ok('applyTaxPrototype', 'Debts AU', 'Australia: GST');
  await ok('createCustomerSimple', 'Debts AU', 'Slow Co', '');
  await ok('createCustomerSimple', 'Debts AU', 'Gone Co', '');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Debts AU', 'Actual', account, ''))[1]);
  // The business's own rules: a tenth of what is owed, net of GST, once 30
  // days overdue; half once 90.
  await ok('setDoubtfulDebtRule', 'Debts AU', '30', '10');
  await ok('setDoubtfulDebtRule', 'Debts AU', '90', '50');
  await ok('setDoubtfulDebtRule', 'Debts AU', '60', '20');
  await ok('setDoubtfulDebtRule', 'Debts AU', '60', ''); // retired
  assert.deepEqual(readCsv((await ok('listDoubtfulDebtRules', 'Debts AU')).slice(3)).map((r) => [r.days, r.percent]), [['30', '10'], ['90', '50']]);
  await ok('createTaxedSalesInvoiceSimple', 'Debts AU', 'Slow Co', 'INV-S1', '100000', 'GST');
  await ok('postSalesInvoiceSimple', 'Debts AU', 'INV-S1');
  await ok('createTaxedSalesInvoiceSimple', 'Debts AU', 'Gone Co', 'INV-G1', '200000', 'GST');
  await ok('postSalesInvoiceSimple', 'Debts AU', 'INV-G1');
  // 95 days overdue: half of each, and all of Gone Co's, its own share.
  const later = day(30 + 95);
  await ok('setDoubtfulPercent', 'Debts AU', 'Gone Co', '100');
  const doubtful = readCsv((await ok('getDoubtfulDebts', 'Debts AU', 'Actual', later)).slice(3));
  assert.deepEqual(doubtful.map((d) => [d.reference, d.percent, d.provision]).sort(), [['INV-G1', '100', '200000'], ['INV-S1', '50', '50000']]);
  assert.equal(await ok('provideDoubtfulDebts', 'Debts AU', 'Actual', later).then((b) => b.split(',').slice(1, 4).join(',')), '250000,0,250000');
  assert.equal(await balance('Provision for Doubtful Debts'), -250000);
  assert.equal(await balance('Doubtful Debts'), 250000);
  // Gone Co's debt written off: its $200 GST claimed back, the rest from the
  // provision.
  assert.equal(await ok('writeOffDebt', 'Debts AU', 'Actual', 'INV-G1', later).then((b) => b.split(',').slice(2).join(',')), '220000,20000');
  assert.equal(await balance('Gone Co'), 0);
  assert.equal(await balance('Provision for Doubtful Debts'), -50000);
  assert.equal(await balance('Bad Debts'), 0);
  const bas = readCsv((await ok('getTaxReturn', 'Debts AU', 'Actual', 'Australia', day(0), later)).slice(3));
  assert.equal(bas.find((b) => b.box === '1A')?.amount, '10000');
  assert.equal(readCsv((await ok('getAgedInvoices', 'Debts AU', 'Actual', 'AR', later)).slice(3)).some((r) => r.reference === 'INV-G1'), false);
  // Already provided for, providing again changes nothing.
  assert.equal(await ok('provideDoubtfulDebts', 'Debts AU', 'Actual', later).then((b) => b.split(',')[3]), '0');
  // $550 received later: $50 of it GST owed again, $500 recovered.
  await ok('recoverDebt', 'Debts AU', 'Actual', 'INV-G1', day(30 + 105), '55000', '');
  assert.equal(await balance('Bad Debts Recovered'), -50000);
  assert.equal(await balance('GST Payable'), -(10000 + 20000 - 20000 + 5000));
  assert.equal((await call(token, 'recoverDebt', 'Debts AU', 'Actual', 'INV-S1', later, '100', '')).status, 400);
  assert.equal((await call(token, 'writeOffDebt', 'Debts AU', 'Actual', 'INV-G1', later)).status, 400);
});

test('a cost paid ahead is charged a month at a time by its recurring journal, and a pre-tax deduction comes off before the withholdings', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  await ok('createBusiness', 'Prepaid AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Prepaid AU', 'Actual');
  await ok('applyTaxPrototype', 'Prepaid AU', 'Australia: GST');
  await ok('createProviderSimple', 'Prepaid AU', 'Insurer', '');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Prepaid AU', 'Actual', account, ''))[1]);
  // A year's business insurance bought in January 2025, its GST claimed:
  // all twelve months charged by now.
  assert.equal(await ok('prepayExpense', 'Prepaid AU', 'Actual', 'Public liability', 'Insurer', '120000', 'GST', '2025-01-01', '12', 'Insurance', 'POL-1'), 'ok,POL-1');
  assert.equal(await balance('Insurance'), 120000);
  assert.equal(await balance('Insurer'), -132000);
  // Key person insurance from 100 days ago: four months charged so far.
  await ok('prepayExpense', 'Prepaid AU', 'Actual', 'Key person cover', 'Insurer', '60000', '', day(-100), '12', 'Key Person Insurance', '');
  const key = readCsv((await ok('listPrepayments', 'Prepaid AU', 'Actual')).slice(3)).find((p) => p.name === 'Key person cover')!;
  assert.deepEqual([key.charged, key.remaining], ['20000', '40000']);
  assert.equal(await balance('Prepayments'), 40000);
  assert.ok(readCsv((await ok('listRecurringJournals', 'Prepaid AU', 'Actual')).slice(3)).some((r) => r.reference === 'PREPAID-Key person cover'));
  // Health insurance sacrificed from pay before tax: income tax on what is
  // left, super on the whole gross.
  await ok('createBusiness', 'Sacrifice Co', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Sacrifice Co', 'Actual');
  await ok('createAndConfigureLocation', '', 'Office');
  await ok('createEmployeeAt', 'Sacrifice Co', 'Lee', 'Office');
  await ok('setEmployeeWageSimple', 'Lee', '5000');
  for (const p of ['Health Fund', 'Tax Office', 'Super Fund']) await ok('createProviderSimple', 'Sacrifice Co', p, '');
  await ok('setPayPeriods', 'Sacrifice Co', '52');
  await ok('setPayItem', 'Sacrifice Co', 'Health insurance', 'Pre-tax', '5', '', '', '', '', 'Health Fund', '', '');
  await ok('setPayItem', 'Sacrifice Co', 'Income tax', 'Withholding', '20', '', '', '', '', 'Tax Office', '', '');
  await ok('setPayItem', 'Sacrifice Co', 'Superannuation', 'On-cost', '12', '', '', 'Superannuation Expense', '', 'Super Fund', '', '');
  assert.equal(await ok('payEmployeeWages', 'Sacrifice Co', 'Actual', 'Lee', '40', '', '', ''), 'ok,0,,200000,48000,24000,152000');
  const owed = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Sacrifice Co', 'Actual', account, ''))[1]);
  assert.equal(await owed('Health Fund'), -10000);
  assert.equal(await owed('Tax Office'), -38000);
  assert.equal(await owed('Super Fund'), -24000);
});

// Verifies: FR-20j.1, FR-20j.2, FR-20j.3, FR-20j.4, FR-20j.5, FR-20j.6, FR-20j.7, FR-20j.8, FR-20j.9, FR-20j.10, FR-20j.11, FR-20j.12, FR-20j.14, FR-20j.15, FR-20j.16, FR-20j.17, FR-20j.18
test('stock failing its checklist is held at the quarantine location under a nonconformance report, then released, reworked, scrapped or returned to its supplier, lots kept apart', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const refused = async (...args: string[]) => (await call(token, args[0], ...args.slice(1))).body;
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const B = 'QA AU';
  const onHand = async (item: string, at: string) => (await rows('getInventoryListing', B, 'Actual')).find((r) => r.item === item && r.location === at)?.quantity_on_hand ?? '0';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('applyTaxPrototype', B, 'Australia: GST');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createAndConfigureLocation', '', 'Quarantine');
  await ok('saveCatalogItemSimple', B, '', 'Milk', 'goods', '', 'carton', '', '300');
  await ok('setItemTaxCode', B, 'Milk', 'GST');
  await ok('createProviderSimple', B, 'Dairy Co', '');
  await ok('purchaseGoodsOnAccountSimple', B, 'Actual', 'B-1', 'Dairy Co', '', 'Store', 'Milk', '20', '150');
  // A checklist of the business's own: a measure within limits, a pass or fail, a note.
  assert.equal(await refused('createChecklist', B, 'Milk received', 'arrival', '', '', ''), 'error,"A checklist\'s stage is receiving, in-process, final or monitoring."');
  await ok('createChecklist', B, 'Milk received', 'receiving', 'Milk', 'Dairy Co', '');
  assert.equal(await refused('startInspection', B, 'Actual', 'Milk received', 'Milk', 'Store', '', '20', '2026-12-10', 'Ann'), 'error,"Checklist ""Milk received"" has no checks yet."');
  assert.equal(await refused('addCheck', B, 'Milk received', 'Temperature', 'measure', 'cold', '5', 'C'), 'error,A limit is a number.');
  assert.equal(await ok('addCheck', B, 'Milk received', 'Temperature on arrival', 'measure', '0', '5', 'C'), 'ok,1');
  assert.equal(await ok('addCheck', B, 'Milk received', 'Packaging intact', 'pass-fail', '', '', ''), 'ok,2');
  assert.equal(await ok('addCheck', B, 'Milk received', 'Driver', 'text', '', '', ''), 'ok,3');
  assert.deepEqual((await rows('listChecklists', B)).map((r) => [r.checklist, r.stage, r.item, r.supplier, r.checks]), [['Milk received', 'receiving', 'Milk', 'Dairy Co', '3']]);
  assert.deepEqual((await rows('getChecklist', B, 'Milk received')).map((r) => [r.check, r.kind, r.lower, r.upper]), [['1', 'measure', '0', '5'], ['2', 'pass-fail', '', ''], ['3', 'text', '', '']]);
  // An inspection: each check answered, then finished.
  assert.equal(await ok('startInspection', B, 'Actual', 'Milk received', 'Milk', 'Store', '', '20', '2026-12-10', 'Ann'), 'ok,INSP-1');
  assert.equal(await refused('recordInspectionResult', B, 'INSP-1', '1', 'warm'), 'error,"""warm"" is not a number: a measure is a number."');
  assert.equal(await refused('recordInspectionResult', B, 'INSP-1', '2', 'maybe'), 'error,Answer pass or fail.');
  assert.equal(await ok('recordInspectionResult', B, 'INSP-1', '1', '4'), 'ok,pass');
  assert.equal(await ok('recordInspectionResult', B, 'INSP-1', '1', '7.5'), 'ok,fail'); // answered again: replaced
  assert.equal(await refused('finishInspection', B, 'Actual', 'INSP-1'), 'error,"Answer every check first: 2, 3 not answered."');
  assert.equal(await ok('recordInspectionResult', B, 'INSP-1', '2', 'Pass'), 'ok,pass');
  assert.equal(await ok('recordInspectionResult', B, 'INSP-1', '3', 'Bob'), 'ok,pass');
  assert.equal(await refused('finishInspection', B, 'Actual', 'INSP-1'), 'error,Name the quarantine location first (Inspections).');
  await ok('setQuarantineLocation', B, 'Quarantine');
  // It failed: the 20 held under NCR-1, naming what failed.
  assert.equal(await ok('finishInspection', B, 'Actual', 'INSP-1'), 'ok,failed,NCR-1');
  assert.deepEqual([await onHand('Milk', 'Store'), await onHand('Milk', 'Quarantine')], ['0', '20']);
  assert.equal(await refused('recordInspectionResult', B, 'INSP-1', '1', '3'), 'error,INSP-1 is finished.');
  assert.deepEqual((await rows('getInspection', B, 'INSP-1')).map((r) => [r.check, r.answer, r.passed]), [['1', '7.5', 'no'], ['2', 'pass', 'yes'], ['3', 'Bob', 'yes']]);
  assert.deepEqual((await rows('listInspections', B)).map((r) => [r.inspection, r.status, r.nonconformance]), [['INSP-1', 'failed', 'NCR-1']]);
  assert.equal(await refused('cashSaleSimple', '', 'Store', 'Milk', '1', '300', ''), 'error,"Only 0 of ""Milk"" on hand at ""Store"": cannot sell 1."');
  // Two released, three scrapped ($4.50 written off), the 15 left returned: Dairy Co owes back $22.50 and the $2.25 of GST claimed.
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'release', '2', '2026-12-11', '', 'cooled in time'), 'ok,18');
  assert.equal(await refused('disposeNonconformance', B, 'Actual', 'NCR-1', 'scrap', '19', '', '', ''), 'error,Only 18 is held under NCR-1.');
  assert.equal(await refused('disposeNonconformance', B, 'Actual', 'NCR-1', 'keep', '1', '', '', ''), 'error,"Release, rework, scrap or return the stock."');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'scrap', '3', '2026-12-11', '', ''), 'ok,15');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-1', 'return', '', '2026-12-12', '', 'credit asked'), 'ok,0');
  assert.equal(await refused('disposeNonconformance', B, 'Actual', 'NCR-1', 'scrap', '1', '', '', ''), 'error,NCR-1 is closed.');
  assert.equal(await ok('getAccountBalance', B, 'Actual', 'Dairy Co', ''), 'ok,-825');
  assert.equal(await ok('getAccountBalance', B, 'Actual', 'GST Payable', ''), 'ok,75');
  // The three scrapped written off at their cost, $1.50 each; the two released back at the store.
  assert.equal((await rows('getAccounts')).find((r) => r.path === 'Expense › Write-offs › Quarantine › Milk')?.balance_minor, '450');
  assert.equal(await onHand('Milk', 'Store'), '2');
  // By hand, on a complaint: one of the two released held again.
  assert.equal(await refused('holdStock', B, 'Actual', 'Milk', 'Store', '', '1', '', ''), 'error,Say why the stock is held.');
  assert.equal(await ok('holdStock', B, 'Actual', 'Milk', 'Store', '', '1', '2026-12-13', 'complaint: sour'), 'ok,NCR-2');
  assert.deepEqual((await rows('listNonconformances', B)).map((r) => [r.nonconformance, r.quantity, r.held, r.status, r.dispositions]),
    [['NCR-2', '1', '1', 'open', ''], ['NCR-1', '20', '0', 'closed', 'release 2; scrap 3; return 15']]);
  assert.equal(await onHand('Milk', 'Store'), '1');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-2', 'rework', '', '2026-12-14', '', 'replaced'), 'ok,0');
  assert.equal(await onHand('Milk', 'Store'), '2');
  // Lots: a held lot cannot be used; released, it is used first again, as it expires first.
  await ok('createUncategorizedItem', '', 'Yoghurt');
  await ok('createHierarchy', B, 'Batch', 'Items');
  await ok('receiveLot', B, 'Actual', 'LOT-7', 'Yoghurt', 'Store', 'Batch', 'B-7', '2026-12-01', '2026-12-20', '12');
  await ok('receiveLot', B, 'Actual', 'LOT-8', 'Yoghurt', 'Store', 'Batch', 'B-8', '2026-12-05', '2027-01-10', '10');
  assert.equal(await refused('holdStock', B, 'Actual', 'Yoghurt', 'Store', 'B-9', '1', '', 'recall'), 'error,No lot B-9 of Yoghurt is held at Store.');
  assert.equal(await ok('holdStock', B, 'Actual', 'Yoghurt', 'Store', 'B-7', '12', '2026-12-06', 'recall from supplier'), 'ok,NCR-3');
  assert.equal(await refused('consumeFromLots', B, 'Actual', 'U1', 'Yoghurt', 'Store', '11', ''), 'error,Only 10 of Yoghurt is held in lots at Store.');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-3', 'release', '5', '', '', ''), 'ok,7');
  assert.equal(await ok('disposeNonconformance', B, 'Actual', 'NCR-3', 'scrap', '', '', '', ''), 'ok,0');
  assert.deepEqual((await rows('consumeFromLots', B, 'Actual', 'U2', 'Yoghurt', 'Store', '6', '')).map((r) => [r.lot_number, r.consumed]), [['B-7', '5'], ['B-8', '1']]);
  // A checklist for a location, whatever stock is there: a pass or fail answered fail fails, and holds what was inspected.
  await ok('createChecklist', B, 'Store shelves', 'monitoring', '', '', 'Store');
  await ok('addCheck', B, 'Store shelves', 'Shelves wiped', 'pass-fail', '', '', '');
  assert.deepEqual((await rows('listChecklists', B)).map((r) => [r.checklist, r.location]), [['Milk received', ''], ['Store shelves', 'Store']]);
  assert.equal(await ok('startInspection', B, 'Actual', 'Store shelves', 'Milk', 'Store', '', '2', '2026-12-15', 'Ann'), 'ok,INSP-2');
  assert.equal(await ok('recordInspectionResult', B, 'INSP-2', '1', 'fail'), 'ok,fail');
  assert.equal(await ok('finishInspection', B, 'Actual', 'INSP-2'), 'ok,failed,NCR-4');
});

// Verifies: FR-20k.1, FR-20k.2, FR-20k.3, FR-20k.4, FR-20k.6, FR-20k.7, FR-20k.8, FR-20k.10, FR-20k.12, FR-20k.13, FR-20k.14, FR-20k.16, FR-20k.19, FR-20k.20, FR-20k.21
test('inspections use instruments in calibration and unexpired reagents; control samples catch false results; the review flags failure rates far from the rest, answers changed to pass and readings bunched near limits', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const refused = async (...args: string[]) => (await call(token, args[0], ...args.slice(1))).body;
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const B = 'QA Review';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Kitchen', 'Lab', 'Quarantine']) await ok('createAndConfigureLocation', '', l);
  await ok('setQuarantineLocation', B, 'Quarantine');
  await ok('createUncategorizedItem', '', 'Stock Pot');
  await ok('createUncategorizedItem', '', 'Test Strips');
  await ok('createHierarchy', B, 'Batch', 'Items');
  await ok('receiveLot', B, 'Actual', 'R-1', 'Stock Pot', 'Kitchen', 'Batch', 'SP-1', '2026-12-01', '2026-12-30', '40');
  await ok('receiveLot', B, 'Actual', 'R-2', 'Test Strips', 'Lab', 'Batch', 'TS-1', '2026-11-01', '2026-12-05', '100');
  await ok('receiveLot', B, 'Actual', 'R-3', 'Test Strips', 'Lab', 'Batch', 'TS-2', '2026-11-20', '2027-06-30', '100');
  // An instrument, calibrated: a pass holds for its interval.
  assert.equal(await refused('addInstrument', B, 'Probe 2', '0'), 'error,A calibration holds for a number of days more than nothing.');
  await ok('addInstrument', B, 'Probe 2', '180');
  await ok('addInstrument', B, 'Scale 1', '365');
  assert.equal(await refused('calibrateInstrument', B, 'Probe 2', '2026-06-01', 'maybe', '', ''), 'error,A calibration passes or fails.');
  assert.equal(await ok('calibrateInstrument', B, 'Probe 2', '2026-06-01', 'pass', 'C-10', 'NATA lab'), 'ok,2026-11-28');
  await ok('createChecklist', B, 'Cook', 'in-process', 'Stock Pot', '', '');
  await ok('addCheck', B, 'Cook', 'Core temperature', 'measure', '75', '100', 'C');
  await ok('createChecklist', B, 'Cool', 'final', 'Stock Pot', '', '');
  await ok('addCheck', B, 'Cool', 'Core temperature', 'measure', '0', '5', 'C');
  const start = async (list: string, who: string, day: string) => (await ok('startInspection', B, 'Actual', list, 'Stock Pot', 'Kitchen', 'SP-1', '1', day, who)).slice(3);
  const first = await start('Cook', 'Ann', '2026-12-10');
  assert.equal(await refused('useInInspection', B, first, 'instrument', 'Scale 1', '', ''), 'error,Scale 1 has never been calibrated.');
  assert.equal(await refused('useInInspection', B, first, 'instrument', 'Probe 2', '', ''), 'error,Probe 2 was due for calibration on 2026-11-28: it cannot be used on 2026-12-10.');
  assert.equal(await refused('useInInspection', B, first, 'reagent', 'Test Strips', 'TS-1', 'Lab'), 'error,Test Strips lot TS-1 expired on 2026-12-05: it cannot be used on 2026-12-10.');
  assert.equal(await refused('useInInspection', B, first, 'reagent', 'Test Strips', 'TS-9', 'Lab'), 'error,No lot TS-9 of Test Strips is held at Lab.');
  // A lot is used from where it is said to be kept: TS-2 is kept in the lab, not the kitchen.
  assert.equal(await refused('useInInspection', B, first, 'reagent', 'Test Strips', 'TS-2', 'Kitchen'), 'error,No lot TS-2 of Test Strips is held at Kitchen.');
  await ok('useInInspection', B, first, 'reagent', 'Test Strips', 'TS-2', 'Lab');
  await ok('calibrateInstrument', B, 'Probe 2', '2026-09-01', 'pass', 'C-11', 'NATA lab');
  await ok('useInInspection', B, first, 'instrument', 'Probe 2', '', '');
  await ok('recordInspectionResult', B, first, '1', '80');
  await ok('finishInspection', B, 'Actual', first);
  assert.equal(await refused('useInInspection', B, first, 'instrument', 'Probe 2', '', ''), `error,${first} is finished.`);
  const inspect = async (list: string, who: string, temp: string, day: string, before?: string) => {
    const ref = await start(list, who, day);
    await ok('useInInspection', B, ref, 'instrument', 'Probe 2', '', '');
    if (before) await ok('recordInspectionResult', B, ref, '1', before);
    await ok('recordInspectionResult', B, ref, '1', temp);
    await ok('finishInspection', B, 'Actual', ref);
  };
  // Ann passes all hers; Bob fails four of six; Cat's five first fail, then become passes just inside the limits.
  for (const t of ['82', '79', '90', '76', '85', '78']) await inspect('Cook', 'Ann', t, '2026-12-11');
  for (const t of ['70', '72', '80', '71', '69', '81']) await inspect('Cook', 'Bob', t, '2026-12-11');
  for (const t of ['75.5', '99', '76', '99.5', '75.2']) await inspect('Cook', 'Cat', t, '2026-12-12', '60');
  await inspect('Cool', 'Ann', '4', '2026-12-13');
  // A control sample known to be undercooked, given to Cat as the same batch: she passes it, a false negative; nothing is held.
  assert.equal(await refused('startControlInspection', B, 'Actual', 'Cook', 'Stock Pot', 'Kitchen', 'SP-1', 'maybe', '', 'Cat'), 'error,A control sample is expected to pass or to fail.');
  const control = (await ok('startControlInspection', B, 'Actual', 'Cook', 'Stock Pot', 'Kitchen', 'SP-1', 'fail', '2026-12-12', 'Cat')).slice(3);
  assert.equal(control, 'INSP-20');
  await ok('recordInspectionResult', B, control, '1', '78');
  assert.equal(await ok('finishInspection', B, 'Actual', control), 'ok,passed,');
  assert.deepEqual((await rows('listInspections', B))[0], { inspection: 'INSP-20', date: '2026-12-12', checklist: 'Cook', item: 'Stock Pot', location: 'Kitchen', lot: 'SP-1', quantity: '1', inspector: 'Cat', status: 'passed', nonconformance: '' });
  // Each answer counts how often it was given, and keeps the first: Cat's first answers were 60.
  assert.deepEqual((await rows('getInspection', B, 'INSP-14')).map((r) => [r.answer, r.passed, r.times, r.first]), [['75.5', 'yes', '2', '60']]);
  assert.deepEqual((await rows('getInspection', B, 'INSP-2')).map((r) => [r.answer, r.times, r.first]), [['82', '1', '82']]);
  assert.deepEqual((await rows('qualityReview', B, '', '')).map((r) => [r.by, r.name, r.inspections, r.failed, r.rate, r.z, r.controls, r.falseNegatives, r.changedToPass, r.nearLimit, r.measures, r.flags]), [
    ['checklist', 'Cook', '18', '4', '2222', '12', '1', '1', '5', '6', '19', 'control sample missed; answers changed to pass'],
    ['checklist', 'Cool', '1', '0', '0', '-52', '0', '0', '0', '0', '1', ''],
    ['inspector', 'Ann', '8', '0', '0', '-146', '0', '0', '0', '1', '8', ''],
    ['inspector', 'Bob', '6', '4', '6667', '274', '0', '0', '0', '0', '6', 'failure rate high'],
    ['inspector', 'Cat', '5', '0', '0', '-115', '1', '1', '5', '5', '6', 'control sample missed; answers changed to pass; readings bunched near limits'],
    ['instrument', 'Probe 2', '19', '4', '2105', '0', '0', '0', '5', '6', '19', 'answers changed to pass']]);
  assert.equal((await rows('qualityReview', B, '2026-12-13', '')).length, 3);
  // The batch's record: its inspections in process, then final, the control left out.
  const batch = await rows('getBatchRecord', B, 'Stock Pot', 'SP-1');
  assert.equal(batch.length, 19);
  assert.deepEqual([batch[0].inspection, batch[0].used, batch[9].inspection, batch[18].stage, batch[18].inspection], ['INSP-1', 'Test Strips lot TS-2; Probe 2', 'INSP-10', 'final', 'INSP-19']);
  // The probe fails a calibration: what it tested since its last good one, 1 September, to then is in doubt; it can no longer be used.
  assert.equal(await ok('calibrateInstrument', B, 'Probe 2', '2026-12-12', 'fail', 'C-12', 'NATA lab'), 'ok,');
  const doubt = await rows('instrumentImpact', B, 'Probe 2');
  assert.deepEqual([doubt.length, doubt[0].inspection, doubt[17].inspection], [18, 'INSP-1', 'INSP-18']);
  assert.equal(await refused('useInInspection', B, await start('Cook', 'Ann', '2026-12-13'), 'instrument', 'Probe 2', '', ''), 'error,Probe 2 failed its calibration on 2026-12-12: it cannot be used.');
  assert.deepEqual((await rows('listInstruments', B, '2026-12-12')).map((r) => [r.instrument, r.due, r.status]), [['Probe 2', '', 'out-of-calibration'], ['Scale 1', '', 'never']]);
});

// Verifies: FR-20k.5, FR-20k.6, FR-20k.9, FR-20k.11, FR-20k.15, FR-20k.16, FR-20k.17, FR-20k.18, FR-20k.19
test('a failed calibration puts in doubt only what was tested since the last good one; a good control sample failed holds nothing; the review compares each supplier and flags a rate far below, but not under five inspections', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const rows = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const B = 'QA Fish';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  for (const l of ['Kitchen', 'Quarantine']) await ok('createAndConfigureLocation', '', l);
  await ok('setQuarantineLocation', B, 'Quarantine');
  await ok('createUncategorizedItem', '', 'Fish');
  await ok('createHierarchy', B, 'Batch', 'Items');
  await ok('createProviderSimple', B, 'Sea Co', '');
  await ok('receiveLot', B, 'Actual', 'R-1', 'Fish', 'Kitchen', 'Batch', 'F-1', '2026-07-30', '2027-06-30', '100');
  await ok('createChecklist', B, 'Fish received', 'receiving', 'Fish', 'Sea Co', '');
  await ok('addCheck', B, 'Fish received', 'Smells fresh', 'pass-fail', '', '', '');
  await ok('createChecklist', B, 'Fish cooked', 'in-process', 'Fish', '', '');
  await ok('addCheck', B, 'Fish cooked', 'Core temperature', 'measure', '63', '100', 'C');
  await ok('addInstrument', B, 'Probe 4', '180');
  await ok('calibrateInstrument', B, 'Probe 4', '2026-06-01', 'pass', 'C-1', 'NATA lab');
  const inspect = async (list: string, who: string, answer: string, day: string, probe = false) => {
    const ref = (await ok('startInspection', B, 'Actual', list, 'Fish', 'Kitchen', 'F-1', '1', day, who)).slice(3);
    if (probe) await ok('useInInspection', B, ref, 'instrument', 'Probe 4', '', '');
    await ok('recordInspectionResult', B, ref, '1', answer);
    return [ref, await ok('finishInspection', B, 'Actual', ref)];
  };
  // Dee and Eve fail six each; Fay passes six; Gus passes only four.
  for (const who of ['Dee', 'Eve']) for (let k = 0; k < 6; k++) await inspect('Fish received', who, 'fail', '2026-08-01');
  for (let k = 0; k < 6; k++) await inspect('Fish received', 'Fay', 'pass', '2026-08-01');
  for (let k = 0; k < 4; k++) await inspect('Fish received', 'Gus', 'pass', '2026-08-01');
  // The probe used before and after its second good calibration.
  const [before] = await inspect('Fish cooked', 'Dee', '70', '2026-08-15', true);
  await ok('calibrateInstrument', B, 'Probe 4', '2026-09-01', 'pass', 'C-2', 'NATA lab');
  const [after] = await inspect('Fish cooked', 'Hal', '70', '2026-10-01', true);
  // A control sample known to be good, failed by Fay: a false positive, and nothing held.
  const control = (await ok('startControlInspection', B, 'Actual', 'Fish received', 'Fish', 'Kitchen', 'F-1', 'pass', '2026-08-02', 'Fay')).slice(3);
  await ok('recordInspectionResult', B, control, '1', 'fail');
  assert.equal(await ok('finishInspection', B, 'Actual', control), 'ok,failed,');
  assert.equal((await rows('listNonconformances', B)).length, 12);
  // The probe fails: only what it tested since 1 September is in doubt.
  await ok('calibrateInstrument', B, 'Probe 4', '2026-12-01', 'fail', 'C-3', 'NATA lab');
  assert.notEqual(before, after);
  assert.deepEqual((await rows('instrumentImpact', B, 'Probe 4')).map((r) => r.inspection), [after]);
  assert.deepEqual((await rows('qualityReview', B, '', '')).map((r) => [r.by, r.name, r.inspections, r.failed, r.z, r.controls, r.falsePositives, r.flags]), [
    ['checklist', 'Fish cooked', '2', '0', '-141', '0', '0', ''],
    ['checklist', 'Fish received', '22', '12', '43', '1', '1', 'control sample missed'],
    ['inspector', 'Dee', '7', '6', '189', '0', '0', ''],
    ['inspector', 'Eve', '6', '6', '245', '0', '0', 'failure rate high'],
    ['inspector', 'Fay', '6', '0', '-245', '1', '1', 'failure rate low; control sample missed'],
    // Gus's z is -2, as far below as Fay's is flagged, but four inspections are too few to flag.
    ['inspector', 'Gus', '4', '0', '-200', '0', '0', ''],
    ['inspector', 'Hal', '1', '0', '-100', '0', '0', ''],
    ['instrument', 'Probe 4', '2', '0', '-141', '0', '0', ''],
    ['supplier', 'Sea Co', '22', '12', '43', '1', '1', 'control sample missed']]);
  // The batch's record: the receiving inspections before those in process, the control left out.
  assert.deepEqual([...new Set((await rows('getBatchRecord', B, 'Fish', 'F-1')).map((r) => r.stage))], ['receiving', 'in-process']);
  // At the edges: five inspections are enough to flag, and a z of exactly 2, either way, is flagged.
  for (const [name, ivy, jon, flag] of [['QA Edge High', 'fail', 'pass', 'failure rate high'], ['QA Edge Low', 'pass', 'fail', 'failure rate low']]) {
    await ok('createBusiness', name, '2026-27', 'sole trader', 'AUD', '', '');
    await ok('switchSession', name, 'Actual');
    await ok('createAndConfigureLocation', '', 'Dock');
    await ok('createAndConfigureLocation', '', 'Hold');
    await ok('setQuarantineLocation', name, 'Hold');
    await ok('createUncategorizedItem', '', 'Crate');
    await ok('createHierarchy', name, 'Batch', 'Items');
    await ok('receiveLot', name, 'Actual', 'R-1', 'Crate', 'Dock', 'Batch', 'C-1', '2026-07-30', '2027-06-30', '20');
    await ok('createChecklist', name, 'Crate in', 'receiving', 'Crate', '', '');
    await ok('addCheck', name, 'Crate in', 'Sealed', 'pass-fail', '', '', '');
    const one = async (who: string, answer: string) => {
      const ref = (await ok('startInspection', name, 'Actual', 'Crate in', 'Crate', 'Dock', 'C-1', '1', '2026-08-01', who)).slice(3);
      await ok('recordInspectionResult', name, ref, '1', answer);
      await ok('finishInspection', name, 'Actual', ref);
    };
    for (let k = 0; k < 5; k++) await one('Ivy', ivy);
    for (let k = 0; k < 4; k++) await one('Jon', jon);
    assert.deepEqual((await rows('qualityReview', name, '', '')).filter((r) => r.by === 'inspector').map((r) => [r.name, r.inspections, r.z, r.flags]),
      [['Ivy', '5', ivy === 'fail' ? '200' : '-200', flag], ['Jon', '4', ivy === 'fail' ? '-224' : '224', '']]);
  }
});

test('foreign money is revalued at each month end at that day\'s own rate, through profit or into the reserve as the business chooses, posting only what changed', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const refused = async (...args: string[]) => (await call(token, args[0], ...args.slice(1))).body;
  const B = 'FX AU';
  await ok('createBusiness', B, '2026-27', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('addBusinessCurrency', B, 'USD');
  await ok('setCurrencyExchangeRate', B, 'USD', 'AUD', '15000', '15500');
  // US$100 bought for A$150: by default the difference goes to the reserve.
  await ok('buyCurrency', B, 'Actual', 'USD', '10000', '15000', '2026-11-15');
  assert.match(await ok('previewTranslation', B, 'Actual', '2026-11-30'), /Foreign Net Assets \(USD\),15500.*Foreign Currency Translation Reserve,-500/);
  assert.equal(await refused('setTranslationTreatment', B, 'equity'), 'error,Translation differences go to profit or to the reserve.');
  assert.equal(await refused('setDatedExchangeRate', B, 'USD', 'AUD', '30/11/2026', '15200'), 'error,"Give the day, as 2026-12-31."');
  assert.equal(await refused('setDatedExchangeRate', B, 'USD', 'AUD', '2026-11-30', '0'), 'error,A rate is more than nothing.');
  await ok('setTranslationTreatment', B, 'profit');
  await ok('setDatedExchangeRate', B, 'usd', 'AUD', '2026-11-30', '15100');
  await ok('setDatedExchangeRate', B, 'USD', 'AUD', '2026-11-30', '15200'); // set again: replaced
  await ok('setDatedExchangeRate', B, 'USD', 'AUD', '2026-12-31', '14800');
  assert.deepEqual(readCsv((await ok('listDatedExchangeRates', B)).slice(3)).map((r) => [r.pair, r.date, r.rate]), [['USD in AUD', '2026-11-30', '15200'], ['USD in AUD', '2026-12-31', '14800']]);
  // 30 November at 1.52: A$152, a A$2 unrealised gain; 31 December at 1.48: a A$4 loss.
  assert.match(await ok('previewTranslation', B, 'Actual', '2026-11-30'), /Foreign Net Assets \(USD\),15200.*Unrealised FX Gain\/Loss,-200.*USD,10000,15200,15200,15200/);
  await ok('translateToReportingCurrency', B, 'Actual', '2026-11-30');
  assert.match(await ok('previewTranslation', B, 'Actual', '2026-12-31'), /^ok,"""Foreign Net Assets \(USD\),-400"",""Unrealised FX Gain\/Loss,400"""/);
  await ok('translateToReportingCurrency', B, 'Actual', '2026-12-31');
  assert.equal(await ok('getAccountBalance', B, 'Actual', 'Unrealised FX Gain/Loss', ''), 'ok,200');
  // A day with no rate of its own takes the sell rate.
  assert.match(await ok('previewTranslation', B, 'Actual', '2027-01-15'), /Foreign Net Assets \(USD\),700.*USD,10000,15500,15500,700/);
});

// Verifies: FR-20i.1, FR-20i.2, FR-20i.3, FR-20i.4
test('a bank file holds a day\'s payments from a bank account, a credit to each payee\'s BSB and account, optionally balanced by the paying account\'s debit, each record 120 characters', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const refused = async (...args: string[]) => (await call(token, args[0], ...args.slice(1))).body;
  const B = 'ABA AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createProviderSimple', B, 'Mill Supplies', '');
  await ok('createAndConfigureLocation', '', 'Office');
  await ok('createEmployeeAt', B, 'Sam', 'Office');
  await ok('stageAPPayment', 'PAY-1', B, 'Actual', 'Mill Supplies', '55000', '2026-12-10', 'December');
  await ok('postAPPayment', 'PAY-1', B, 'Actual');
  await ok('submitExpenseClaim', B, 'Actual', 'Sam', 'Cabs', 'Rent', '4400', '', '2026-12-02', '', '');
  await ok('decideExpenseClaim', B, 'Actual', 'CLAIM-1', 'approve', '');
  await ok('reimburseEmployee', B, 'Actual', 'Sam', 'Cash and Bank', '2026-12-10');
  assert.equal(await refused('exportBankFile', B, 'Actual', 'Cash and Bank', '2026-12-10', 'CREDITORS', 'no'), 'error,"Cash and Bank has no bank file details: its BSB, account number, bank code, user name and user ID."');
  assert.equal(await refused('setBankFileDetails', B, 'Cash and Bank', '032000', '123456', 'WB', 'ABA Pty Ltd', '301500'), 'error,"A bank code is three letters, e.g. WBC."');
  assert.equal(await refused('setBankFileDetails', B, 'Cash and Bank', '03200', '123456', 'WBC', 'ABA Pty Ltd', '301500'), 'error,"""03200"" is not a BSB: six digits are needed."');
  assert.equal(await refused('setBankFileDetails', B, 'Cash and Bank', '032000', '1234567890', 'WBC', 'ABA Pty Ltd', '301500'), 'error,"""1234567890"" is not an account number: one to nine digits are needed."');
  assert.equal(await refused('setBankFileDetails', B, 'Cash and Bank', '032000', '123456', 'WBC', ' ', '301500'), 'error,Give the user name the bank knows the business by.');
  assert.equal(await refused('setBankFileDetails', B, 'Cash and Bank', '032000', '123456', 'WBC', 'ABA Pty Ltd', '30150'), 'error,A user ID is six digits.');
  await ok('setBankFileDetails', B, 'Cash and Bank', '032000', '123456', 'wbc', 'ABA Pty Ltd', '301500');
  assert.equal(await refused('exportBankFile', B, 'Actual', 'Cash and Bank', '2026-12-10', 'CREDITORS', 'no'), 'error,"No bank details for Mill Supplies, Sam."');
  assert.equal(await refused('setPayeeBankDetails', B, 'Sam', '063-001', '1234567890', ''), 'error,"""1234567890"" is not an account number: one to nine digits are needed."');
  await ok('setPayeeBankDetails', B, 'Mill Supplies', '062-000', '98765432', '');
  await ok('setPayeeBankDetails', B, 'Sam', '063 001', '11112222', 'S J Smith');
  assert.equal(await refused('exportBankFile', B, 'Actual', 'Cash and Bank', '2026-12-11', 'CREDITORS', 'no'), 'error,Cash and Bank made no payments to payees on 2026-12-11.');
  const file = async (balanced: string) => {
    const row = splitCsvLine(await ok('exportBankFile', B, 'Actual', 'Cash and Bank', '2026-12-10', 'CREDITORS', balanced));
    assert.deepEqual(row.slice(1, 4), ['Cash and Bank-2026-12-10.aba', '2', '59400']);
    const text = Buffer.from(row[4], 'base64').toString('latin1');
    assert.ok(text.endsWith('\r\n'));
    const records = text.slice(0, -2).split('\r\n');
    for (const r of records) assert.equal(r.length, 120);
    return records;
  };
  const trace = '032-000   123456ABA Pty Ltd     00000000';
  const plain = await file('no');
  assert.equal(plain[0], '0' + ' '.repeat(17) + '01WBC' + ' '.repeat(7) + 'ABA Pty Ltd'.padEnd(26) + '301500' + 'CREDITORS   ' + '101226' + ' '.repeat(40));
  assert.equal(plain[1], '1062-000 98765432 500000055000' + 'Mill Supplies'.padEnd(32) + 'PAY-1'.padEnd(18) + trace);
  assert.equal(plain[2], '1063-001 11112222 500000004400' + 'S J Smith'.padEnd(32) + 'REIMBURSE-2026-12-' + trace);
  assert.equal(plain[3], '7999-999' + ' '.repeat(12) + '0000059400' + '0000059400' + '0000000000' + ' '.repeat(24) + '000002' + ' '.repeat(40));
  const balanced = await file('yes');
  assert.equal(balanced[3], '1032-000   123456 130000059400' + 'ABA Pty Ltd'.padEnd(32) + 'CREDITORS'.padEnd(18) + trace);
  assert.equal(balanced[4], '7999-999' + ' '.repeat(12) + '0000000000' + '0000059400' + '0000059400' + ' '.repeat(24) + '000003' + ' '.repeat(40));
});

// Verifies: FR-20h.1, FR-20h.2, FR-20h.3, FR-20h.4, FR-20h.5, FR-20h.6
test('a document is kept with an entry, an invoice or an expense claim by its reference, numbered beside the others, and returned as it was given', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][]) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  const B = 'Docs AU';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createCustomerSimple', B, 'Buyer', '');
  await ok('addCreditCard', B, 'Visa', '');
  await ok('spendFromAccount', B, 'Actual', 'Visa', 'Officeworks', 'Rent', '11000', '', '2026-12-02', 'R-77', '');
  const receipt = Buffer.from('Officeworks $110.00').toString('base64');
  assert.equal(await ok('attachDocument', B, 'Actual', 'R-77', 'receipt.txt', 'text/plain', receipt), 'ok,1 receipt.txt');
  assert.equal(await ok('attachDocument', B, 'Actual', 'R-77', 'better scan.pdf', '', receipt), 'ok,2 better scan.pdf');
  await withLines(['createInvoice', 'AR', B, 'Actual', 'INV-9', 'Buyer', '2026-12-03', 'Advice', ''], [['Advice', '', '', '50000', '0', '', '']]);
  assert.equal(await ok('attachDocument', B, 'Actual', 'INV-9', 'contract.txt', 'text/plain', receipt), 'ok,1 contract.txt');
  await ok('createAndConfigureLocation', '', 'Office');
  await ok('createEmployeeAt', B, 'Sam', 'Office');
  assert.equal(await ok('submitExpenseClaim', B, 'Actual', 'Sam', 'Cabs', 'Rent', '4400', '', '2026-12-02', '', ''), 'ok,CLAIM-1');
  assert.equal(await ok('attachDocument', B, 'Actual', 'CLAIM-1', 'taxi.txt', 'text/plain', receipt), 'ok,1 taxi.txt');
  assert.deepEqual(readCsv((await ok('listAttachments', B, 'Actual', 'CLAIM-1')).slice(3)).map((a) => a.attachment), ['1 taxi.txt']);
  assert.equal((await call(token, 'attachDocument', B, 'Actual', 'NOPE', 'x.txt', '', receipt)).body, 'error,"Nothing with the reference ""NOPE"" to attach to."');
  assert.equal((await call(token, 'attachDocument', B, 'Actual', 'R-77', ' ', '', receipt)).body, 'error,Name the document.');
  assert.equal((await call(token, 'attachDocument', B, 'Actual', 'R-77', 'x.txt', '', '%%%')).body, 'error,The document could not be read.');
  // At most 5 MB of file: one byte more is refused.
  assert.equal((await call(token, 'attachDocument', B, 'Actual', 'R-77', 'big.bin', '', Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64'))).body, 'error,A document is at most 5 MB.');
  // Given again under the same name, it is kept as another: none is replaced.
  assert.equal(await ok('attachDocument', B, 'Actual', 'R-77', 'receipt.txt', 'text/plain', receipt), 'ok,3 receipt.txt');
  assert.deepEqual(readCsv((await ok('listAttachments', B, 'Actual', 'R-77')).slice(3)).map((a) => [a.attachment, a.mediaType, a.size]), [['1 receipt.txt', 'text/plain', '19'], ['2 better scan.pdf', 'application/octet-stream', '19'], ['3 receipt.txt', 'text/plain', '19']]);
  assert.equal(await ok('getAttachment', B, 'Actual', 'R-77', '1 receipt.txt'), `ok,receipt.txt,text/plain,${receipt}`);
});

// Verifies: FR-20g.1, FR-20g.2, FR-20g.3, FR-20g.4
test('an expense claim waits for approval, then posts the expense and its tax owed to the employee, who is reimbursed from the bank', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Claims AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Claims AU', 'Actual');
  await ok('applyTaxPrototype', 'Claims AU', 'Australia: GST');
  await ok('createAndConfigureLocation', '', 'Office');
  await ok('createEmployeeAt', 'Claims AU', 'Sam', 'Office');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Claims AU', 'Actual', account, ''))[1]);
  assert.equal(await ok('submitExpenseClaim', 'Claims AU', 'Actual', 'Sam', 'Cabs Co', 'Electricity', '4400', 'GST', '2026-12-02', 'T-1', 'client visit'), 'ok,CLAIM-1');
  assert.equal(await ok('submitExpenseClaim', 'Claims AU', 'Actual', 'Sam', 'City Parking', 'Rent', '3000', '', '2026-12-02', '', ''), 'ok,CLAIM-2');
  assert.equal((await call(token, 'submitExpenseClaim', 'Claims AU', 'Actual', 'Nobody', '', 'Rent', '100', '', '', '', '')).body, 'error,"No employee named ""Nobody""."');
  // Nothing is posted until a claim is approved.
  assert.equal(await balance('Electricity'), 0);
  await ok('decideExpenseClaim', 'Claims AU', 'Actual', 'CLAIM-1', 'approve', '');
  await ok('decideExpenseClaim', 'Claims AU', 'Actual', 'CLAIM-2', 'decline', 'Not a business trip');
  assert.equal((await call(token, 'decideExpenseClaim', 'Claims AU', 'Actual', 'CLAIM-2', 'approve', '')).body, 'error,CLAIM-2 is declined already.');
  assert.deepEqual([await balance('Electricity'), await balance('GST Payable'), await balance('Rent')], [4000, 400, 0]);
  assert.deepEqual(readCsv((await ok('listExpenseClaims', 'Claims AU', 'Actual')).slice(3)).map((c) => [c.claim, c.amountMinor, c.status, c.reason]), [['CLAIM-2', '3000', 'declined', 'Not a business trip'], ['CLAIM-1', '4400', 'approved', '']]);
  assert.equal(await ok('reimburseEmployee', 'Claims AU', 'Actual', 'Sam', 'Cash and Bank', '2026-12-10'), 'ok,REIMBURSE-2026-12-10');
  assert.equal(await balance('Cash and Bank'), -4400);
  assert.equal((await call(token, 'reimburseEmployee', 'Claims AU', 'Actual', 'Sam', 'Cash and Bank', '2026-12-11')).body, 'error,Sam is owed nothing.');
  assert.match(await ok('listExpenseClaims', 'Claims AU', 'Actual'), /CLAIM-1,Sam,Cabs Co,Electricity,4400,GST,2026-12-02,T-1,reimbursed/);
});

// Verifies: FR-20f.1, FR-20f.2, FR-20f.3, FR-20f.4, FR-20f.5, FR-20f.6, FR-20f.7, FR-20f.8, FR-20f.9
test('a credit card owes what is spent on it to its limit until paid from the bank, and a petty cash float pays receipts and is topped up by what was spent, each receipt\'s tax taken out of it', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Cards AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Cards AU', 'Actual');
  await ok('applyTaxPrototype', 'Cards AU', 'Australia: GST');
  await ok('addCreditCard', 'Cards AU', 'Visa 1234', '20000');
  assert.equal(await ok('addPettyCash', 'Cards AU', 'Actual', 'Front desk', '20000', 'Cash and Bank', '2026-12-01'), 'ok,TOPUP-2026-12-01');
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Cards AU', 'Actual', account, ''))[1]);
  // $110 on the card under GST: $100 rent, $10 GST claimed.
  assert.equal(await ok('spendFromAccount', 'Cards AU', 'Actual', 'Visa 1234', 'Officeworks', 'Rent', '11000', 'GST', '2026-12-02', '', 'paper'), 'ok,CARD-2026-12-02');
  assert.deepEqual([await balance('Visa 1234'), await balance('Rent'), await balance('GST Payable')], [-11000, 10000, 1000]);
  // Not past the $200 limit, nor more than the float holds.
  assert.equal((await call(token, 'spendFromAccount', 'Cards AU', 'Actual', 'Visa 1234', 'Big', 'Rent', '10000', '', '2026-12-02', '', '')).body, 'error,Visa 1234 would go past its limit.');
  await ok('spendFromAccount', 'Cards AU', 'Actual', 'Front desk', 'Bakery', 'Electricity', '2500', '', '2026-12-03', '', 'morning tea');
  assert.equal((await call(token, 'spendFromAccount', 'Cards AU', 'Actual', 'Front desk', 'Big', 'Electricity', '30000', '', '2026-12-03', '', '')).body, 'error,Front desk holds only 175.00.');
  assert.equal(await ok('listSpendingAccounts', 'Cards AU', 'Actual'),
    'ok\nname,kind,balanceMinor,limitMinor,availableMinor,topUpMinor\nVisa 1234,card,-11000,20000,9000,0\nFront desk,petty-cash,17500,20000,17500,2500\n');
  // Topped up by the $25 spent; the card's statement paid in full.
  assert.equal(await ok('topUpPettyCash', 'Cards AU', 'Actual', 'Front desk', 'Cash and Bank', '2026-12-04'), 'ok,TOPUP-2026-12-04');
  assert.equal(await ok('topUpPettyCash', 'Cards AU', 'Actual', 'Front desk', 'Cash and Bank', '2026-12-05'), 'ok,');
  // Paid $10 of it first, then, with no amount given, all it still owes.
  assert.equal(await ok('payCreditCard', 'Cards AU', 'Actual', 'Visa 1234', 'Cash and Bank', '1000', '2026-12-15'), 'ok,CARDPAY-2026-12-15');
  assert.equal(await balance('Visa 1234'), -10000);
  assert.equal(await ok('payCreditCard', 'Cards AU', 'Actual', 'Visa 1234', 'Cash and Bank', '', '2026-12-20'), 'ok,CARDPAY-2026-12-20');
  assert.deepEqual([await balance('Visa 1234'), await balance('Front desk'), await balance('Cash and Bank')], [0, 20000, -33500]);
  // Both are reconciled like bank accounts; petty cash is cash.
  assert.match(await ok('getReconcilableAccounts', 'Cards AU'), /Front desk\nVisa 1234/);
  assert.match(await ok('getCashFlowStatement', 'Cards AU', 'Actual', '2026-12-01', '2026-12-31'), /Total,Cash at end,-13500/);
  // A card with no limit takes any amount.
  await ok('addCreditCard', 'Cards AU', 'Amex', '');
  await ok('spendFromAccount', 'Cards AU', 'Actual', 'Amex', 'Airline', 'Rent', '9999900', '', '2026-12-21', '', 'fares');
  assert.equal(await balance('Amex'), -9999900);
});

test('an item taxed by its own code beside others: GST-free bread and taxed cola on one invoice, at the till and in the shop, each reported under its own code', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][], who: string | undefined = token) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), who);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  await ok('createBusiness', 'Bakery AU', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Bakery AU', 'Actual');
  await ok('applyTaxPrototype', 'Bakery AU', 'Australia: GST');
  await ok('createAndConfigureLocation', '', 'Shop');
  await ok('saveCatalogItemSimple', 'Bakery AU', '', 'Bread', 'goods', '', 'loaf', '', '500');
  await ok('saveCatalogItemSimple', 'Bakery AU', '', 'Cola', 'goods', '', 'can', '', '330');
  await ok('setItemTaxCode', 'Bakery AU', 'Bread', 'GST-free');
  assert.equal((await call(token, 'setItemTaxCode', 'Bakery AU', 'Bread', 'Nothing')).status, 404);
  await withLines(['completeCashPurchase', 'Bakery AU', 'Actual', 'Shop', '', 'GST', '', '2026-08-01'], [['Bread', '20', '200', ''], ['Cola', '20', '100', '']]);
  // At the till under GST: two loaves carry none, two cans carry 10%.
  await withLines(['completePosSale', 'Bakery AU', 'Actual', 'Shop', '', '', 'GST', '', '', '2026-08-03', '', ''], [['Bread', '2', '500', ''], ['Cola', '2', '300', '']]);
  // One draft invoice under GST of bread and cola, posted: one entry, two
  // codes.
  await ok('createCustomerSimple', 'Bakery AU', 'Cafe', '');
  const invoiceId = splitCsvLine(await withLines(['createInvoice', 'AR', 'Bakery AU', 'Actual', 'INV-1', 'Cafe', '2026-08-05', 'Weekly order', 'GST'], [['Bread', '10', '400', '4000', '0', 'Bread', ''], ['Cola', '10', '200', '2000', '0', 'Cola', '']]))[1];
  await ok('postSalesInvoiceSimple', 'Bakery AU', 'INV-1');
  // Its e-invoice gives each line its tax category and each code its own
  // subtotal: the bread zero-rated, the cola standard at 10%.
  const xml = unescapeAscii(splitCsvLine(await ok('exportInvoiceAsEInvoice', invoiceId))[1]);
  assert.match(xml, /<cac:TaxSubtotal>\s*<cbc:TaxableAmount currencyID="AUD">40\.00<\/cbc:TaxableAmount>\s*<cbc:TaxAmount currencyID="AUD">0\.00<\/cbc:TaxAmount>\s*<cac:TaxCategory><cbc:ID>Z<\/cbc:ID><cbc:Name>GST-free<\/cbc:Name><cbc:Percent>0\.00<\/cbc:Percent>/);
  assert.match(xml, /<cac:TaxSubtotal>\s*<cbc:TaxableAmount currencyID="AUD">20\.00<\/cbc:TaxableAmount>\s*<cbc:TaxAmount currencyID="AUD">2\.00<\/cbc:TaxAmount>\s*<cac:TaxCategory><cbc:ID>S<\/cbc:ID><cbc:Name>GST<\/cbc:Name><cbc:Percent>10\.00<\/cbc:Percent>/);
  assert.match(xml, /<cbc:Name>Bread<\/cbc:Name>\s*<cac:ClassifiedTaxCategory><cbc:ID>Z<\/cbc:ID>/);
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Bakery AU', 'Actual', account, ''))[1]);
  assert.equal(await balance('Cafe'), 4000 + 2000 + 200);
  // The return: $50.00 of GST-free sales (G3), $2.60 of GST on sales (1A).
  const ret = readCsv((await ok('getTaxReturn', 'Bakery AU', 'Actual', 'Australia', '2026-07-01', '2026-09-30')).slice(3));
  const box = (b: string) => ret.find((r) => r.box === b)?.amount;
  assert.equal(box('G3'), '5000');
  assert.equal(box('1A'), '260');
  // Imported back as a supplier's bill, each line keeps its code: the
  // cola's $2.00 of GST is claimed (1B, beside $2.00 on the cash purchase).
  await ok('createProviderSimple', 'Bakery AU', 'Mill', '');
  const imported = await call(token, 'importEInvoice', xml.replace('<cbc:ID>INV-1</cbc:ID>', '<cbc:ID>MILL-1</cbc:ID>'), 'Bakery AU', 'Actual', 'Mill', '');
  assert.equal(imported.status, 200, imported.body);
  await ok('postInvoiceById', splitCsvLine(imported.body)[1], 'Cost of Goods Sold', '', 'false');
  const after = readCsv((await ok('getTaxReturn', 'Bakery AU', 'Actual', 'Australia', '2026-07-01', '2026-09-30')).slice(3));
  assert.equal(after.find((r) => r.box === '1B')?.amount, '400');
  // In the shop, under GST with prices including it, the bread carries none.
  await ok('setOnlineShop', 'Bakery AU', 'yes');
  await ok('setShopSettings', 'Bakery AU', 'GST', 'yes', '', '', '');
  const shelf = (await call(undefined, 'shopCatalog', 'Bakery AU', '', '', '', 'name', '')).body;
  assert.match(shelf, /Bread,loaf,500,Retail Price,500,500,/);
  assert.match(shelf, /Cola,can,330,Retail Price,300,330,/);
});

test('the online shop, once a business opens it, lets anyone search its catalog by every word, sorted and filtered, and a verified customer order at their own prices for pickup or delivery by a shipping method, with the shop\'s tax, as draft sales invoices staff pick and dispatch', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const open = async (...args: string[]) => { const r = await call(undefined, args[0], ...args.slice(1)); return `${r.status} ${r.body}`; };
  const order = async (head: string[], lines: string[][]) => {
    const r = await callCore([['placeShopOrder', ...head].map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), undefined);
    return `${r.status} ${r.body}`;
  };
  const today = new Date().toISOString().slice(0, 10);
  await ok('createBusiness', 'Corner Shop', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Corner Shop', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('saveCatalogItemSimple', 'Corner Shop', '', 'Cola 375ml', 'goods', '', 'can', '930001', '250');
  await ok('saveCatalogItemSimple', 'Corner Shop', '', 'Cola 2l', 'goods', '', 'bottle', '', '450');
  await ok('saveCatalogItemSimple', 'Corner Shop', '', 'Chips', 'goods', '', 'bag', '', '400');
  await ok('cashPurchaseSimple', '', 'Store', 'Cola 375ml', '48', '100', '');
  await ok('cashPurchaseSimple', '', 'Store', 'Chips', '10', '200', '');
  // Closed until the business opens it.
  assert.equal(await open('shopCatalog', 'Corner Shop', '', '', '', '', ''), '400 error,This business does not take orders online.');
  await ok('setOnlineShop', 'Corner Shop', 'yes');
  const head = 'item,unit,priceMinor,source,netMinor,grossMinor,available';
  // Anyone may search: every word must be found, by name or barcode;
  // sorted by best match, price or name; only what is in stock if asked.
  assert.equal(await open('shopCatalog', 'Corner Shop', 'cola 375', '', '', '', ''), `200 ok\n${head}\nCola 375ml,can,250,Retail Price,250,250,48\n`);
  assert.equal(await open('shopCatalog', 'Corner Shop', '930001', '', '', '', ''), `200 ok\n${head}\nCola 375ml,can,250,Retail Price,250,250,48\n`);
  const names = async (search: string, sort: string, inStock: string) => (await open('shopCatalog', 'Corner Shop', search, '', '', sort, inStock)).split('\n').slice(2).filter(Boolean).map((l) => l.split(',')[0]);
  assert.deepEqual(await names('', 'price-desc', ''), ['Cola 2l', 'Chips', 'Cola 375ml']);
  assert.deepEqual(await names('', 'price', 'yes'), ['Cola 375ml', 'Chips']);
  assert.deepEqual(await names('c', '', ''), ['Chips', 'Cola 2l', 'Cola 375ml']);
  assert.equal(await open('shopPickupLocations', 'Corner Shop'), '200 ok\nname\nStore\n');
  // The shop's tax: GST at 10%, prices including it.
  await ok('setTaxRate', 'Corner Shop', 'GST', '1000', 'Australia');
  await ok('setShopSettings', 'Corner Shop', 'GST', 'yes', 'Corner Shop Drinks', 'Cold drinks and snacks, delivered.', 'drinks, snacks');
  assert.equal(await open('shopCatalog', 'Corner Shop', 'chips', '', '', '', ''), `200 ok\n${head}\nChips,bag,400,Retail Price,364,400,10\n`);
  assert.equal(await open('shopProfile', 'Corner Shop'), '200 ok,Corner Shop,Corner Shop Drinks,"Cold drinks and snacks, delivered.","drinks, snacks",AUD,yes,GST,Store');
  // Shipping methods: standard post $10.00, free over $50.00.
  await ok('setShippingMethod', 'Corner Shop', 'Standard post', '1000', '5000');
  await ok('setShippingMethod', 'Corner Shop', 'Courier', '2000', '');
  assert.equal(await open('shopShippingMethods', 'Corner Shop'), '200 ok\nname,priceMinor,grossMinor,freeOverMinor\nStandard post,1000,1000,5000\nCourier,2000,2000,0\n');
  // A customer registered at the terminal orders once staff verify them.
  const reg = await callCore(['registerCustomer', 'Pat Shopper', 'pat@example.com', '', '1 Main St', '', 'Brisbane', 'QLD', '4000', 'AU', '', 'secret123', ''].map(csvField).join(','), undefined);
  assert.equal(reg.status, 200);
  assert.equal(await open('shopCatalog', 'Corner Shop', '', 'Pat Shopper', 'secret123', '', ''), '400 error,Your account is waiting for a staff member to verify it.');
  await ok('verifyCustomer', 'Pat Shopper', 'true');
  assert.equal(await open('shopCatalog', 'Corner Shop', '', 'Pat Shopper', 'wrong', '', ''), '400 error,Incorrect name or password.');
  // Signed in the first time, they become a customer of the business.
  assert.match(await open('shopCatalog', 'Corner Shop', 'cola 375', 'Pat Shopper', 'secret123', '', ''), /Cola 375ml,can,250,Retail Price,227,250,48/);
  assert.match(await ok('listContacts', 'Corner Shop', 'Customer'), /Pat Shopper/);
  // On a price list, the shop shows them their own price.
  await ok('createPriceList', 'Corner Shop', 'Regulars');
  await ok('setListPrice', 'Corner Shop', 'Regulars', 'Cola 375ml', '', '200', '', '');
  await ok('setContactPriceList', 'Corner Shop', 'Pat Shopper', 'Regulars');
  assert.match(await open('shopCatalog', 'Corner Shop', 'cola 375', 'Pat Shopper', 'secret123', '', ''), /Cola 375ml,can,200,Regulars,182,200,48/);
  // Delivered by standard post: six cola ($12.00) and two chips ($8.00)
  // come to $20.00, under $50.00, so $10.00 shipping; $30.00 in all, GST
  // out of each line. Twelve chips more ($48.00) ship free.
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'delivery', '', '1 Main St, Brisbane', 'Standard post'], [['Cola 375ml', '6'], ['Chips', '2']]), `200 ok,WEB-${today}-1,3000`);
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'delivery', '', '1 Main St, Brisbane', 'Standard post'], [['Cola 375ml', '1'], ['Chips', '12']]), `200 ok,WEB-${today}-2,5000`);
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'pickup', 'Store', '', ''], [['Cola 375ml', '1']]), `200 ok,WEB-${today}-3,200`);
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'delivery', '', '1 Main St', ''], [['Cola 375ml', '1']]), '400 error,Choose how to ship the order.');
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'pickup', '', '', ''], [['Cola 375ml', '1']]), '400 error,Choose where to pick the order up.');
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'secret123', 'delivery', '', '', 'Courier'], [['Cola 375ml', '1']]), '400 error,Give the address to deliver to.');
  assert.equal(await order(['Corner Shop', 'Pat Shopper', 'wrong', 'pickup', 'Store', '', ''], [['Cola 375ml', '1']]), '400 error,Incorrect name or password.');
  const mine = readCsv((await open('shopOrders', 'Corner Shop', 'Pat Shopper', 'secret123')).slice(7));
  // Each with its total and the GST in it: the first $30.00 with $2.73.
  assert.deepEqual(mine.map((o) => [o.fulfilment, o.where, o.totalMinor, o.taxMinor, o.status]),
    [['pickup', 'Store', '200', '18', 'draft'], ['delivery', '1 Main St, Brisbane', '5000', '454', 'draft'], ['delivery', '1 Main St, Brisbane', '3000', '273', 'draft']]);
  // Staff see them among the draft sales invoices.
  assert.match(await ok('listDraftInvoices', 'Corner Shop', 'Actual', 'AR'), new RegExp(`WEB-${today}-1`));
});


test('the statement of cash flows starts from the net profit and adds each balance sheet account\'s movement by activity, as data, coming to the cash accounts\' own movement', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Flows', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Flows', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createUncategorizedItem', '', 'Cola');
  await ok('createProviderSimple', 'Flows', 'Bank', '');
  await ok('createProviderSimple', 'Flows', 'Bottler', '');
  // $5,000 borrowed; 100 cola bought for cash and 50 on account at $1.00;
  // 60 sold for cash at $2.00. The loan starts on the server's today, read back from
  // the first posting, so no repayment has fallen due (the daily posting would post it).
  await ok('cashPurchaseSimple', '', 'Store', 'Cola', '100', '100', '');
  const today = readCsv((await ok('listJournalEntries', 'Flows', 'Actual', '', '')).slice(3))[0].occurrence_date;
  await ok('borrowLoan', 'Flows', 'Actual', 'Van loan', 'Bank', '500000', '6', today, '12', 'monthly', 'Principal and interest', '0', '', '');
  await ok('purchaseGoodsOnAccountSimple', 'Flows', 'Actual', 'B-1', 'Bottler', '', 'Store', 'Cola', '50', '100');
  await ok('cashSaleSimple', '', 'Store', 'Cola', '60', '200', '');
  const statement = async () => (await ok('getCashFlowStatement', 'Flows', 'Actual', '', '')).split('\n').slice(2).filter(Boolean);
  assert.deepEqual(await statement(), [
    'Operating,Net profit,6000', 'Operating,Accounts Payable,5000', 'Operating,Inventory,-9000', 'Financing,Loans,500000',
    'Total,Operating,2000', 'Total,Investing,0', 'Total,Financing,500000', 'Total,Net change in cash,502000', 'Total,Cash at start,0', 'Total,Cash at end,502000',
  ]);
  assert.equal(splitCsvLine(await ok('getAccountBalance', 'Flows', 'Actual', 'Cash and Bank', ''))[1], '502000');
  // Which part an account falls in is data: the loan put in investing.
  await ok('setCashFlowActivity', 'Flows', 'Actual', 'Loans', 'Investing');
  assert.ok((await statement()).includes('Investing,Loans,500000'));
  await ok('setCashFlowActivity', 'Flows', 'Actual', 'Loans', '');
  assert.ok((await statement()).includes('Financing,Loans,500000'));
  assert.equal((await call(token, 'setCashFlowActivity', 'Flows', 'Actual', 'Loans', 'Elsewhere')).status, 400);
});

test('a landed cost is billed on account and spread over the goods of a purchase invoice by value or quantity, into stock for what is on hand and cost of goods sold for what is sold', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Landed', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Landed', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createUncategorizedItem', '', 'Rum');
  await ok('createUncategorizedItem', '', 'Gin');
  await ok('createProviderSimple', 'Landed', 'Distillery', '');
  await ok('createProviderSimple', 'Landed', 'Shipper', '');
  const lines = [['Rum', '10', '3000', '30000', '0', 'Rum'], ['Gin', '10', '1000', '10000', '0', 'Gin']];
  const r = await callCore([['postOnAccountInvoice', 'AP', 'Landed', 'Actual', 'B-1', 'Distillery', '2026-12-01', 'Spirits', 'Store', '', ''].map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
  assert.equal(r.status, 200, r.body);
  await ok('cashSaleSimple', '', 'Store', 'Rum', '5', '6000', '');
  // $80 of freight by value: rum $60 (half sold, so $30 to cost of goods
  // sold), gin $20; then $20 of duty by quantity, $10 each.
  assert.equal(await ok('addLandedCost', 'Landed', 'Actual', 'B-1', 'Shipper', '8000', '', '', '2026-12-02', ''), 'ok,LANDED-B-1');
  assert.equal(await ok('addLandedCost', 'Landed', 'Actual', 'B-1', 'Shipper', '2000', '', 'quantity', '2026-12-02', 'DUTY-1'), 'ok,DUTY-1');
  assert.deepEqual(readCsv((await ok('listLandedCosts', 'Landed', 'Actual')).slice(3)).map((l) => [l.reference, l.amount, l.basis, l.kept, l.sold]),
    [['LANDED-B-1', '8000', 'value', '5000', '3000'], ['DUTY-1', '2000', 'quantity', '1500', '500']]);
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Landed', 'Actual', account, ''))[1]);
  assert.deepEqual([await balance('Shipper'), await balance('Landed Costs')], [-10000, 0]);
  const tb = await ok('getTrialBalance');
  for (const line of [/,Rum,,18500,0,/, /,Gin,,13000,0,/]) assert.match(tb, line);
  // The rest of the rum now costs $185.00 when sold.
  await ok('cashSaleSimple', '', 'Store', 'Rum', '5', '6000', '');
  assert.match(await ok('getTrialBalance'), /,Rum,,37000,0,/);
  assert.equal((await call(token, 'addLandedCost', 'Landed', 'Actual', 'B-9', 'Shipper', '100', '', '', '', '')).status, 404);
});

test('a customer on a price list pays the lowest of its prices that fit the quantity and the day, else the retail price, at the till too', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Prices', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Prices', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('saveCatalogItemSimple', 'Prices', '', 'Cola', 'goods', '', 'can', '', '250');
  await ok('createCustomerSimple', 'Prices', 'Cafe', '');
  assert.match(await ok('createPriceList', 'Prices', 'Trade'), /^ok,\d+,Trade$/);
  assert.equal((await call(token, 'createPriceList', 'Prices', 'Trade')).status, 400);
  await ok('setListPrice', 'Prices', 'Trade', 'Cola', '', '200', '', '');
  await ok('setListPrice', 'Prices', 'Trade', 'Cola', '24', '180', '', '');
  await ok('setListPrice', 'Prices', 'Trade', 'Cola', '', '150', '2026-01-01', '2026-01-31');
  assert.equal((await call(token, 'setListPrice', 'Prices', 'Trade', 'Cola', '', '150', '2026-02-01', '2026-01-31')).status, 400);
  await ok('setContactPriceList', 'Prices', 'Cafe', 'Trade');
  assert.equal(await ok('getPriceLists', 'Prices'), 'ok\nname,prices,customers\nTrade,3,Cafe\n');
  assert.equal(await ok('getPriceListPrices', 'Prices', 'Trade'), 'ok\npriceList,item,minimumQuantity,priceMinor,from,to\nTrade,Cola,0,200,,\nTrade,Cola,0,150,2026-01-01,2026-01-31\nTrade,Cola,24,180,,\n');
  const price = async (customer: string, quantity: string, date: string) => (await ok('getPrice', 'Prices', 'Cola', customer, quantity, date)).slice(3);
  assert.deepEqual([await price('Cafe', '1', '2026-07-01'), await price('Cafe', '30', '2026-07-01'), await price('Cafe', '30', '2026-01-15'), await price('', '1', '')],
    ['200,Trade', '180,Trade', '150,Trade', '250,Retail Price']);
  // Taken off the list (no price retires it), the $2.00 no longer applies.
  await ok('setListPrice', 'Prices', 'Trade', 'Cola', '', '', '', '');
  assert.equal(await price('Cafe', '1', '2026-07-01'), '250,Retail Price');
  // At the till, a line with no price is the customer's.
  await ok('cashPurchaseSimple', '', 'Store', 'Cola', '48', '100', '');
  const r = await callCore([['completePosSale', 'Prices', 'Actual', 'Store', 'Cafe', '', '', '', '', '', '', ''].map(csvField).join(','), ['Cola', '24', '', ''].map(csvField).join(',')].join('\n'), token);
  assert.equal(r.status, 200, r.body);
  assert.equal(r.body.split(',')[3], String(24 * 180));
});

test('gross profit and stock turns compare sales with their cost at any level of the fundamental accounts, within any value of another', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  await ok('createBusiness', 'Turns', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Turns', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createAndConfigureLocation', '', 'Pier');
  await ok('createUncategorizedItem', '', 'Cola');
  await ok('createUncategorizedItem', '', 'Lager');
  await ok('cashPurchaseSimple', '', 'Store', 'Cola', '10', '100', '');
  await ok('cashPurchaseSimple', '', 'Store', 'Lager', '10', '300', '');
  await ok('cashPurchaseSimple', '', 'Pier', 'Cola', '5', '100', '');
  await ok('cashSaleSimple', '', 'Store', 'Cola', '4', '200', '');
  await ok('cashSaleSimple', '', 'Store', 'Lager', '2', '500', '');
  await ok('cashSaleSimple', '', 'Pier', 'Cola', '5', '200', '');
  const report = async (...args: string[]) => (await ok('getGrossProfit', 'Turns', 'Actual', ...args)).split('\n').slice(2).filter(Boolean);
  // Over 100 days, by item: cola sold $18.00 for $9.00 of cost, $6.00 left
  // in stock, $3.00 on average: turned three times, 33.3 days of stock.
  assert.deepEqual(await report('Item', day(-99), day(0), '', ''), [
    'Cola,1800,900,900,50.0,0,0,600,300,3.00,33.3,3.00,',
    'Lager,1000,600,400,40.0,0,0,2400,1200,0.50,200.0,0.33,',
    ',2800,1500,1300,46.4,0,0,3000,1500,1.00,100.0,0.87,yes',
  ]);
  // Within the Pier alone: nothing left in stock, so no turns.
  assert.deepEqual(await report('Item', day(-99), day(0), 'Location', 'Pier'), ['Cola,1000,500,500,50.0,0,0,0,0,,0.0,,', ',1000,500,500,50.0,0,0,0,0,,0.0,,yes']);
  // By location, the period the start of the financial year to today.
  const byLocation = await report('Location', '', '', '', '');
  assert.deepEqual(byLocation.map((r) => r.split(',').slice(0, 5).join(',')), ['Pier,1000,500,500,50.0', 'Store,1800,1000,800,44.4', ',2800,1500,1300,46.4']);
});

test('an accrual reverses by itself, and its reversal, a prepayment\'s later months and a late accrual each land in the ledger of the period they belong to after a rollover', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Accrue AU', '2025-26', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Accrue AU', 'Actual');
  await ok('createProviderSimple', 'Accrue AU', 'Insurer', '');
  const balance = async (ledger: string, account: string) => Number(splitCsvLine(await ok('getAccountBalance', 'Accrue AU', ledger, account, ''))[1]);
  // June's power and June's unbilled fees accrued to 30 June; a year's
  // cover prepaid from January.
  assert.equal(await ok('accrueAmount', 'Accrue AU', 'Actual', 'June power', 'Electricity', '30000', '2026-06-30', ''), 'ok,ACCRUE-June power-2026-06-30');
  await ok('accrueAmount', 'Accrue AU', 'Actual', 'June fees', 'Other Income', '50000', '2026-06-30', '');
  await ok('prepayExpense', 'Accrue AU', 'Actual', 'Cover', 'Insurer', '120000', '', '2026-01-01', '12', 'Insurance', '');
  // Before the rollover all of it sits in the one ledger.
  const before = readCsv((await ok('listAccruals', 'Accrue AU', 'Actual')).slice(3));
  assert.deepEqual(before.map((a) => [a.name, a.account, a.reversesOn, a.state]),
    [['June fees', 'Other Income', '2026-07-01', 'reversed in Actual'], ['June power', 'Electricity', '2026-07-01', 'reversed in Actual']]);
  assert.deepEqual([await balance('Actual', 'Electricity'), await balance('Actual', 'Insurance')], [0, 120000]);
  assert.equal((await call(token, 'accrueAmount', 'Accrue AU', 'Actual', 'June power', 'Electricity', '1', '2026-06-30', '')).status, 400);
  assert.equal((await call(token, 'accrueAmount', 'Accrue AU', 'Actual', 'Odd', 'Electricity', '1', '2026-06-30', '2026-06-30')).status, 400);
  // The year rolled over on 1 July: what is dated after 30 June leaves the
  // old ledger and is posted in the new one.
  await ok('createLedger', 'Accrue AU', 'Actual 2026-27');
  await ok('rolloverToNewPeriod', 'Accrue AU', 'Actual', 'Actual 2026-27', '2026-07-01');
  const row = async (l: string) => [await balance(l, 'Electricity'), await balance(l, 'Accrued Expenses'), await balance(l, 'Other Income'), await balance(l, 'Accrued Income'), await balance(l, 'Insurance'), await balance(l, 'Prepayments')];
  assert.deepEqual(await row('Actual'), [30000, -30000, -50000, 50000, 60000, 60000]);
  assert.deepEqual(await row('Actual 2026-27'), [-30000, 0, 50000, 0, 60000, 0]);
  assert.deepEqual(readCsv((await ok('listAccruals', 'Accrue AU', 'Actual 2026-27')).slice(3)).map((a) => a.state), ['reversed in Actual 2026-27', 'reversed in Actual 2026-27']);
  const cover = readCsv((await ok('listPrepayments', 'Accrue AU', 'Actual 2026-27')).slice(3))[0];
  assert.deepEqual([cover.charged, cover.remaining], ['120000', '0']);
  // An accrual made in the old ledger after the rollover corrects the new
  // ledger's opening: the liability carried, the cost in Retained Earnings.
  await ok('accrueAmount', 'Accrue AU', 'Actual', 'June rent', 'Rent', '1000', '2026-06-30', '');
  assert.deepEqual([await balance('Actual', 'Rent'), await balance('Actual 2026-27', 'Rent'), await balance('Actual 2026-27', 'Accrued Expenses')], [1000, -1000, 0]);
  assert.equal(await balance('Actual 2026-27', 'Retained Earnings'), 30000 - 50000 + 60000 + 1000);
});

test('fringe benefits are valued by their categories as data, grossed up by type, taxed for the FBT year, reported per employee, and lodged once', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Benefits AU', '2025-26', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Benefits AU', 'Actual');
  await ok('createAndConfigureLocation', '', 'Head Office');
  await ok('createEmployeeAt', 'Benefits AU', 'Sam', 'Head Office');
  assert.equal(await ok('applyFbtPrototype', 'Benefits AU', 'Australia: FBT'), 'ok,10');
  // An executive's car all year by the statutory formula: 20% of its $40,000
  // base value, less $2,000 Sam pays: $6,000, type 1. School fees for Sam's
  // children: $15,000, type 2. A required forklift course: otherwise
  // deductible, nothing. Child care on the premises: exempt.
  await ok('recordFringeBenefit', 'Benefits AU', 'Actual', "Sam's car", 'Sam', 'Car (statutory formula)', '2025-04-01', '', '', '4000000', '', '200000', '');
  await ok('recordFringeBenefit', 'Benefits AU', 'Actual', 'School fees', 'Sam', 'School fees for dependants', '2025-05-01', '', '1500000', '', '', '', '');
  await ok('recordFringeBenefit', 'Benefits AU', 'Actual', 'Forklift course', 'Sam', 'Compulsory work-related training', '2025-06-01', '', '300000', '', '', '', '');
  await ok('recordFringeBenefit', 'Benefits AU', 'Actual', 'Creche', 'Sam', "Child care on the business's premises", '2025-07-01', '', '900000', '', '', '', '');
  const values = readCsv((await ok('listFringeBenefits', 'Benefits AU', 'Actual', '2026-03-31')).slice(3));
  assert.deepEqual(values.map((v) => [v.description, v.value]), [['Creche', '0'], ['Forklift course', '0'], ["Sam's car", '600000'], ['School fees', '1500000']]);
  const ret = readCsv((await ok('getFbtReturn', 'Benefits AU', 'Actual', '2026-03-31')).slice(3));
  const line = (l: string) => ret.find((r) => r.line === l)?.amount;
  assert.equal(ret[0].line, 'FBT year 2025-04-01 to 2026-03-31');
  assert.equal(line('Type 1 taxable value'), '600000');
  assert.equal(line('Type 2 taxable value'), '1500000');
  assert.equal(line('Grossed up'), String(1248120 + 2830200));
  assert.equal(line('Fringe benefits tax'), '1916810');
  assert.equal(line('Reportable: Sam'), '3962280');
  assert.equal(await ok('lodgeFbtReturn', 'Benefits AU', 'Actual', '2026-03-31').then((b) => b.split(',')[2]), '1916810');
  assert.equal(Number(splitCsvLine(await ok('getAccountBalance', 'Benefits AU', 'Actual', 'FBT Payable', ''))[1]), -1916810);
  assert.equal((await call(token, 'lodgeFbtReturn', 'Benefits AU', 'Actual', '2026-03-31')).status, 400);
  // The next FBT year has nothing yet.
  assert.equal(readCsv((await ok('getFbtReturn', 'Benefits AU', 'Actual', '2027-03-31')).slice(3)).find((r) => r.line === 'Fringe benefits tax')?.amount, '0');
});

test('a recording replayed into a new database makes the same ledger', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'startRecording')).body, 'ok,true');
  // What changes something is recorded; a read, a refusal and recording itself are not.
  assert.equal((await call(token, 'createBusiness', 'Rain', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'switchSession', 'Rain', 'Actual')).body, 'ok');
  assert.equal((await call(token, 'createUncategorizedItem', '', 'Rain')).body, 'ok');
  assert.equal((await call(token, 'cashPurchaseSimple', '', '', 'Rain', '50', '100', '')).body, 'ok');
  assert.equal((await call(token, 'getAccounts')).status, 200);
  assert.equal((await call(token, 'cashSaleSimple', '', '', 'Rain', '999', '200', '')).status, 400);
  assert.equal((await call(token, 'cashSaleSimple', '', '', 'Rain', '40', '200', '')).body, 'ok');
  // A call that takes lines is recorded with them.
  const rent = await callCore(['createRecurringJournal,,,RENT-1,2026-07-01,monthly,Rent,1', 'Rent,50000,July,', 'Cash and Bank,-50000,July,'].join('\n'), token);
  assert.equal(rent.status, 200, rent.body);
  assert.equal((await call(token, 'getRecordingStatus')).body, 'ok,true');
  assert.equal((await call(token, 'stopRecording')).body, 'ok,false');

  const recording = path.join(recordings, 'admin.recording');
  const { loadSteps } = await import('../scripts/step-runner.ts');
  const steps = loadSteps(recording);
  assert.deepEqual(steps.map((s) => [s.screen_name, s.values[0]]), [
    ['Call', 'createBusiness'], ['Call', 'switchSession'],
    ['Call', 'createUncategorizedItem'], ['Call', 'cashPurchaseSimple'], ['Call', 'cashSaleSimple'], ['Call', 'createRecurringJournal'],
  ]);
  assert.deepEqual(steps[5].lines, [['Rent', '50000', 'July', ''], ['Cash and Bank', '-50000', 'July', '']]);
  // Signed in, the session starts in the Global Business, so a recording
  // started there needs nothing before its first call.
  assert.match(steps[0].comment, /recording commenced .* by admin .*from the API$/);

  // Replayed through the step runner into a backend on a new database.
  const { CoreApiClient, runStepViaFrontendApi } = await import('../scripts/core-api-client.ts');
  const { loadScreens } = await import('../scripts/step-screens.ts');
  const otherFile = path.join(os.tmpdir(), `sql-ledger-ts-replay-${process.pid}.sqlite`);
  const otherPort = await freePort();
  const other = await startErlang(otherPort, otherFile);
  try {
    const api = new CoreApiClient(`http://localhost:${otherPort}`);
    api.token = (await api.must('login', ['admin', 'changeme123'])).row[0];
    const screens = loadScreens();
    for (const step of steps) assert.deepEqual(await runStepViaFrontendApi(step, screens, api), { ok: true }, `${step.values[0]} replayed`);
    await api.must('switchSession', ['Rain', 'Actual']);
    const replayed = (await api.must('getAccounts')).table;
    assert.deepEqual(replayed, readCsv((await call(token, 'getAccounts')).body.slice(3)));
    // The same by name; ids are the database's own, so they differ.
    const byName = (rows: Record<string, string>[]) => rows.map(({ journal_id: _id, ...rest }) => rest);
    assert.deepEqual(byName((await api.must('listRecurringJournals')).table), byName(readCsv((await call(token, 'listRecurringJournals')).body.slice(3))));
    const otherPl = splitCsvLine((await api.must('getProfitAndLoss')).row[0]).map(unescapeAscii);
    assert.deepEqual([otherPl[7], otherPl[8], otherPl[10]], totals((await call(token, 'getProfitAndLoss')).body));
    assert.deepEqual([otherPl[7], otherPl[8], otherPl[10]], ['8000', '54000', '-46000']);
    assert.equal(replayed.find((a) => a.parent === 'Sales Revenue' && a.name === 'Rain')?.balance_minor, '-8000');
  } finally {
    stopErlang(other);
    fs.rmSync(otherFile, { force: true });
  }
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

test('business income tax is by what the business is, as data: a company taxed by its scale with deferred tax on its assets and losses carried forward, a partnership\'s profit shared, a sole trader\'s the owner\'s', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const lines = async (b: string, y: string) => Object.fromEntries((await table('getIncomeTax', b, 'Actual', y)).map((r) => [r.line, Number(r.amount)]));
  const balance = async (b: string, account: string) => Number(splitCsvLine(await ok('getAccountBalance', b, 'Actual', account, ''))[1]);
  // A UK company: £300,000 of sales in the year to 31 March 2025, and tools
  // costing £30,000 written off for tax at once but over three years in the
  // books (£10,000 a year): a profit of £290,000, taxable £270,000 (the
  // books' £10,000 added back, the £30,000 taken off), over £250,000 so all
  // at 25%: £67,500; and deferred tax at 25% on the £20,000 the books carry
  // more than tax.
  await ok('createBusiness', 'Company UK', '2024-25', 'Incorporated Company', 'GBP', '', '');
  await ok('switchSession', 'Company UK', 'Actual');
  assert.ok((await table('listIncomeTaxPrototypes')).some((p) => p.name === 'United Kingdom: Company'));
  assert.equal((await call(token, 'getIncomeTax', 'Company UK', 'Actual', '2025-03-31')).status, 400); // no prototype yet
  assert.equal(await ok('applyIncomeTaxPrototype', 'Company UK', 'United Kingdom: Company'), 'ok,Company');
  await ok('setAssetClass', 'Company UK', 'Tools', 'Straight line', '3', '', '', 'Table', '', '', '100', '', '', '');
  await ok('createProviderSimple', 'Company UK', 'Tool Co', '');
  await ok('createCustomerSimple', 'Company UK', 'Buyer', '');
  await ok('acquireFixedAsset', 'Company UK', 'Actual', 'Lathe', 'Tools', '3000000', '2024-04-01', '', '', 'Tool Co', '');
  await ok('postOnAccountInvoiceSimple', 'AR', 'Company UK', 'Actual', 'S-1', 'Buyer', '2024-06-01', 'Sales', '30000000', '0');
  const uk = await lines('Company UK', '2025-03-31');
  assert.equal(uk['Profit before tax'], 30000000 - 1000000);
  assert.equal(uk['Book less tax value of assets at the end'], 2000000);
  assert.equal(uk['Taxable income'], 27000000);
  assert.equal(uk['Income tax'], 6750000);
  assert.equal(uk['Deferred tax liability'], 500000);
  // The next year, £100,000 of sales less the books' £10,000: the £10,000
  // added back, taxable £100,000, between £50,000 and £250,000 with
  // marginal relief: £9,500 on the first £50,000 and 26.5% on the rest,
  // £22,750.
  await ok('postOnAccountInvoiceSimple', 'AR', 'Company UK', 'Actual', 'S-2', 'Buyer', '2025-06-01', 'Sales', '10000000', '0');
  assert.equal((await lines('Company UK', '2026-03-31'))['Income tax'], 2275000);
  assert.equal(await ok('provideIncomeTax', 'Company UK', 'Actual', '2025-03-31').then((b) => b.split(',')[2]), '6750000');
  assert.equal(await balance('Company UK', 'Income Tax Payable'), -6750000);
  assert.equal(await balance('Company UK', 'Deferred Tax Liability'), -500000);
  // Provided again, the first is reversed, not added to.
  await ok('provideIncomeTax', 'Company UK', 'Actual', '2025-03-31');
  assert.equal(await balance('Company UK', 'Income Tax Payable'), -6750000);
  assert.equal((await lines('Company UK', '2025-03-31'))['Provided'], 1);
  // A loss is carried forward against the next year's profit.
  await ok('createBusiness', 'Loss AU', '2024-25', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', 'Loss AU', 'Actual');
  await ok('applyIncomeTaxPrototype', 'Loss AU', 'Australia: Company (base rate entity)');
  await ok('createProviderSimple', 'Loss AU', 'Landlord', '');
  await ok('createCustomerSimple', 'Loss AU', 'Client', '');
  await ok('postOnAccountInvoiceSimple', 'AP', 'Loss AU', 'Actual', 'R-1', 'Landlord', '2024-08-01', 'Rent', '4000000', '0');
  await ok('provideIncomeTax', 'Loss AU', 'Actual', '2025-06-30');
  await ok('postOnAccountInvoiceSimple', 'AR', 'Loss AU', 'Actual', 'S-1', 'Client', '2025-08-01', 'Sales', '10000000', '0');
  const au = await lines('Loss AU', '2026-06-30');
  assert.equal(au['Losses brought forward'], 4000000);
  assert.equal(au['Income tax'], 1500000);
  // A partnership's profit shared 60:40 among the partners' current
  // accounts; a sole trader's to the owner.
  await ok('Create Business', 'Two Partners', '2024-25', 'Partnership', '', 'Alex|Blair', '2024-07-01', '', 'AUD');
  await ok('switchSession', 'Two Partners', 'Actual');
  await ok('applyIncomeTaxPrototype', 'Two Partners', 'Partnership: to the partners');
  assert.deepEqual((await table('listProfitShares', 'Two Partners')).map((s) => [s.partner, s.percent]), [['Alex', '50'], ['Blair', '50']]);
  await ok('setProfitShare', 'Two Partners', 'Alex', '60');
  await ok('setProfitShare', 'Two Partners', 'Blair', '40');
  assert.equal((await call(token, 'setProfitShare', 'Two Partners', 'Casey', '10')).status, 400);
  await ok('createCustomerSimple', 'Two Partners', 'Client', '');
  await ok('postOnAccountInvoiceSimple', 'AR', 'Two Partners', 'Actual', 'S-1', 'Client', '2024-08-01', 'Sales', '5000000', '0');
  await ok('provideIncomeTax', 'Two Partners', 'Actual', '2025-06-30');
  assert.equal(await balance('Two Partners', 'Alex Current Account'), -3000000);
  assert.equal(await balance('Two Partners', 'Blair Current Account'), -2000000);
  await ok('Create Business', 'Solo', '2024-25', 'Sole Trader', '', '', '2024-07-01', '', 'AUD');
  await ok('switchSession', 'Solo', 'Actual');
  await ok('applyIncomeTaxPrototype', 'Solo', 'Sole trader: to the owner');
  await ok('createCustomerSimple', 'Solo', 'Client', '');
  await ok('postOnAccountInvoiceSimple', 'AR', 'Solo', 'Actual', 'S-1', 'Client', '2024-08-01', 'Sales', '1000000', '0');
  await ok('provideIncomeTax', 'Solo', 'Actual', '2025-06-30');
  assert.equal(await balance('Solo', "Owner's Capital"), -1000000);
  // Closed books are not provided for again.
  await ok('closeBooks', 'Solo', 'Actual', '2025-06-30', 'Retained Earnings');
  assert.equal((await call(token, 'provideIncomeTax', 'Solo', 'Actual', '2025-06-30')).status, 400);
});

test('credit limits, reminders, the cash position and forecast, stock-out risk, the period lock, quotations, invoice PDFs, customer self-registration and sign-in and a preferred word each give their figures', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const refused = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 400, `${args[0]} should be refused: ${r.body}`); return r.body; };
  const B = 'Gaps Co';
  await ok('createBusiness', B, '2025-26', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  // A customer over its credit limit: $800 owed against $500.
  await ok('createCustomerSimple', B, 'Slow Payer', '');
  await ok('setContact', 'Slow Payer', B, '', '', '', '', '', '', '', '', '30', '50000', '', '', '');
  await ok('postOnAccountInvoiceSimple', 'AR', B, 'Actual', 'INV-1', 'Slow Payer', '2025-08-01', 'Work', '80000', '0');
  assert.equal(await ok('getCreditStatus', 'Slow Payer'), 'ok,80000,50000,true,-30000');
  // Reminders: overdue on 1 December, the level rises to 3 and no further, and resets.
  const due = await table('getReminderCandidates', B, 'Actual', '2025-12-01');
  assert.deepEqual(due.map((r) => [r.counterparty, r.next_level, r.outstanding_minor, r.oldest_days_overdue]), [['Slow Payer', '1', '80000', '92']]);
  for (const level of ['1', '2', '3', '3']) assert.equal(await ok('sendReminder', 'Slow Payer'), `ok,${level}`);
  await ok('resetReminder', 'Slow Payer');
  assert.equal((await table('getReminderCandidates', B, 'Actual', '2025-12-01'))[0].next_level, '1');
  // The cash position and forecast: Cash and Bank registered with a $1,000 overdraft.
  await ok('registerBankAccount', 'Cash and Bank', B, '', '100000');
  assert.deepEqual(await table('getCashPosition', B, 'Actual'), [{ currency: 'AUD', total_balance_minor: '0', total_overdraft_limit_minor: '100000', headroom_minor: '100000' }]);
  const forecast = splitCsvLine(await ok('getCashFlowForecast', B, 'Actual', '2025-08-15', '60'));
  assert.deepEqual([forecast[1], forecast[2], forecast[3], forecast[4], forecast[6]], ['2025-08-15', '2025-10-14', '0', '100000', '80000']);
  assert.match(forecast[5], /2025-08-31,INV-1/); // the invoice comes in on its due date
  // Stock-out risk: 30 of 100 sold today is 15 a day over a two-day window; 70 last 4.7 days, less than the source's 10-day lead time.
  await ok('createLocation', 'Shop', B, '', 'Australia/Brisbane');
  await ok('createUncategorizedItem', B, 'Widget');
  await ok('createProviderSimple', B, 'Widget Co', '');
  await ok('addOrUpdateItemSource', 'Widget', '', 'Widget Co', '', '', '500', '', '', 'true', '', '10');
  await ok('cashPurchaseSimple', B, 'Shop', 'Widget', '100', '500', 'Actual');
  await ok('cashSaleSimple', B, 'Shop', 'Widget', '30', '900', 'Actual');
  const risk = await table('getStockOutRiskReport', '2');
  assert.deepEqual(risk.map((r) => [r.item, r.location, r.quantity_on_hand, r.shortest_lead_time_days, r.at_risk]), [['Widget', 'Shop', '70', '10', 'true']]);
  // The period lock refuses a posting on or before its date until reopened.
  await ok('closePeriod', B, 'Actual', '2025-08-31');
  assert.equal(splitCsvLine(await ok('getPeriodStatus', B, 'Actual'))[1], '2025-08-31');
  assert.match(await refused('postOnAccountInvoiceSimple', 'AR', B, 'Actual', 'INV-2', 'Slow Payer', '2025-08-15', 'Work', '1000', '0'), /locked through 2025-08-31/);
  await ok('reopenPeriod', B, 'Actual');
  await ok('postOnAccountInvoiceSimple', 'AR', B, 'Actual', 'INV-2', 'Slow Payer', '2025-08-15', 'Work', '1000', '0');
  // A quotation sent then rejected; one accepted cannot be rejected.
  await ok('createQuotation', 'Q-1', B, 'Actual', 'Slow Payer', 'Widget', '2', '500', 'Shop', '2025-09-01', 'Two widgets', '2025-09-30');
  await ok('markQuotationSent', 'Q-1');
  assert.equal((await table('listQuotations', B, 'Actual', 'AR'))[0].status, 'sent');
  await ok('rejectQuotation', 'Q-1');
  assert.equal((await table('listQuotations', B, 'Actual', 'AR'))[0].status, 'rejected');
  await ok('createQuotation', 'Q-2', B, 'Actual', 'Slow Payer', 'Widget', '1', '500', 'Shop', '2025-09-01', 'One widget', '2025-09-30');
  await ok('acceptQuotation', 'Q-2');
  assert.match(await refused('rejectQuotation', 'Q-2'), /already been accepted/);
  // A posted invoice as a PDF.
  const pdf = splitCsvLine(await ok('exportInvoicePdf', 'INV-1', 'Slow Payer', '2025-08-01', B, 'Actual', 'INV-1'))[1];
  assert.ok(Buffer.from(pdf, 'base64').toString('latin1').startsWith('%PDF-1.4'));
  // A customer registers at the terminal with no one signed in; staff approve once.
  const registered = await call(undefined, 'registerCustomer', 'Walk In', 'walk.in@example.com', '', '', '', '', '', '', '', '', 'secret123', 'CARD-1');
  assert.equal(registered.body, 'ok,pending');
  assert.deepEqual((await table('listPendingCustomers')).map((c) => c.name), ['Walk In']);
  // Signing in at the terminal tells them where their registration stands;
  // a wrong name or password is refused the same way.
  assert.equal((await call(undefined, 'authenticateCustomer', 'Walk In', 'secret123')).body, 'ok,pending');
  assert.deepEqual(await call(undefined, 'authenticateCustomer', 'Walk In', 'wrong'), { status: 400, body: 'error,Incorrect name or password.' });
  assert.deepEqual(await call(undefined, 'authenticateCustomer', 'Nobody', 'secret123'), { status: 400, body: 'error,Incorrect name or password.' });
  await ok('verifyCustomer', 'Walk In', 'true');
  assert.equal((await call(undefined, 'authenticateCustomer', 'Walk In', 'secret123')).body, 'ok,active');
  assert.deepEqual(await table('listPendingCustomers'), []);
  assert.match(await refused('verifyCustomer', 'Walk In', 'true'), /not awaiting verification/);
  // A concept with alternate words shows the one the business prefers, until it clears its preference.
  const concepts = await table('getConceptsWithAlternates');
  assert.deepEqual(concepts.map((c) => [c.headerAccountName, c.alternates]), [['Customer', 'Customer,Client'], ['Provider', 'Provider,Vendor,Supplier']]);
  const shown = async () => Object.fromEntries((await table('getLocalizedText', 'English', B)).map((r) => [r.entity, r.text]));
  await ok('setVocabularyPreference', 'Provider', 'business', '0', 'Supplier');
  assert.equal((await shown()).Provider, 'Supplier');
  await ok('deleteVocabularyPreference', 'Provider', 'business', '0');
  assert.notEqual((await shown()).Provider, 'Supplier');
});

test('invoices are posted, paid and discarded by id, orders are received and dispatched against, a stock take is completed, and tax rates, pay items, words, user settings, locations, items, managers and phones are kept', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const refused = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 400, `${args[0]} should be refused: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][]) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  const balance = async (account: string) => Number(splitCsvLine(await ok('getAccountBalance', B, 'Actual', account, ''))[1]);
  const B = 'Kept Co';
  await ok('createBusiness', B, '2025-26', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createCustomerSimple', B, 'Buyer', '');
  await ok('createProviderSimple', B, 'Seller', '');
  await ok('createLocation', 'Store', B, '', 'Australia/Brisbane');
  await ok('createUncategorizedItem', B, 'Bolt');
  // An invoice written as a draft cannot be paid; posted with no account
  // given, it goes to Sales Revenue, owed by the customer; $200 of its $500 paid leaves $300.
  const id = splitCsvLine(await withLines(['createInvoice', 'AR', B, 'Actual', 'MAN-1', 'Buyer', '2025-08-01', 'Consulting', ''], [['Advice', '', '', '50000', '0', '', '']]))[1];
  assert.match(await refused('allocatePaymentToInvoice', id, 'PAY-1', '20000', '2025-08-10', ''), /not posted/);
  await ok('postInvoiceById', id, '', '', '');
  assert.equal(await balance('Buyer'), 50000);
  await ok('allocatePaymentToInvoice', id, 'PAY-1', '20000', '2025-08-10', '');
  assert.equal(await ok('getInvoiceOutstanding', id), 'ok,30000');
  assert.match(await refused('allocatePaymentToInvoice', id, 'PAY-2', '40000', '2025-08-11', ''), /More than MAN-1 has outstanding/);
  assert.match(await refused('discardDraftInvoice', id), /posted|draft/i);
  const draft = splitCsvLine(await withLines(['createInvoice', 'AR', B, 'Actual', 'MAN-2', 'Buyer', '2025-08-01', 'Draft', ''], [['Draft work', '', '', '1000', '0', '', '']]))[1];
  await ok('discardDraftInvoice', draft);
  // A purchase order of 10 bolts for $10, 6 received for $6: 4 left on it; 4 of them sold against a sales order.
  await ok('placePurchaseOrder', B, 'Actual', 'PO-1', 'Seller', 'Bolt', '10', '100', 'Store', '2025-08-02', 'Bolts');
  assert.equal(await ok('getOrderStatus', 'PO-1'), 'ok,10,1000');
  await ok('receiveOrder', B, 'Actual', 'REC-1', 'PO-1', 'Seller', 'Bolt', 'Store', '6', '600', '0', '2025-08-03');
  assert.equal(await ok('getOrderStatus', 'PO-1'), 'ok,4,400');
  await ok('placeSalesOrder', B, 'Actual', 'SO-1', 'Buyer', 'Bolt', '4', '250', 'Store', '2025-08-04', 'Bolts');
  await ok('dispatchOrder', B, 'Actual', 'DIS-1', 'SO-1', 'Buyer', 'Bolt', 'Store', '4', '250', '0', '2025-08-05');
  assert.equal(await ok('getOrderStatus', 'SO-1'), 'ok,0,0');
  // A stock take expecting 2 bolts counts 1: one written off at its $1 cost.
  const take = splitCsvLine(await ok('createStockTake', 'Store', '2025-08-06', B))[1];
  assert.match(await ok('getStockTake', take), /Bolt,/);
  await ok('recordStockTakeCount', take, 'Bolt', '1');
  await withLines(['completeStockTake', take, B, 'Actual', '', '', ''], []);
  assert.match(await ok('getStockTake', take), /completed.*Bolt,,2,1/);
  // Inventory keeps one bolt at $1; Write-offs the other; the books balance at $516.
  assert.match(await ok('getTrialBalance', B, 'Actual', '', ''), /Bolt,,100,0,,false.*51600,51600,true/);
  // A tax rate and a pay item are removed and no longer listed.
  await ok('setTaxRate', B, 'Levy', '250', 'Local');
  assert.deepEqual((await table('listTaxRates', B)).map((r) => [r.name, r.rate, r.account]), [['Levy', '250', 'Levy Payable']]);
  await ok('removeTaxRate', B, 'Levy');
  assert.deepEqual(await table('listTaxRates', B), []);
  await ok('setPayItem', B, 'Union fee', 'Withholding', '1', '', '', '', '', '', '', '');
  await ok('removePayItem', B, 'Union fee');
  assert.deepEqual(await table('listPayItems', B), []);
  // A word still translated cannot be retired; the languages keep their defaults and directions.
  assert.equal(await ok('getDefaultLanguage'), 'ok,English');
  assert.equal(await ok('getLanguageDirection', 'Hebrew'), 'ok,RTL');
  await ok('setTranslation', 'Zebra crossing', 'German', 'Zebrastreifen');
  assert.match(await refused('deleteVocabularyWord', 'Zebra crossing'), /still translated/);
  // The user's own settings.
  await ok('setOwnPageSize', '25');
  await ok('setOwnNumberFormat', '1.234,56');
  await ok('setOwnDateFormat', 'DD/MM/YYYY');
  assert.deepEqual(splitCsvLine(await ok('getMe')).slice(2), ['admin', 'Administrator', '25', '1.234,56', 'DD/MM/YYYY']);
  // A location with stock cannot be deleted, an empty one can; an item's details are kept.
  assert.equal(await ok('getLocationByName', 'Store'), 'ok,Store,Australia/Brisbane,false');
  assert.match(await refused('deleteLocation', 'Store', B), /stock or postings/);
  await ok('createLocation', 'Empty', B, '', 'Australia/Brisbane');
  await ok('deleteLocation', 'Empty', B);
  await ok('setItem', 'Bolt', 'M6 bolt', 'each', '9300000000001');
  assert.deepEqual(splitCsvLine(await ok('getItem', 'Bolt')).slice(2, 5), ['M6 bolt', 'each', '9300000000001']);
  // An employee's manager set and cleared; a customer's phone kept and removed.
  await ok('createEmployeeAt', B, 'Boss', 'Store');
  await ok('createEmployeeAt', B, 'Worker', 'Store');
  await ok('setEmployeeManager', 'Worker', 'Boss');
  assert.deepEqual((await table('getOrgChartStructure', B)).map((e) => [e.employeeName, e.managerName]), [['Boss', ''], ['Worker', 'Boss']]);
  await ok('deleteEmployeeManager', 'Worker');
  assert.deepEqual((await table('getOrgChartStructure', B)).map((e) => e.managerName), ['', '']);
  await ok('setTypedPhone', 'Buyer', 'Mobile', '0400 000 000', B);
  assert.deepEqual((await table('getTypedPhones', 'Buyer')).map((p) => [p.phone_type, p.phone]), [['Mobile', '0400 000 000']]);
  await ok('deleteTypedPhone', 'Buyer', 'Mobile');
  assert.deepEqual(await table('getTypedPhones', 'Buyer'), []);
});

test('currencies are bought, sold and translated, banks and locations set up, tax authorities and return boxes kept, users, languages, hierarchies, contact people, item sources, journals, staged entries, entities, the till and the project clock each do what they say', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const table = async (...args: string[]) => readCsv((await ok(...args)).slice(3));
  const refused = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 400, `${args[0]} should be refused: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][]) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  const B = 'Setup Co';
  await ok('createBusiness', B, '2025-26', 'Pty Ltd Company', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  // US$100 bought for A$150, US$40 of it sold for A$64: cost A$60, a A$4 gain.
  await ok('addBusinessCurrency', B, 'USD');
  await ok('setCurrencyExchangeRate', B, 'USD', 'AUD', '15000', '15500');
  assert.equal(await ok('buyCurrency', B, 'Actual', 'USD', '10000', '15000', '2025-08-01'), 'ok,FX-BUY-USD-2025-08-01');
  assert.equal(await ok('sellCurrency', B, 'Actual', 'USD', '4000', '6400', '2025-09-01'), 'ok,FX-SELL-USD-2025-09-01,6000,400');
  // At the year end the US$60 held, which cost A$90, is stated at the A$1.55 sell rate: A$93, the A$3 difference to the reserve.
  assert.match(await ok('previewTranslation', B, 'Actual', '2026-06-30'), /Foreign Net Assets \(USD\),9300.*Foreign Currency Translation Reserve,-300/);
  assert.equal(await ok('translateToReportingCurrency', B, 'Actual', '2026-06-30'), 'ok,TRANSLATE-Actual-2026-06-30-1');
  // A nominated bank's accounts per currency; a bank account registered and unregistered.
  await ok('nominateBankAccount', B, 'Westpac', '032-000', '123456');
  await ok('buildBankCurrencyStructure', B, 'Cash at Bank', 'asset', '"Westpac,AUD","Westpac,USD"', 'AUD');
  assert.match(await ok('getEntityTree', B), /Westpac \(USD\),\d+,,,0,USD/); // under Cash at Bank, in US dollars
  await ok('registerBankAccount', 'Cash and Bank', B, '', '0');
  await ok('unregisterBankAccount', 'Cash and Bank');
  assert.deepEqual(await table('getCashPosition', B, 'Actual'), []);
  // A location's details, further currency and open hours.
  await ok('createLocation', 'Depot', B, '', 'Australia/Brisbane');
  await ok('saveLocation', 'Depot', B, 'true', 'Australia/Perth');
  assert.equal(await ok('getLocationByName', 'Depot'), 'ok,Depot,Australia/Perth,true');
  await ok('nominateLocationCurrency', 'Depot', 'USD');
  assert.equal(await ok('getLocationCurrencies', 'Depot'), 'ok,USD');
  await withLines(['setLocationOpenHours', 'Depot'], [['Monday', '08:00', '17:00']]);
  assert.deepEqual((await table('getLocationOpenHours', 'Depot')).map((h) => [h.day, h.opens_at, h.closes_at]), [['Monday', '08:00', '17:00']]);
  // A jurisdiction's authority and a further return box.
  await ok('createProviderSimple', B, 'ATO', '');
  await ok('applyTaxPrototype', B, 'Australia: GST');
  await ok('setTaxAuthority', B, 'Australia', 'ATO');
  await ok('setTaxReturnBox', B, 'Australia', 'X1', 'Extra box', 'Sales.tax', '99');
  assert.deepEqual((await table('listTaxJurisdictions', B)).map((j) => [j.name, j.authority, j.boxes]), [['Australia', 'ATO', '10']]);
  // A hierarchy value given and taken back; a hierarchy deleted.
  await ok('createHierarchy', B, 'Region', 'Locations');
  await ok('createHierarchyValueSimple', B, 'Region', 'North');
  assert.equal(await ok('setHierarchyTag', 'Depot', 'Region', 'North'), 'ok,Depot,Region,North');
  await ok('deleteHierarchyTag', 'Depot', 'Region');
  assert.match(await refused('deleteHierarchy', B, 'Region'), /still has values/);
  await ok('deleteHierarchyValue', B, 'Region', 'North');
  await ok('deleteHierarchy', B, 'Region');
  // A contact person, an item source and a bill of materials line, each kept and removed.
  await ok('createCustomerSimple', B, 'Client A', '');
  await ok('setTypedContactPerson', 'Client A', 'Credit Manager', 'Pat', '07 3000 0000', 'pat@example.com');
  assert.deepEqual((await table('getTypedContactPersons', 'Client A')).map((p) => [p.contact_type, p.name, p.email]), [['Credit Manager', 'Pat', 'pat@example.com']]);
  await ok('deleteTypedContactPerson', 'Client A', 'Credit Manager');
  assert.deepEqual(await table('getTypedContactPersons', 'Client A'), []);
  await ok('createUncategorizedItem', B, 'Glass');
  await ok('createUncategorizedItem', B, 'Frame');
  await ok('createProviderSimple', B, 'Glazier', '');
  await ok('addOrUpdateItemSource', 'Glass', '', 'Glazier', '', '', '500', '', '', 'true', '', '');
  await ok('deleteItemSource', (await table('listItemSources', 'Glass'))[0].id);
  assert.deepEqual(await table('listItemSources', 'Glass'), []);
  await ok('setBomComponent', 'Frame', B, 'Glass', '2', 'each');
  await ok('deleteBomComponent', 'Frame', 'Glass');
  // A request for quotation to a provider is a draft.
  await ok('createRfq', 'RFQ-1', B, 'Actual', 'Glazier', 'Glass', '10', '450', 'Depot', '2025-08-01', 'Glass quote', '2025-08-31');
  assert.deepEqual((await table('listQuotations', B, 'Actual', 'AP')).map((q) => [q.reference, q.status, q.vendor]), [['RFQ-1', 'draft', 'Glazier']]);
  // Users: roles, activity and passwords.
  const made = splitCsvLine(await ok('createUser', 'setup.clerk', 'password123', 'Bookkeeper'));
  const uid = made[1];
  await ok('setUserRolesApi', uid, 'Accountant');
  await ok('setUserActiveApi', uid, 'false');
  await ok('changeUserPassword', uid, 'another123');
  assert.deepEqual((await table('getUsers')).filter((u) => u.username === 'setup.clerk').map((u) => [u.active, u.roles]), [['false', 'Accountant']]);
  await ok('setUserRoleInBusiness', B, 'setup.clerk', 'Bookkeeper');
  await ok('unsetUserRoleInBusiness', B, 'setup.clerk', 'Bookkeeper');
  assert.match(await refused('changeOwnPassword', 'wrong-one', 'newpassword1'), /current password is wrong/);
  // A language's direction and the default language.
  await ok('setLanguageDirection', 'Danish', 'RTL');
  assert.equal(await ok('getLanguageDirection', 'Danish'), 'ok,RTL');
  await ok('setLanguageDirection', 'Danish', 'LTR');
  await ok('setDefaultLanguage', 'German');
  assert.equal(await ok('getDefaultLanguage'), 'ok,German');
  await ok('setDefaultLanguage', 'English');
  // The setup questions' answers are kept with the business.
  await ok('saveBusinessTypeAnswers', B, '"Sells online,Yes"');
  assert.match(await ok('getBusinessConfigurationReport', B), /Sells online/);
  // An on-account sale with lines; an entry reversed; a staged entry discarded.
  await ok('createCustomerSimple', B, 'Payer', '');
  await withLines(['postOnAccountInvoice', 'AR', B, 'Actual', 'OA-1', 'Payer', '2025-08-01', 'Work', 'Depot', '', ''], [['Advice', '', '', '10000', '0', '', '']]);
  assert.equal(splitCsvLine(await ok('getAccountBalance', B, 'Actual', 'Payer', ''))[1], '10000');
  const entry = (await table('listJournalEntries', B, 'Actual', '50', '0')).find((e) => e.description === 'OA-1')!;
  assert.ok(entry);
  await ok('reverseJournalEntry', B, 'Actual', entry.journal_id, '2025-08-01', '2025-08-02');
  assert.equal(splitCsvLine(await ok('getAccountBalance', B, 'Actual', 'Payer', ''))[1], '0');
  await ok('stageJournalLine', 'ST-1', B, 'Actual', 'Cash and Bank', '500');
  await ok('stageJournalLine', 'ST-1', B, 'Actual', 'Sales Revenue', '-500');
  // A staged entry's lines, one taken out; taking it out again is refused.
  assert.deepEqual((await table('getStagedLines', 'ST-1', B, 'Actual')).map((l) => [l.account, l.amount_minor]), [['Cash and Bank', '500'], ['Sales Revenue', '-500']]);
  await ok('removeStagedLine', 'ST-1', B, 'Actual', 'Sales Revenue');
  assert.deepEqual((await table('getStagedLines', 'ST-1', B, 'Actual')).map((l) => l.account), ['Cash and Bank']);
  assert.equal((await call(token, 'removeStagedLine', 'ST-1', B, 'Actual', 'Sales Revenue')).status, 404);
  await ok('discardStagedEntry', 'ST-1', B, 'Actual');
  assert.equal((await call(token, 'getStagedLines', 'ST-1', B, 'Actual')).status, 404);
  assert.deepEqual(await table('listStagedEntries', B, 'Actual'), []);
  // Entities made, renamed and superseded in the editor.
  const note = splitCsvLine(await ok('createEntity', 'Scratch Note', B, '', '', ''));
  assert.equal(note[2], 'Scratch Note');
  assert.equal(splitCsvLine(await ok('renameEntity', note[1], 'Scratch Pad'))[2], 'Scratch Pad');
  assert.equal(splitCsvLine(await ok('supersedeEntity', note[1], 'Notebook', '', '', ''))[2], 'Notebook');
  // The note's history: what was said about it, by whom and when (a
  // rename made a new note and retired this one).
  const history = await table('getEntityHistory', note[1]);
  assert.deepEqual(history.map((h) => [h.by, h.what, h.value]), [['admin', 'Name', 'Scratch Note (under Setup Co)'], ['admin', 'Retired', 'yes']]);
  assert.match(history[0].at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.equal((await call(token, 'getEntityHistory', 'not-an-id')).status, 400);
  await ok('renameEntitySimple', B, 'Depot', 'Main Depot', '');
  // A till sale, and an employee clocked on to a project account and off again.
  await ok('createPosTerminalSimple', B, 'Main Depot', 'Till 1', '');
  await ok('cashPurchaseSimple', B, 'Main Depot', 'Glass', '5', '500', 'Actual');
  await ok('posSaleInLedgerSimple', B, 'Main Depot', 'Actual', 'Glass', '2', '900');
  await ok('createEmployeeAt', B, 'Jordan', 'Main Depot');
  assert.match(await refused('clockInToProject', 'Jordan', 'Wages', B, 'Actual'), /no hourly wage/);
  await ok('setEmployeeWageSimple', 'Jordan', '4000');
  await ok('clockInToProject', 'Jordan', 'Wages', B, 'Actual');
  assert.notEqual(await ok('getOpenProjectClock', 'Jordan'), 'ok,');
  await ok('clockOutOfProject', 'Jordan', B, 'Actual');
  assert.equal(await ok('getOpenProjectClock', 'Jordan'), 'ok,');
});

test('a profit center is a line of the business at every location, reported on top of the accounts of its items: they stay one per location and item, an item moving to another takes its whole history with it, and each closes to its own retained earnings', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  await ok('createBusiness', 'Bar', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Bar', 'Actual');
  await ok('createAndConfigureLocation', '', 'Store');
  await ok('createUncategorizedItem', '', 'Cola');
  await ok('createUncategorizedItem', '', 'Lager');
  await ok('createHierarchy', '', 'Category', 'Items');
  await ok('createHierarchyValue', '', 'Category', 'Soft Drinks');
  await ok('createHierarchyValue', '', 'Category', 'Liquor');
  await ok('setHierarchyTag', 'Cola', 'Category', 'Soft Drinks');
  await ok('setHierarchyTag', 'Lager', 'Category', 'Liquor');
  assert.equal(await ok('getProfitCenters', ''), 'ok\nid,name,category,items\n');
  assert.match(await ok('createProfitCenter', '', 'Soft Drinks'), /^ok,\d+,Soft Drinks$/);
  assert.deepEqual(await call(token, 'createProfitCenter', '', 'Soft Drinks'), { status: 400, body: 'error,"There is already a profit center named ""Soft Drinks""."' });
  assert.deepEqual(await call(token, 'createProfitCenter', '', ' '), { status: 400, body: 'error,Name the profit center.' });
  await ok('createProfitCenter', '', 'Liquor');
  // Each stands for a category of items, at every location.
  await ok('setProfitCenterCategory', '', 'Soft Drinks', 'Category', 'Soft Drinks');
  await ok('setProfitCenterCategory', '', 'Liquor', 'Category', 'Liquor');
  assert.equal((await call(token, 'setProfitCenterCategory', '', 'Liquor', 'Category', 'Nothing')).status, 404);
  assert.equal((await call(token, 'setItemProfitCenter', '', 'Cola', 'Nowhere')).status, 404);
  assert.match(await ok('getProfitCenters', ''), /^ok\nid,name,category,items\n\d+,Soft Drinks,Category: Soft Drinks,\n\d+,Liquor,Category: Liquor,\n$/);

  await ok('cashPurchaseSimple', '', 'Store', 'Cola', '10', '100', '');
  await ok('cashPurchaseSimple', '', 'Store', 'Lager', '10', '300', '');
  await ok('cashSaleSimple', '', 'Store', 'Cola', '4', '200', '');
  await ok('cashSaleSimple', '', 'Store', 'Lager', '2', '500', '');
  let tb = await ok('getTrialBalance');
  for (const line of [/,Cola,,600,0,/, /,Lager,,2400,0,/,
                      /,Cola,,0,800,/, /,Lager,,600,0,/]) assert.match(tb, line);
  // The accounts are a location and an item: no profit center in the chart.
  assert.doesNotMatch(tb, /Soft Drinks|Liquor|at Store/);
  assert.equal(readCsv((await ok('getAccounts')).slice(3)).filter((a) => /Soft Drinks|Liquor/.test(a.path)).length, 0);
  // Reported on top: by Profit Center, Soft Drinks made $4 and Liquor $4.
  assert.match(await ok('getAxisValues', '', ''), /Profit Center,Soft Drinks,account\nProfit Center,Liquor,account\n/);
  const today = new Date().toISOString().slice(0, 10);
  assert.match(await ok('previewCloseBooks', '', '', today, 'Retained Earnings'), /Retained Earnings \(Liquor\),,-400"",""Retained Earnings \(Soft Drinks\),,-400"""/);

  // Lager named to Soft Drinks: nothing is posted, and its whole history
  // is reported there; the next one sold costs $3, as bought.
  await ok('setItemProfitCenter', '', 'Lager', 'Soft Drinks');
  assert.match(await ok('getProfitCenters', ''), /Soft Drinks,Category: Soft Drinks,Lager\n/);
  assert.doesNotMatch(await ok('listJournalEntries', '', ''), /PC-MOVE/);
  await ok('cashSaleSimple', '', 'Store', 'Lager', '1', '500', '');
  assert.match(await ok('getTrialBalance'), /,Lager,,900,0,/);
  assert.equal(await ok('closeBooks', '', '', today, 'Retained Earnings'), `ok,CLOSE-${today},1000,4,,"""Soft Drinks,1000"""`);
  assert.match(await ok('getTrialBalance'), /Retained Earnings \(Soft Drinks\),,0,1000,/);
});
test('a proposal\'s lines are added to and changed after it is made, its order following its total, and accepting it invoices the total and releases the whole order', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'createBusiness', 'Builder', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'switchSession', 'Builder', 'Actual')).body, 'ok');
  assert.equal((await call(token, 'createCustomerSimple', '', 'Oak St Trust', 'Customer')).body, 'ok');
  assert.equal((await call(token, 'createUncategorizedItem', '', 'House Contract')).body, 'ok');
  assert.equal((await call(token, 'createPrototypeSimple', 'Cabin', '')).body, 'ok');
  assert.equal((await call(token, 'addPrototypeLineSimple', 'Cabin', '', 'Material', 'Footings', '1', 'lot', '400000', '', '')).body, 'ok');
  assert.equal((await call(token, 'instantiateProjectProposalSimple', 'Cabin', 'PROP-1', 'Oak St Trust', '', '', 'House Contract', '2027-01-02', '2027-03-15')).body, 'ok');
  const header = 'ok\ncomponent,kind,quantity,unit,price_minor,duration_hours,scheduled_start,scheduled_end\n';
  assert.equal((await call(token, 'getQuotationLines', 'PROP-1')).body, `${header}Footings,Material,1,lot,400000,,,\n`);

  // A line added, then one changed: the order moves by each change.
  assert.equal((await call(token, 'addQuotationLine', 'PROP-1', 'Labour', 'Morgan Lee', '1', 'contract', '250000', '40', '2027-02-01')).body, 'ok');
  assert.equal((await call(token, 'getQuotationLines', 'PROP-1')).body, `${header}Footings,Material,1,lot,400000,,,\nMorgan Lee,Labour,1,contract,250000,40,2027-02-01,\n`);
  assert.equal((await call(token, 'addQuotationLine', 'PROP-1', 'Material', 'Footings', '1', 'lot', '450000', '', '')).status, 200);
  assert.equal((await call(token, 'getQuotationLines', 'PROP-1')).body, `${header}Footings,Material,1,lot,450000,,,\nMorgan Lee,Labour,1,contract,250000,40,2027-02-01,\n`);
  assert.deepEqual(await call(token, 'addQuotationLine', 'PROP-1', 'Rubbish', 'X', '1', 'lot', '1', '', ''), { status: 400, body: 'error,"A line is Material, Labour or Plant."' });
  assert.deepEqual(await call(token, 'addQuotationLine', 'NOPE', 'Material', 'X', '1', 'lot', '1', '', ''), { status: 404, body: 'error,"No proposal named ""NOPE""."' });
  const entries = (await call(token, 'listJournalEntries', '', '')).body;
  assert.match(entries, /,2027-01-02,SAL-\d{3} \d{3} \d{3},PROP-1-CHANGE,Builder,Actual,once,,250000,250000,/);
  assert.match(entries, /,2027-01-02,SAL-\d{3} \d{3} \d{3},PROP-1-CHANGE-2,Builder,Actual,once,,50000,50000,/);

  // Accepted: the client owes the new total, $7,000, and the order made
  // and its two changes are all released; its lines no longer change.
  assert.equal((await call(token, 'acceptProjectProposalSimple', 'PROP-1', '', '')).body, 'ok');
  assert.match((await call(token, 'listJournalEntries', '', '')).body, /,SAL-\d{3} \d{3} \d{3},PROP-1-ACCEPTED,Builder,Actual,once,,1400001,1400001,/);
  assert.match((await call(token, 'getAccounts', '', '')).body, /\nOak St Trust,Asset,Accounts Receivable,false,true,,700000,/);
  assert.deepEqual(await call(token, 'addQuotationLine', 'PROP-1', 'Material', 'Roof', '1', 'lot', '1', '', ''), { status: 400, body: 'error,"""PROP-1"" is accepted: its lines cannot change."' });
});

test('the menu is the business\'s and the user\'s own: an item renamed, hidden or moved up, and put back, nothing removed', async () => {
  const token = await signIn();
  assert.equal((await call(token, 'createBusiness', 'Menu Shop', '2026-27', 'sole trader', 'AUD', '', '')).status, 200);
  assert.equal((await call(token, 'switchSession', 'Menu Shop', 'Actual')).body, 'ok');
  const items = async () => readCsv((await call(token, 'getMenuItems')).body.slice(3));
  const tree = async () => (await call(token, 'getMenuTree', '')).body;
  const before = await items();
  const ledger = before.find((m) => m.section === '' && m.own_label === 'General Ledger')!;
  const journal = before.find((m) => m.section === 'General Ledger' && m.own_label === 'General Journal')!;
  const sections = before.filter((m) => m.section === '');
  assert.equal(sections[0].key, ledger.key);

  // Renamed for the business, hidden for this user alone.
  assert.equal((await call(token, 'setMenuOverride', journal.key, 'business', 'Journal', 'false')).body, 'ok');
  assert.match(await tree(), /,\/post,Journal,/);
  assert.equal((await call(token, 'setMenuOverride', journal.key, 'user', 'Journal', 'true')).body, 'ok');
  assert.doesNotMatch(await tree(), new RegExp(`,${journal.key},`));
  let now = (await items()).find((m) => m.key === journal.key)!;
  assert.deepEqual([now.label, now.hidden, now.changed_by], ['Journal', 'true', 'user']);

  // The second section moved up becomes the first.
  assert.equal((await call(token, 'reorderEntities', sections[1].key, 'up')).body, 'ok');
  assert.equal((await items()).filter((m) => m.section === '')[0].key, sections[1].key);
  assert.equal((await call(token, 'reorderEntities', sections[1].key, 'sideways')).status, 400);
  assert.deepEqual(await call(token, 'setMenuOverride', '1', 'business', 'x', 'false'), { status: 400, body: 'error,Only a menu section or link is changed here.' });

  // Put back: the user's change cleared, then the business's.
  assert.equal((await call(token, 'deleteMenuOverride', journal.key, 'user')).body, 'ok');
  now = (await items()).find((m) => m.key === journal.key)!;
  assert.deepEqual([now.label, now.hidden, now.changed_by], ['Journal', 'false', 'business']);
  assert.equal((await call(token, 'deleteMenuOverride', journal.key, 'business')).body, 'ok');
  assert.equal((await call(token, 'deleteMenuOverride', sections[1].key, 'business')).body, 'ok');
  now = (await items()).find((m) => m.key === journal.key)!;
  assert.deepEqual([now.label, now.hidden, now.changed_by], ['General Journal', 'false', '']);
});

test('a draft sales invoice is picked line by line where its stock is kept, and dispatched only once every line is picked: each line sold from the location and the invoice posted', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const withLines = async (head: string[], lines: string[][]) => {
    const r = await callCore([head.map(csvField).join(','), ...lines.map((l) => l.map(csvField).join(','))].join('\n'), token);
    assert.equal(r.status, 200, `${head[0]}: ${r.body}`);
    return r.body;
  };
  await ok('createBusiness', 'Picker', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Picker', 'Actual');
  await ok('createAndConfigureLocation', '', 'Warehouse');
  await ok('createUncategorizedItem', '', 'Bolt');
  await ok('createUncategorizedItem', '', 'Nut');
  await ok('createHierarchy', '', 'Aisle', 'Items');
  await ok('createHierarchyValue', '', 'Aisle', 'A1');
  await ok('setHierarchyTag', 'Bolt', 'Aisle', 'A1');
  await ok('cashPurchaseSimple', '', 'Warehouse', 'Bolt', '10', '100', '');
  await ok('cashPurchaseSimple', '', 'Warehouse', 'Nut', '10', '50', '');
  await ok('createCustomerSimple', '', 'Builder', 'Customer');
  const id = splitCsvLine(await withLines(['createInvoice', 'AR', '', '', 'SO-1', 'Builder', '2026-12-20', 'Fixings', ''],
    [['Bolts', '4', '300', '1200', '0', 'Bolt'], ['Nuts', '4', '100', '400', '0', 'Nut'], ['Delivery', '', '', '500', '0', '']]))[1];
  const list = readCsv((await ok('getPickingList', id, 'Warehouse')).slice(3));
  assert.deepEqual(list.map((l) => [l.item, l.quantity, l.kept_in, l.picked]), [['Bolt', '4', 'A1', 'false'], ['Nut', '4', '', 'false']]);

  await ok('confirmPickedLine', list[0].invoiceLineId);
  assert.deepEqual(await call(token, 'dispatchOrderFromPickingList', id, 'Warehouse', '', ''), { status: 400, body: 'error,Not picked yet: Nut.' });
  await ok('confirmPickedLine', list[1].invoiceLineId);
  assert.equal(await ok('dispatchOrderFromPickingList', id, 'Warehouse', '', ''), 'ok');
  // Sold from the warehouse ($12 and $4), the delivery to Sales Revenue,
  // the customer owing $21; the invoice posted, so no longer picked.
  assert.equal(splitCsvLine(await ok('getAccountBalance', '', '', 'Builder', ''))[1], '2100');
  assert.match(await ok('getInventoryListingByLocation', '', ''), /Bolt/);
  assert.equal((await call(token, 'getPickingList', id, 'Warehouse')).body, 'error,"Invoice SO-1 is posted, not a draft."');
});

test('D-13: a customer\'s picking list walks the places in the business\'s own order, as a restock run\'s does', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const B = 'Shelf Picker';
  await ok('createBusiness', B, '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', B, 'Actual');
  await ok('createAndConfigureLocation', '', 'Warehouse');
  for (const [h, values] of [['Row', ['A', 'B']], ['Bin', ['1', '2', '3']]] as const) {
    await ok('createHierarchySimple', B, h, 'Locations');
    for (const v of values) await ok('createHierarchyValueSimple', B, h, v);
  }
  for (const [item, place] of [['Bolt', 'B,1'], ['Nut', 'A,2'], ['Washer', ''], ['Screw', 'A,1']]) {
    await ok('createUncategorizedItem', '', item);
    await ok('cashPurchaseSimple', '', 'Warehouse', item, '10', '100', '');
    if (place) await ok('setItemPlace', B, item, 'Warehouse', 'Row,Bin', place);
  }
  await ok('createCustomerSimple', '', 'Builder', 'Customer');
  const r = await callCore([['createInvoice', 'AR', '', '', 'SO-1', 'Builder', '2026-12-20', 'Fixings', ''],
    ['Bolts', '1', '300', '300', '0', 'Bolt'], ['Nuts', '2', '100', '200', '0', 'Nut'], ['Washers', '3', '10', '30', '0', 'Washer'], ['Screws', '4', '50', '200', '0', 'Screw']].map((l) => l.map(csvField).join(',')).join('\n'), token);
  assert.equal(r.status, 200, r.body);
  const id = splitCsvLine(r.body)[1];
  // Row A before B, bin 1 before 2; the washers, placed nowhere yet, last.
  assert.deepEqual(readCsv((await ok('getPickingList', id, 'Warehouse')).slice(3)).map((l) => [l.item, l.quantity, l.place, l.picked]),
    [['Screw', '4', 'Row: A, Bin: 1', 'false'], ['Nut', '2', 'Row: A, Bin: 2', 'false'], ['Bolt', '1', 'Row: B, Bin: 1', 'false'], ['Washer', '3', '', 'false']]);
});

test('projects, their milestones, bookings and quoted lines, plant, prototypes, skills, schedules at a location, a ledger\'s dates and the nominated banks can each be looked at', async () => {
  const token = await signIn();
  const ok = async (...args: string[]) => { const r = await call(token, args[0], ...args.slice(1)); assert.equal(r.status, 200, `${args[0]}: ${r.body}`); return r.body; };
  const rows = async (...args: string[]) => (await ok(...args)).split('\n').slice(2).filter(Boolean);
  await ok('createBusiness', 'Build', '2026-27', 'sole trader', 'AUD', '', '');
  await ok('switchSession', 'Build', 'Actual');
  await ok('createCustomerSimple', '', 'Oak St Trust', 'Customer');
  await ok('createUncategorizedItem', '', 'House Contract');
  await ok('createAndConfigureLocation', '', 'Yard');
  await ok('createEmployeeAt', '', 'Morgan Lee', 'Yard');
  await ok('setEmployeeWageSimple', 'Morgan Lee', '5000');
  assert.equal((await callCore(['setEmployeeSchedule,Morgan Lee,Yard', 'Monday,08:00,16:00', 'Tuesday,08:00,12:00'].join('\n'), token)).status, 200);
  await ok('createPlantItemSimple', '20T Excavator', '', '15000', 'Owned', '');
  await ok('ensureSkillSimple', 'Framing');
  await ok('tagSkillSimple', 'Morgan Lee', 'Framing', '5000');
  await ok('createPrototypeSimple', 'Cabin', '');
  await ok('addPrototypeLineSimple', 'Cabin', '', 'Material', 'Footings', '1', 'lot', '400000', '', '');
  await ok('addPrototypeLineSimple', 'Cabin', '', 'Labour', 'Morgan Lee', '1', 'contract', '250000', '40', '2027-04-01');
  await ok('addPrototypeLineSimple', 'Cabin', '', 'Plant', '20T Excavator', '1', 'booking', '150000', '8', '2027-04-01');
  await ok('instantiateProjectProposalSimple', 'Cabin', 'PROP-1', 'Oak St Trust', '', '', 'House Contract', '2027-01-02', '2027-05-15');
  await ok('acceptProjectProposalSimple', 'PROP-1', '1 Oak St', '2027-05-15');

  assert.deepEqual(await rows('listLiveProjects', ''), ['1 Oak St,Oak St Trust,2027-01-02,2027-05-15,,800000,0,800000']);
  assert.deepEqual(await rows('getMilestones', '1 Oak St'), ['1 Oak St \\u{2014} Invoicing \\u{2014} 2027-05-15,Invoicing,2027-05-15,']);
  assert.deepEqual(await rows('getResourceBookings', 'Morgan Lee', '', ''), ['1 Oak St,Labour,2027-04-01,2027-04-06']);
  assert.deepEqual(await rows('getResourceBookings', 'Morgan Lee', '', '1 Oak St'), []);
  assert.deepEqual(await rows('getProjectCostReport', '1 Oak St'), ['Footings,Material,1,lot,400000,,,', 'Morgan Lee,Labour,1,contract,250000,40,2027-04-01,2027-04-06', '20T Excavator,Plant,1,booking,150000,8,2027-04-01,2027-04-02']);
  assert.equal(await ok('getOpenPlantClock', '20T Excavator'), 'ok,');
  await ok('clockPlantInSimple', '20T Excavator', '1 Oak St \u2014 Labour & Plant', '', '');
  assert.match(await ok('getOpenPlantClock', '20T Excavator'), /^ok,20T Excavator,CLOCK-[^,]+,1 Oak St \\u\{2014\} Labour & Plant,\d{4}-/);
  assert.equal(await ok('getPlantItem', '20T Excavator'), 'ok,20T Excavator,15000,Owned,');
  assert.deepEqual(await rows('listPlant', ''), ['20T Excavator,15000,Owned,']);
  assert.deepEqual(await rows('listPrototypes', ''), ['Cabin,3,800000']);
  assert.deepEqual(await rows('getPrototypeLines', 'Cabin', ''), ['Footings,Material,1,lot,400000,,,', 'Morgan Lee,Labour,1,contract,250000,40,2027-04-01,', '20T Excavator,Plant,1,booking,150000,8,2027-04-01,']);

  // A skill taken off, and again refused; tagging it again puts it back.
  assert.deepEqual(await rows('listSkills', ''), ['Framing']);
  assert.deepEqual(await rows('getSkills', 'Morgan Lee'), ['Framing,5000']);
  await ok('untagSkill', 'Morgan Lee', 'Framing');
  assert.deepEqual(await rows('getSkills', 'Morgan Lee'), []);
  assert.equal((await call(token, 'untagSkill', 'Morgan Lee', 'Framing')).status, 404);
  await ok('tagSkillSimple', 'Morgan Lee', 'Framing', '5500');
  assert.deepEqual(await rows('getSkills', 'Morgan Lee'), ['Framing,5500']);

  assert.deepEqual(await rows('getScheduleAtLocation', '', 'Yard'), ['Morgan Lee,Monday,08:00,16:00', 'Morgan Lee,Tuesday,08:00,12:00']);
  assert.match(await ok('getLedgerDateRange', '', ''), /^ok,\d{4}-\d\d-\d\d,2027-01-02$/);
  await ok('nominateBankAccountSimple', '', 'Trade Bank', '063-112', '987654');
  assert.deepEqual(await rows('getNominatedBankAccounts', ''), ['Trade Bank,063-112,987654']);
});
