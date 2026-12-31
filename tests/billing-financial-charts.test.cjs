// Kirjanpidon kuukausittaiset kuvaajat (myynti/kulut/ALV-saldo-arvio).
// reports.financialMonthly on mock-vain-metodi, ei osa billing v1 -sopimusta
// (ei oikeaa kassaperusteista ALV-moottoria CRM:n mock-rajapinnassa).
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  const tables = JSON.parse(JSON.stringify(CANON.tables));
  const crm = JSON.parse(JSON.stringify(CANON.crm));
  return { tables, crm };
}

test('myynti lasketaan vain ISSUED-tilaisista laskuista (DRAFT ei saa vääristää kuukautta)', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('reports.financialMonthly', {});
  assert.equal(r.ok, true);
  const jan = r.data.items.find(x => x.month === '2027-01');
  // CANON: I-TEST (ISSUED, net 7968, vat 2032) + I-CREDIT (ISSUED, net -797, vat -203).
  // I-SUB on DRAFT eikä sillä ole issue_date:a -> ei saa näkyä summassa.
  assert.equal(jan.sales_net_cents, 7968 - 797);
  assert.equal(jan.sales_vat_cents, 2032 - 203);
});

test('kulut lasketaan ostokuiteista joiden summa on jo poimittu; tuntematon summa ei kaada laskentaa', async () => {
  const { tables } = freshFixture();
  tables.PurchaseReceipts = [
    { receipt_id: 'PR-1', received_at: '2027-01-10', amount_cents: 5000, vat_cents: 1008, status: 'UNMATCHED', version: 1 },
    { receipt_id: 'PR-2', received_at: '2027-01-12', amount_cents: null, vat_cents: null, status: 'UNMATCHED', version: 1, notes: 'Summa ei vielä poimittu' }
  ];
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('reports.financialMonthly', {});
  const jan = r.data.items.find(x => x.month === '2027-01');
  assert.equal(jan.expenses_cents, 5000, 'tuntematon summa (PR-2) jätetään pois, ei nollaa koko kuukautta');
  assert.equal(jan.expenses_vat_cents, 1008);
});

test('ALV-saldo on arvio = myynnin ALV miinus kulujen ALV, ja merkitty selvästi arvioksi', async () => {
  const { tables } = freshFixture();
  tables.PurchaseReceipts = [
    { receipt_id: 'PR-1', received_at: '2027-01-10', amount_cents: 5000, vat_cents: 1008, status: 'UNMATCHED', version: 1 }
  ];
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('reports.financialMonthly', {});
  assert.equal(r.data.vat_balance_is_estimate, true);
  const jan = r.data.items.find(x => x.month === '2027-01');
  assert.equal(jan.vat_balance_cents, (2032 - 203) - 1008);
});

test('eri kuukaudet pysyvät erillään, kuukaudet palautuvat aikajärjestyksessä', async () => {
  const { tables } = freshFixture();
  tables.Invoices.push({ invoice_id: 'I-FEB', kind: 'INVOICE', state: 'ISSUED', account_id: 'ID99990001', currency: 'EUR', issue_date: '2027-02-05', net_cents: 1000, vat_cents: 255, gross_cents: 1255, version: 1, dispute_state: 'NONE' });
  billingClient.useMockFixture(tables);
  const r = await billingClient.call('reports.financialMonthly', {});
  const months = r.data.items.map(x => x.month);
  assert.deepEqual(months, [...months].sort());
  assert.ok(months.includes('2027-02'));
  const feb = r.data.items.find(x => x.month === '2027-02');
  assert.equal(feb.sales_net_cents, 1000);
  assert.equal(feb.expenses_cents, 0);
});

test('rajoittamaton mock-metodi (sama perustelu kuin account.summary / purchaseLedger.*)', async () => {
  const { tables } = freshFixture();
  billingClient.useMockFixture(tables);
  billingClient.setActorRoles(['viewer']);
  const r = await billingClient.call('reports.financialMonthly', {});
  assert.equal(r.ok, true);
  billingClient.setActorRoles(null);
});
