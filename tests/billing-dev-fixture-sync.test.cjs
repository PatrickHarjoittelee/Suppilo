// billing/client/billing-dev-fixture.js sisältää KÄSIN kopioidun
// kaksoiskappaleen tests/fixtures/billing/scenarios-v1.json:n "tables"-
// kentästä (crm.html ei voi fetchata tests/-hakemistoa ajonaikaisesti,
// ks. billing-dev-fixture.js:n oma kommentti). Tämä testi estää kopion
// hiljaisen vanhenemisen: poimii BILLING_DEV_FIXTURE_TABLES-literaalin
// tekstistä (se on kirjoitettu tarkoituksella täysin JSON-yhteensopivaksi)
// ja vertaa sitä kanoniseen fixtureen.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('billing-dev-fixture.js:n taulut täsmäävät kanoniseen scenarios-v1.json:iin', () => {
  const src = fs.readFileSync(path.join(__dirname, '../billing/client/billing-dev-fixture.js'), 'utf8');
  const match = src.match(/var BILLING_DEV_FIXTURE_TABLES = (\{[\s\S]*?\n  \});/);
  assert.ok(match, 'BILLING_DEV_FIXTURE_TABLES-literaali löytyi tiedostosta');
  const embedded = JSON.parse(match[1]);
  const canonical = require('./fixtures/billing/scenarios-v1.json').tables;
  assert.deepEqual(embedded, canonical, 'crm.html:n dev-fixture on eri kuin kanoninen sopimusfixture — päivitä billing-dev-fixture.js');
});
