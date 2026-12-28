// #205 osa 3 (testaus): "testaa roolit" — mock-transportin roolitarkistus
// mirroring billing/server/Core.gs:n roles-oliota. billingClient.setActorRoles
// on puhtaasti testaustyökalu (ei turvamekanismi, ks. billingClient.js:n
// kommentti) joka antaa simuloida rajatun käyttäjän ilman oikeaa
// kirjautumista/BillingAccess-taulua.
const test = require('node:test');
const assert = require('node:assert/strict');
const billingClient = require('../billing/client/billingClient.js');
const CANON = require('./fixtures/billing/scenarios-v1.json');

function freshFixture() {
  return { tables: JSON.parse(JSON.stringify(CANON.tables)), crm: JSON.parse(JSON.stringify(CANON.crm)) };
}

test('oletus (setActorRoles ei kutsuttu) = rajoittamaton, kuten osissa 1-2', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  const res = await billingClient.call('invoices.issue', { invoice_id: 'nonexistent', expected_version: 1 });
  // NOT_FOUND eikä FORBIDDEN -> rooli ei estänyt, pelkkä olemattoman laskun virhe
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('viewer-rooli: saa lukea mutta ei luoda luonnosta eikä vahvistaa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['viewer']);

  const list = await billingClient.call('products.list', {});
  assert.equal(list.ok, true, 'viewer saa listata tuotteet');

  const invList = await billingClient.call('invoices.list', { account_id: 'ID99990001' });
  assert.equal(invList.ok, true, 'viewer saa listata laskut');

  const create = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [{ product_id: tables.Products[0].product_id, quantity_milli: 1000 }] });
  assert.equal(create.ok, false);
  assert.equal(create.error.code, 'FORBIDDEN', 'viewer ei saa luoda luonnosta');

  const save = await billingClient.call('products.save', { product: { sku: 'X', name: 'X', unit: 'kpl', unit_net_cents: 100, vat_bps: 2550 } });
  assert.equal(save.ok, false);
  assert.equal(save.error.code, 'FORBIDDEN', 'viewer ei saa tallentaa tuotetta');
});

test('editor-rooli: saa luoda ja päivittää luonnoksen mutta ei vahvistaa', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['editor']);

  const create = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [{ product_id: tables.Products[0].product_id, quantity_milli: 1000 }] });
  assert.equal(create.ok, true, 'editor saa luoda luonnoksen');

  const issue = await billingClient.call('invoices.issue', { invoice_id: create.data.invoice.invoice_id, expected_version: create.data.version });
  assert.equal(issue.ok, false);
  assert.equal(issue.error.code, 'FORBIDDEN', 'editor ei saa vahvistaa (vain approver)');
});

test('approver-rooli: saa vahvistaa valmiin luonnoksen (jonka editor loi)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['editor']);
  const create = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [{ product_id: tables.Products[0].product_id, quantity_milli: 1000 }] });
  assert.equal(create.ok, true);

  const ready=await billingClient.call('invoices.updateDraft',{invoice_id:create.data.invoice.invoice_id,expected_version:create.data.version,patch:{service_from:'2027-01-01'}});
  assert.equal(ready.ok,true);
  billingClient.setActorRoles(['approver']);
  const issue = await billingClient.call('invoices.issue', { invoice_id: ready.data.invoice.invoice_id, expected_version: ready.data.version });
  assert.equal(issue.ok, true, 'approver saa vahvistaa');
  assert.equal(issue.data.invoice.state, 'ISSUED');

  const createAsApprover = await billingClient.call('invoices.createDraft', { account_id: 'ID99990001', currency: 'EUR', rows: [{ product_id: tables.Products[0].product_id, quantity_milli: 1000 }] });
  assert.equal(createAsApprover.ok, false);
  assert.equal(createAsApprover.error.code, 'FORBIDDEN', 'approver ei saa luoda luonnosta (vain editor)');
});

test('account.summary ei ole roolisuojattu (ei vielä Core.gs:ssäkään)', async () => {
  const { tables, crm } = freshFixture();
  billingClient.useMockFixture(tables, crm);
  billingClient.setActorRoles(['viewer']);
  const res = await billingClient.call('account.summary', { account_id: 'ID99990001' });
  assert.equal(res.ok, true);
  billingClient.setActorRoles(null); // palauta rajoittamattomaksi seuraaville testitiedostoille
});
