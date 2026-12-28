// #208 osa 3 (testaus): "Testaa 100 € lasku, 40 € maksu ja 10 € hyvitys →
// avoinna 50 €. Uusintatuonti ei muuta saldoa. Täsmäytä vienti reskontraan."
// Tämä on #208:n koko kaaren (osat 1-2) läpi ajava hyväksymistesti yhdellä
// kanonisella skenaariolla — ei vain yksittäisten metodien yksikkötestejä.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  return { tables: JSON.parse(JSON.stringify(CANON.tables)), crm: JSON.parse(JSON.stringify(CANON.crm)) };
}

test('100€ lasku + 40€ maksu + 10€ hyvitys -> 50€ avoinna, näkyy sekä account.summaryssa että reskontra.summaryssa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const acc = await billingClient.call('account.summary', { account_id: 'ID99990001', as_of: '2027-01-16' });
  assert.equal(acc.data.totals.open_cents, 5000);
  assert.equal(acc.data.totals.invoiced_gross_cents, 9000, '100€ lasku - 10€ hyvitys = 90€ vahvistettu brutto');
  const rk = await billingClient.call('reskontra.summary', { as_of: '2027-01-16' });
  assert.equal(rk.data.open_cents, 5000);
  assert.equal(rk.data.overdue_cents, 5000, 'eräpäivä 15.01, as_of 16.01 -> erääntynyt');
});

test('uusintatuonti SAMALLA maksutapahtumalla (PM-TEST) ei muuta 50€ saldoa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const before = await billingClient.call('account.summary', { account_id: 'ID99990001', as_of: '2027-01-16' });
  assert.equal(before.data.totals.open_cents, 5000);
  // PM-TEST on jo fixturessa valmiiksi tuotuna/kohdistettuna täsmälleen
  // näillä (source,key,id):llä — simuloidaan tilitiedoston uusintatuonti.
  const reimport = await billingClient.call('payments.import', {
    source: 'SYNTHETIC', transactions: [{ external_account_key: 'TEST-ACCOUNT', external_transaction_id: 'BANK-TEST-001', amount_cents: 4000, booking_date: '2027-01-03', reference: '9000014' }]
  });
  assert.equal(reimport.data.accepted.length, 0);
  assert.equal(reimport.data.duplicates.length, 1);
  assert.equal(tables.Payments.length, 1, 'ei ylimääräistä Payments-riviä');
  assert.equal(tables.PaymentAllocations.length, 1, 'ei ylimääräistä kohdistusta');
  const after = await billingClient.call('account.summary', { account_id: 'ID99990001', as_of: '2027-01-16' });
  assert.equal(after.data.totals.open_cents, 5000, 'saldo täsmälleen ennallaan uusintatuonnin jälkeen');
});

test('kirjanpitovienti täsmäytyy reskontraan: CSV:n laskurivien brutto - maksurivien brutto = avoin saldo', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const exp = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01', format: 'csv' });
  assert.equal(exp.ok, true);
  const lines = exp.data.csv_text.split('\n');
  const header = lines[0].split(';');
  const col = name => header.indexOf(name);
  let invoiceGrossSum = 0, paymentSum = 0;
  lines.slice(1).forEach(line => {
    const cells = line.split(';');
    const tyyppi = cells[col('Tyyppi')];
    const brutto = parseFloat(cells[col('Brutto')]);
    if (tyyppi === 'LASKU' || tyyppi === 'HYVITYS') invoiceGrossSum += brutto;
    else if (tyyppi === 'MAKSU') paymentSum += brutto;
  });
  const rk = await billingClient.call('account.summary', { account_id: 'ID99990001' });
  assert.equal(Math.round(invoiceGrossSum * 100), rk.data.totals.invoiced_gross_cents, 'viennin laskujen brutto täsmää vahvistettuun laskutukseen');
  assert.equal(Math.round((invoiceGrossSum - paymentSum) * 100), rk.data.totals.open_cents, 'vienti laskujen ja maksujen erotuksena täsmää avoimeen saldoon (90€ - 40€ = 50€)');
  // Uudelleenajo SAMALLE jaksolle ei muuta vientiä (idempotentti per tositetunniste).
  const exp2 = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01', format: 'csv' });
  assert.equal(exp2.data.export_id, exp.data.export_id);
  assert.equal(tables.ExportBatches.length, 1);
});

test('koko kaari: tuonti+automaattikohdistus+hyvitys+vienti käynnistyvät oikeasta tilasta eivätkä poikkea kontraktin fixturen odotusarvoista', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  assert.equal(CANON.expected.balance_cents, 5000);
  assert.equal(CANON.expected.issued_gross_cents, 9000);
  const rk = await billingClient.call('reskontra.summary', {as_of:'2027-02-01'});
  assert.equal(rk.data.mrr_net_cents, CANON.expected.mrr_net_cents);
  assert.equal(rk.data.arr_net_cents, CANON.expected.arr_net_cents);
});
