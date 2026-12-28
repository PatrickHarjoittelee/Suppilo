// #208 osa 2: suoritusten kirjaus/viitekohdistus (payments.import/allocate)
// ja kirjanpitovienti (exports.create/get). README §3 -sopimuksen mukaiset
// metodit; roolit accountant.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  return { tables: JSON.parse(JSON.stringify(CANON.tables)), crm: JSON.parse(JSON.stringify(CANON.crm)) };
}

test('payments.import: uusi tapahtuma luo Payments-rivin ja automaattikohdistaa viitteen mukaan', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const balBefore = (await billingClient.call('invoices.get', { invoice_id: 'I-TEST' })).data.balance;
  const res = await billingClient.call('payments.import', {
    source: 'SYNTHETIC', batch_id: 'B1',
    transactions: [{ external_account_key: 'TEST-ACCOUNT', external_transaction_id: 'BANK-TEST-NEW-1', amount_cents: balBefore, booking_date: '2027-01-20', reference: tables.Invoices.find(i => i.invoice_id === 'I-TEST').reference }]
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.accepted.length, 1);
  assert.equal(res.data.unmatched.length, 0, 'viite täsmää avoimeen laskuun, automaattikohdistus onnistuu');
  const after = await billingClient.call('invoices.get', { invoice_id: 'I-TEST' });
  assert.equal(after.data.balance, 0, 'lasku täysin maksettu automaattikohdistuksen jälkeen');
});

test('payments.import: tuntemattomalla viitteellä tapahtuma jää kohdistamattomien jonoon', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('payments.import', { source: 'SYNTHETIC', transactions: [{ external_account_key: 'X', external_transaction_id: 'BANK-X-1', amount_cents: 1000, booking_date: '2027-01-20', reference: 'EI-TASMAA' }] });
  assert.equal(res.ok, true);
  assert.equal(res.data.unmatched.length, 1);
});

test('payments.import: uusintatuonti SAMALLA tapahtumalla ei luo toista riviä eikä muuta saldoa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const tx = { external_account_key: 'TEST-ACCOUNT', external_transaction_id: 'BANK-TEST-001', amount_cents: 4000, booking_date: '2027-01-03', reference: '9000014' };
  // PM-TEST on jo fixturessa täsmälleen tällä (source,key,id):llä — uusintatuonti.
  const before = await billingClient.call('invoices.get', { invoice_id: 'I-TEST' });
  const res = await billingClient.call('payments.import', { source: 'SYNTHETIC', transactions: [tx] });
  assert.equal(res.ok, true);
  assert.equal(res.data.accepted.length, 0);
  assert.equal(res.data.duplicates.length, 1);
  const after = await billingClient.call('invoices.get', { invoice_id: 'I-TEST' });
  assert.equal(after.data.balance, before.data.balance, 'saldo ei muuttunut uusintatuonnin takia');
  assert.equal(tables.Payments.length, 1, 'ei luotu toista Payments-riviä');
});

test('payments.allocate: käsin kohdistus pienentää saldoa, liikakohdistus hylätään', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const imp = await billingClient.call('payments.import', { source: 'SYNTHETIC', transactions: [{ external_account_key: 'X', external_transaction_id: 'BANK-X-2', amount_cents: 3000, booking_date: '2027-01-20', reference: 'EI-TASMAA' }] });
  const paymentId = imp.data.accepted[0];
  const invBefore = await billingClient.call('invoices.get', { invoice_id: 'I-TEST' });
  const alloc = await billingClient.call('payments.allocate', { payment_id: paymentId, invoice_id: 'I-TEST', amount_cents: 2000, expected_version: invBefore.data.version });
  assert.equal(alloc.ok, true);
  assert.equal(alloc.data.balance, invBefore.data.balance - 2000);
  // Liikakohdistus: yrittää kohdistaa enemmän kuin maksun jäljellä oleva 1000.
  const invAfter = await billingClient.call('invoices.get', { invoice_id: 'I-TEST' });
  const over = await billingClient.call('payments.allocate', { payment_id: paymentId, invoice_id: 'I-TEST', amount_cents: 1500, expected_version: invAfter.data.version });
  assert.equal(over.ok, false);
  assert.equal(over.error.code, 'VALIDATION');
});

test('payments.allocate: vanhentunut expected_version palauttaa CONFLICT', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const imp = await billingClient.call('payments.import', { source: 'SYNTHETIC', transactions: [{ external_account_key: 'X', external_transaction_id: 'BANK-X-3', amount_cents: 1000, booking_date: '2027-01-20', reference: 'EI-TASMAA' }] });
  const res = await billingClient.call('payments.allocate', { payment_id: imp.data.accepted[0], invoice_id: 'I-TEST', amount_cents: 500, expected_version: 999 });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'CONFLICT');
});

test('exports.create: vie vain ISSUED-laskut ja POSTED-maksut jaksolta, ei DRAFT-luonnosta (erottaa ennusteen toteumasta)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01', format: 'csv' });
  assert.equal(res.ok, true);
  assert.ok(res.data.invoice_ids.includes('I-TEST'));
  assert.ok(res.data.invoice_ids.includes('I-CREDIT'));
  assert.ok(!res.data.invoice_ids.includes('I-SUB'), 'DRAFT-luonnos (ennuste) ei saa päätyä vientiin');
  assert.ok(res.data.payment_ids.includes('PM-TEST'));
  assert.ok(res.data.csv_text.startsWith('Tositenumero;'));
  assert.ok(res.data.csv_text.includes('LASKU'));
  assert.ok(res.data.csv_text.includes('HYVITYS'));
  assert.ok(res.data.csv_text.includes('MAKSU'));
});

test('exports.create: sama jakso uudelleen palauttaa SAMAN export_id:n (idempotentti per tositetunniste)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const a = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01' });
  const b = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01' });
  assert.equal(a.data.export_id, b.data.export_id);
  assert.equal(tables.ExportBatches.length, 1);
});

test('exports.get: hakee aiemmin luodun vientimanifestin export_id:llä', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const created = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01' });
  const fetched = await billingClient.call('exports.get', { export_id: created.data.export_id });
  assert.equal(fetched.ok, true);
  assert.deepEqual(fetched.data, created.data);
});

test('roolit: viewer ei saa tuoda/kohdistaa/viedä, accountant saa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['viewer']);
  const imp = await billingClient.call('payments.import', { source: 'S', transactions: [{ external_account_key: 'X', external_transaction_id: 'Y', amount_cents: 100, booking_date: '2027-01-01' }] });
  assert.equal(imp.error.code, 'FORBIDDEN');
  const exp = await billingClient.call('exports.create', { period_start: '2027-01-01', period_end_exclusive: '2027-02-01' });
  assert.equal(exp.error.code, 'FORBIDDEN');
  billingClient.setActorRoles(['accountant']);
  const imp2 = await billingClient.call('payments.import', { source: 'S', transactions: [{ external_account_key: 'X', external_transaction_id: 'Y2', amount_cents: 100, booking_date: '2027-01-01' }] });
  assert.equal(imp2.ok, true);
  billingClient.setActorRoles(null);
});
