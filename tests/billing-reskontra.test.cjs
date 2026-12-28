// #208 osa 1: myyntireskontra tarvitsee invoices.list:n ilman account_id:tä
// (kaikkien tilien avoimet laskut yhdellä kutsulla) ja per-rivi balance_cents/
// account_name-kentät. Varmistaa taaksepäinyhteensopivuuden #205:n omaan
// (account_id-rajattuun) käyttöön.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  return { tables: JSON.parse(JSON.stringify(CANON.tables)), crm: JSON.parse(JSON.stringify(CANON.crm)) };
}

test('invoices.list ilman account_id:tä palauttaa KAIKKIEN tilien laskut, kukin account_name+balance_cents-kentällä', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.list', {});
  assert.equal(res.ok, true);
  assert.equal(res.data.items.length, tables.Invoices.length, 'kaikki laskut mukana, ei vain yhden tilin');
  const i1 = res.data.items.find(i => i.invoice_id === 'I-TEST');
  assert.equal(i1.account_name, 'Synteettinen Asiakas Oy');
  assert.equal(i1.balance_cents, CANON.expected.balance_cents, 'ISSUED-laskun saldo mukana listassa, sama kuin account.summaryn (50€)');
  const draft = res.data.items.find(i => i.invoice_id === 'I-SUB');
  assert.equal(draft.balance_cents, null, 'luonnoksella ei ole avoin-saldokäsitettä');
  const credit = res.data.items.find(i => i.invoice_id === 'I-CREDIT');
  assert.equal(credit.balance_cents, null, 'hyvityksellä (CREDIT-kind) itsellään ei ole omaa avoin-saldoa, se on jo osa alkuperäisen laskun saldoa');
});

test('invoices.list account_id:llä käyttäytyy ennallaan (#205:n oma polku, vain yhden tilin laskut)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.list', { account_id: 'ID99990001' });
  assert.equal(res.ok, true);
  assert.ok(res.data.items.every(i => i.account_id === 'ID99990001'));
  assert.equal(res.data.items.length, tables.Invoices.filter(i => i.account_id === 'ID99990001').length);
});

test('invoices.list state-suodatus toimii yhdessä puuttuvan account_id:n kanssa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.list', { state: 'ISSUED' });
  assert.ok(res.data.items.every(i => i.state === 'ISSUED'));
  assert.equal(res.data.items.length, tables.Invoices.filter(i => i.state === 'ISSUED').length);
});
