// Varmistaa että billing/client/billingClient.js:n mock-transportin
// account.summary-laskenta täsmää docs/billing/README.md:n sopimukseen ja
// PR #210:n kanoniseen fixtureen (tests/fixtures/billing/scenarios-v1.json)
// — SAMAA fixturea vasten jota tests/billing-contract.test.cjs tarkistaa,
// jottei #205:n oma laskenta ajaudu eri tulokseen kuin yhteinen sopimus.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const F = require('./fixtures/billing/scenarios-v1.json');

test('account.summary täsmää fixturen expected-arvoihin (100€ lasku – 40€ suoritus – 10€ hyvitys = 50€ avoin)', async () => {
  billingClient.useMockFixture(F.tables);
  const res = await billingClient.call('account.summary', { account_id: 'ID99990001', as_of: '2027-01-16' });
  assert.equal(res.ok, true);
  assert.equal(res.api_version, 1);
  assert.ok(res.request_id);
  const t = res.data.totals;
  assert.equal(t.open_cents, F.expected.balance_cents, 'avoin = fixturen balance_cents');
  assert.equal(t.overdue_cents, F.expected['overdue_cents_on_2027-01-16'], 'erääntynyt as_of 2027-01-16');
  assert.equal(t.invoiced_net_cents, F.expected.issued_net_cents);
  assert.equal(t.invoiced_gross_cents, F.expected.issued_gross_cents);
  assert.equal(t.mrr_net_cents, F.expected.mrr_net_cents);
  assert.equal(t.arr_net_cents, F.expected.arr_net_cents);
  assert.equal(t.next_charge_on, '2027-01-31');
  assert.equal(t.disputed_cents, 0);
  assert.equal(t.credit_balance_cents, 0);
});

test('account.summary ennen eräpäivää: ei vielä erääntynyt vaikka avoinna on', async () => {
  billingClient.useMockFixture(F.tables);
  const res = await billingClient.call('account.summary', { account_id: 'ID99990001', as_of: '2027-01-10' });
  assert.equal(res.data.totals.open_cents, F.expected.balance_cents);
  assert.equal(res.data.totals.overdue_cents, 0, 'due_date 2027-01-15 ei ole vielä mennyt 2027-01-10');
});

test('account.summary tilille jolla ei ole yhtään laskua palauttaa totals:null, ei virhettä', async () => {
  billingClient.useMockFixture(F.tables);
  const res = await billingClient.call('account.summary', { account_id: 'ID-EI-OLE' });
  assert.equal(res.ok, true);
  assert.equal(res.data.totals, null);
});

test('account.summary ilman account_id:tä palauttaa VALIDATION-virheen, ei heitä poikkeusta', async () => {
  billingClient.useMockFixture(F.tables);
  const res = await billingClient.call('account.summary', {});
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});

test('tuntematon metodi palauttaa NOT_READY eikä kaadu', async () => {
  billingClient.useMockFixture(F.tables);
  // #208 osa 2 toteutti payments.import:n — käytetään jotain toista,
  // yhäkin toteuttamatonta sopimusmetodia (contracts.list, #204:n alue).
  const res = await billingClient.call('contracts.list', {});
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_READY');
});

test('call ennen transportin asettamista palauttaa NOT_READY', async () => {
  billingClient.setTransport(null);
  const res = await billingClient.call('account.summary', { account_id: 'ID99990001' });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_READY');
});
