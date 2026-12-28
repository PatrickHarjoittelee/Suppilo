// #208 osa 1: reskontra.summary aggregoi account.summaryn kaavat KAIKKIEN
// tilien yli (avoin/erääntynyt/riitainen, 30/60/90pv-ennuste, MRR/ARR).
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  return { tables: JSON.parse(JSON.stringify(CANON.tables)), crm: JSON.parse(JSON.stringify(CANON.crm)) };
}

test('reskontra.summary yhdellä tilillä täsmää account.summaryn lukuihin', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const r = await billingClient.call('reskontra.summary', { as_of: '2027-01-16' });
  assert.equal(r.ok, true);
  assert.equal(r.data.overdue_cents, CANON.expected['overdue_cents_on_2027-01-16']);
  assert.equal(r.data.mrr_net_cents, CANON.expected.mrr_net_cents);
  assert.equal(r.data.arr_net_cents, CANON.expected.arr_net_cents);
  assert.equal(r.data.open_cents, CANON.expected.balance_cents);
  assert.equal(r.data.forecast_cents.overdue, CANON.expected['overdue_cents_on_2027-01-16']);
});

test('reskontra.summary aggregoi KAHDEN tilin yli, ei vain ensimmäisen', async () => {
  const { tables, crm } = freshFixture();
  // Toinen synteettinen tili + oma ISSUED-lasku, eri eräpäivällä (60pv päähän).
  const asOf = '2027-01-16';
  const due60 = new Date(new Date(asOf).getTime() + 45 * 86400000).toISOString().slice(0, 10);
  tables.Invoices.push({
    invoice_id: 'I-SECOND', kind: 'INVOICE', state: 'ISSUED', version: 1,
    account_id: 'ID20260999', currency: 'EUR', invoice_number: 'TEST-999001',
    reference: '99999', issue_date: asOf, due_date: due60,
    net_cents: 20000, vat_cents: 0, gross_cents: 20000, dispute_state: 'NONE'
  });
  crm.accounts.push({ spara_id: 'ID20260999', yritys_nimi: 'Toinen Synteettinen Oy' });
  billingClient.useMockFixture(tables, crm);
  const r = await billingClient.call('reskontra.summary', { as_of: asOf });
  assert.equal(r.ok, true);
  assert.equal(r.data.open_cents, CANON.expected.balance_cents + 20000, 'molempien tilien avoin saldo mukana');
  assert.equal(r.data.forecast_cents.d60, 20000, 'toisen tilin lasku osuu 31-60pv-ennustekoriin');
  assert.equal(r.data.open_invoice_count, 2);
});

test('reskontra.summary ei roolisuojattu (sama perustelu kuin account.summary)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['viewer']);
  const r = await billingClient.call('reskontra.summary', {});
  assert.equal(r.ok, true);
  billingClient.setActorRoles(null);
});

test('reskontra.summary.unallocated_payments listaa vain osittain/kokonaan kohdistamattomat maksut', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  // PM-TEST on jo kokonaan kohdistettu fixturessa -> ei saa näkyä.
  let r = await billingClient.call('reskontra.summary', {});
  assert.equal(r.data.unallocated_payments.length, 0);
  await billingClient.call('payments.import', { source: 'S', transactions: [{ external_account_key: 'X', external_transaction_id: 'NEW-1', amount_cents: 777, booking_date: '2027-01-20', reference: 'EI-TASMAA' }] });
  r = await billingClient.call('reskontra.summary', {});
  assert.equal(r.data.unallocated_payments.length, 1);
  assert.equal(r.data.unallocated_payments[0].remaining_cents, 777);
});
