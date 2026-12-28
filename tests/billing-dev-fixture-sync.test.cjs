// billing/client/billing-dev-fixture.js sisältää KÄSIN kopioidun
// kaksoiskappaleen tests/fixtures/billing/scenarios-v1.json:n "tables"-
// ja "crm"-kentistä (crm.html ei voi fetchata tests/-hakemistoa
// ajonaikaisesti, ks. billing-dev-fixture.js:n oma kommentti). Tämä testi
// estää kopion hiljaisen vanhenemisen: poimii literaalit tiedoston
// tekstistä (kirjoitettu tarkoituksella täysin JSON-yhteensopivaksi) ja
// vertaa niitä kanoniseen fixtureen.
//
// Settings-taulu on erikseen tarkistettu "sisältää vähintään" -periaatteella
// (ei tarkka equal): dev-fixture tarvitsee muutaman UI:n draft/issue-
// virtaa varten lisäasetuksen (payment_term_days, seller, invoice_prefix,
// next_invoice_number) joita kanoninen sopimusfixture ei vielä määrittele
// — nämä ovat puhtaasti lisäyksiä, eivät korvaa mitään kanonista riviä.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function extractLiteral(src, varName) {
  const re = new RegExp('var ' + varName + ' = (\\{[\\s\\S]*?\\n  \\});');
  const match = src.match(re);
  assert.ok(match, varName + '-literaali löytyi tiedostosta');
  return JSON.parse(match[1]);
}

test('billing-dev-fixture.js:n taulut ja crm-data täsmäävät kanoniseen scenarios-v1.json:iin', () => {
  const src = fs.readFileSync(path.join(__dirname, '../billing/client/billing-dev-fixture.js'), 'utf8');
  const embeddedTables = extractLiteral(src, 'BILLING_DEV_FIXTURE_TABLES');
  const embeddedCrm = extractLiteral(src, 'BILLING_DEV_FIXTURE_CRM');
  const canon = require('./fixtures/billing/scenarios-v1.json');

  for (const table of Object.keys(canon.tables)) {
    if (table === 'Settings') continue;
    assert.deepEqual(embeddedTables[table], canon.tables[table], `${table}: dev-fixture eroaa kanonisesta — päivitä billing-dev-fixture.js`);
  }
  // Settings: jokainen kanoninen rivi (key:llä) on läsnä ja identtinen;
  // dev-fixture saa sisältää LISÄKSI muita avaimia.
  for (const row of canon.tables.Settings) {
    const match = embeddedTables.Settings.find(r => r.key === row.key);
    assert.ok(match, `Settings.${row.key} puuttuu dev-fixturesta`);
    assert.deepEqual(match, row, `Settings.${row.key} eroaa kanonisesta`);
  }
  assert.deepEqual(embeddedCrm, canon.crm, 'BILLING_DEV_FIXTURE_CRM eroaa kanonisen fixturen "crm"-kentästä');
});
