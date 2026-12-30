// #267 osa 1: ostoreskontran täsmäytys ("leimaus") — saapunut ostokuitti
// ↔ pankkitapahtuma. Mock-vain-metodit (purchaseLedger.*), ei osa billing
// v1 -sopimusta. Ei oikeaa Gmail/Drive-ajuria tässä osassa (ei Google-
// tiliä käytettävissä) — vain tietomalli ja täsmäytyslogiikka synteettisellä
// aineistolla.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  const tables = JSON.parse(JSON.stringify(CANON.tables));
  const crm = JSON.parse(JSON.stringify(CANON.crm));
  tables.PurchaseReceipts = [
    { receipt_id: 'PR-1', supplier_name: 'Testitoimittaja Oy', received_at: '2027-01-10', source_channel: 'FORWARDED', evidence_sha256: null, drive_file_id: null, amount_cents: 5000, currency: 'EUR', status: 'UNMATCHED', matched_transaction_id: null, matched_at: null, notes: '', version: 1 },
    { receipt_id: 'PR-2', supplier_name: 'Toinen Toimittaja Oy', received_at: '2027-01-12', source_channel: 'ORIGINAL', evidence_sha256: null, drive_file_id: null, amount_cents: null, currency: 'EUR', status: 'UNMATCHED', matched_transaction_id: null, matched_at: null, notes: 'Summa ei vielä poimittu', version: 1 }
  ];
  tables.BankTransactions = [
    { transaction_id: 'BT-1', booking_date: '2027-01-11', amount_cents: 5000, counterparty: 'Testitoimittaja Oy', reference: '', status: 'UNMATCHED', matched_receipt_id: null, matched_at: null, source: 'SYNTHETIC', version: 1 },
    { transaction_id: 'BT-2', booking_date: '2027-01-13', amount_cents: 7500, counterparty: 'Tuntematon', reference: '', status: 'UNMATCHED', matched_receipt_id: null, matched_at: null, source: 'SYNTHETIC', version: 1 }
  ];
  return { tables, crm };
}

test('purchaseLedger.listReceipts/listTransactions palauttavat kaikki, suodatus status:lla toimii', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const receipts = await billingClient.call('purchaseLedger.listReceipts', {});
  assert.equal(receipts.ok, true);
  assert.equal(receipts.data.items.length, 2);
  const txs = await billingClient.call('purchaseLedger.listTransactions', { status: 'UNMATCHED' });
  assert.equal(txs.data.items.length, 2);
});

test('purchaseLedger.match leimaa kuitin ja pankkitapahtuman pariksi kun summat täsmäävät', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-1', expected_receipt_version: 1, expected_transaction_version: 1 });
  assert.equal(r.ok, true);
  assert.equal(r.data.receipt.status, 'MATCHED');
  assert.equal(r.data.receipt.matched_transaction_id, 'BT-1');
  assert.equal(r.data.transaction.status, 'MATCHED');
  assert.equal(r.data.transaction.matched_receipt_id, 'PR-1');
  assert.ok(r.data.receipt.matched_at);
});

test('purchaseLedger.match hylkää summien täsmäämättömyyden kun kuitin summa on tiedossa', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-2', expected_receipt_version: 1, expected_transaction_version: 1 });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'VALIDATION');
});

test('purchaseLedger.match sallii täsmäytyksen kun kuitin summaa ei vielä tunneta (amount_cents null)', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-2', transaction_id: 'BT-2', expected_receipt_version: 1, expected_transaction_version: 1 });
  assert.equal(r.ok, true);
});

test('purchaseLedger.match hylkää vanhentuneen version (CONFLICT)', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-1', expected_receipt_version: 99, expected_transaction_version: 1 });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'CONFLICT');
});

test('purchaseLedger.match hylkää jo täsmäytetyn kuitin tai tapahtuman', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-1', expected_receipt_version: 1, expected_transaction_version: 1 });
  const r = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-2', expected_receipt_version: 2, expected_transaction_version: 1 });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'CONFLICT');
});

test('purchaseLedger.unmatch palauttaa kuitin ja pankkitapahtuman takaisin UNMATCHED-tilaan', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const matched = await billingClient.call('purchaseLedger.match', { receipt_id: 'PR-1', transaction_id: 'BT-1', expected_receipt_version: 1, expected_transaction_version: 1 });
  const r = await billingClient.call('purchaseLedger.unmatch', { receipt_id: 'PR-1', expected_receipt_version: matched.data.receipt.version });
  assert.equal(r.ok, true);
  assert.equal(r.data.receipt.status, 'UNMATCHED');
  assert.equal(r.data.transaction.status, 'UNMATCHED');
  assert.equal(r.data.receipt.matched_transaction_id, null);
});

test('purchaseLedger.listReceipts/listTransactions eivät ole roolisuojattuja (sama perustelu kuin account.summary)', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  billingClient.setActorRoles(['viewer']);
  const r = await billingClient.call('purchaseLedger.listReceipts', {});
  assert.equal(r.ok, true);
  billingClient.setActorRoles(null);
});
