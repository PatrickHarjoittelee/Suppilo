// Testaa #205:n osan 2 uudet mock-transport-metodit (tuoterekisteri +
// laskuluonnos/rivit/esikatselu/vahvistus). Jokainen testi kloonaa oman
// kopionsa fixturesta (JSON.parse(JSON.stringify(...))) ennen
// useMockFixture():ia, koska mock mutatoi tables-oliota paikallaan —
// ilman kloonausta testit saastuttaisivat toisiaan ja kanonisen
// scenarios-v1.json:n omaa, require-välimuistissa jaettua oliota.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  const tables = JSON.parse(JSON.stringify(CANON.tables));
  const crm = JSON.parse(JSON.stringify(CANON.crm));
  return { tables, crm };
}

test('products.list / products.save: luo uuden tuotteen ja listaa sen', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const before = await billingClient.call('products.list', {});
  assert.equal(before.data.items.length, CANON.tables.Products.length);

  const saved = await billingClient.call('products.save', { product: { sku: 'UUSI-1', name: 'Uusi tuote', unit: 'kpl', unit_net_cents: 5000, vat_bps: 2550 } });
  assert.equal(saved.ok, true);
  assert.equal(saved.data.product.version, 1);
  assert.ok(saved.data.product.product_id);

  const after = await billingClient.call('products.list', {});
  assert.equal(after.data.items.length, CANON.tables.Products.length + 1);
});

test('products.save: päivittää olemassa olevan tuotteen expected_versionilla, hylkää vanhentuneen', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const existing = { ...tables.Products[0] }; // kopio — productsSave mutatoi tables.Products[0]:aa paikallaan
  const originalVersion = existing.version;
  const ok = await billingClient.call('products.save', { product: { ...existing, unit_net_cents: existing.unit_net_cents + 100 }, expected_version: originalVersion });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.product.version, originalVersion + 1);

  const stale = await billingClient.call('products.save', { product: { ...existing, unit_net_cents: 1 }, expected_version: originalVersion });
  assert.equal(stale.ok, false);
  assert.equal(stale.error.code, 'CONFLICT');
});

test('products.save: duplikaatti-sku hylätään', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('products.save', { product: { sku: tables.Products[0].sku, name: 'X', unit: 'kpl', unit_net_cents: 100, vat_bps: 2550 } });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'DUPLICATE');
});

test('invoices.createDraft: luo luonnoksen synteettiselle tilille, ostaja-snapshot CRM:stä', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const product = tables.Products[0];
  const res = await billingClient.call('invoices.createDraft', {
    account_id: 'ID99990001', currency: 'EUR',
    rows: [{ product_id: product.product_id, quantity_milli: 2000 }]
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.invoice.state, 'DRAFT');
  assert.equal(res.data.invoice.buyer_snapshot_json.name, 'Synteettinen Asiakas Oy');
  assert.equal(res.data.rows.length, 1);
  assert.equal(res.data.rows[0].quantity_milli, 2000);
  // 2 kpl á 79,68€ = 159,36€ netto (sama pyöristys kuin Core.gs)
  assert.equal(res.data.totals.net_cents, product.unit_net_cents * 2);
});

test('invoices.createDraft: tuntematon tili palauttaa NOT_FOUND, ei luoda laskua', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.createDraft', { account_id: 'EI-OLE', currency: 'EUR', rows: [{ description: 'X', unit: 'kpl', quantity_milli: 1000, unit_net_cents: 100, vat_bps: 2550 }] });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
  const list = await billingClient.call('invoices.list', { account_id: 'EI-OLE' });
  assert.equal(list.data.items.length, 0);
});

test('invoices.createDraft: ilman rivejä palauttaa VALIDATION', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [] });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'VALIDATION');
});

test('luonnoksen koko kaari: luo → päivitä rivi → esikatsele → vahvista → näkyy laskuissa ja account.summaryssa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const product = tables.Products[1]; // Kuukausipalvelu, 100,00€
  const created = await billingClient.call('invoices.createDraft', {
    account_id: 'ID99990001', currency: 'EUR',
    rows: [{ product_id: product.product_id, quantity_milli: 1000 }]
  });
  const invoiceId = created.data.invoice.invoice_id;
  assert.equal(created.data.totals.gross_cents, Math.round(product.unit_net_cents * (10000 + product.vat_bps) / 10000));

  // Päivitä rivi: 2 kpl sijaan
  const updated = await billingClient.call('invoices.updateDraft', {
    invoice_id: invoiceId, expected_version: created.data.version,
    patch: {service_from:'2027-01-01'},
    rows: [{ product_id: product.product_id, quantity_milli: 2000 }]
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.data.version, created.data.version + 1);
  assert.equal(updated.data.totals.net_cents, product.unit_net_cents * 2);

  // Vanhentuneella versiolla päivitys hylätään
  const stale = await billingClient.call('invoices.updateDraft', { invoice_id: invoiceId, expected_version: created.data.version, rows: [{ product_id: product.product_id, quantity_milli: 1000 }] });
  assert.equal(stale.ok, false);
  assert.equal(stale.error.code, 'CONFLICT');

  const preview = await billingClient.call('invoices.preview', { invoice_id: invoiceId, expected_version: updated.data.version });
  assert.equal(preview.ok, true);
  assert.equal(preview.data.draft_label, 'LUONNOS');
  assert.deepEqual(preview.data.validation, []);

  const issued = await billingClient.call('invoices.issue', { invoice_id: invoiceId, expected_version: updated.data.version });
  assert.equal(issued.ok, true);
  assert.equal(issued.data.invoice.state, 'ISSUED');
  assert.ok(issued.data.invoice.invoice_number);
  assert.ok(issued.data.invoice.reference);

  // Vahvistettua ei voi enää muokata eikä vahvistaa uudelleen
  const reIssue = await billingClient.call('invoices.issue', { invoice_id: invoiceId, expected_version: issued.data.version });
  assert.equal(reIssue.ok, false);
  assert.equal(reIssue.error.code, 'CONFLICT');

  const list = await billingClient.call('invoices.list', { account_id: 'ID99990001', state: 'ISSUED' });
  assert.ok(list.data.items.some(i => i.invoice_id === invoiceId));

  // account.summary (osa 1, #215) näkee juuri vahvistetun laskun avoimena saatavana
  const summary = await billingClient.call('account.summary', { account_id: 'ID99990001' });
  const newInvoiceGross = issued.data.invoice.gross_cents;
  assert.ok(summary.data.totals.open_cents >= newInvoiceGross, 'uusi vahvistettu lasku kasvattaa avointa saldoa');
});

test('invoices.abandonDraft: hylkää luonnoksen, ei voi enää vahvistaa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const product = tables.Products[0];
  const created = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [{ product_id: product.product_id, quantity_milli: 1000 }] });
  const abandoned = await billingClient.call('invoices.abandonDraft', { invoice_id: created.data.invoice.invoice_id, expected_version: created.data.version, reason: 'Testihylkäys' });
  assert.equal(abandoned.ok, true);
  assert.equal(abandoned.data.invoice.state, 'ABANDONED');
  const issue = await billingClient.call('invoices.issue', { invoice_id: created.data.invoice.invoice_id, expected_version: abandoned.data.version });
  assert.equal(issue.ok, false);
  assert.equal(issue.error.code, 'CONFLICT');
});
