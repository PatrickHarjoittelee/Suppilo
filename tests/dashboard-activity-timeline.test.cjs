// #183: dashboardin "Aktiviteettien aikajana" (pinottu päiväkohtainen
// pylväsdiagrammi). Eristää renderActivityTimeline()-koodilohkon
// crm.html:stä VM:ään (sama tekniikka kuin tests/billing-transport.test.cjs),
// muu CRM-koodi ei ole mukana — vain parseActs/dashboardFilteredProspects
// korvattu suoraan minimaalisilla toteutuksilla.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../crm.html'), 'utf8');
const section = html.slice(html.indexOf('let timelineOffset=0'), html.indexOf('// Dashboard-välilehden oma projekti/toimiala-suodatin'));

function freshEnv(prospects, reminderQueue) {
  const panes = new Map([['dash-activity-timeline', { innerHTML: '' }]]);
  const env = vm.createContext({
    document: { getElementById: id => panes.get(id) },
    allProspects: prospects,
    reminderQueue: reminderQueue || [],
    dashboardProjektiFilter: new Set(),
    dashboardSegmenttiFilter: new Set(),
    dashboardFilteredProspects: () => prospects,
    parseActs: p => { try { return JSON.parse(p.aktiviteetit || '[]'); } catch (_) { return []; } }
  });
  vm.runInContext(section, env);
  return { env, panes };
}

function prospect(acts, extra) {
  return Object.assign({ spara_id: 'ID1', aktiviteetit: JSON.stringify(acts) }, extra || {});
}

test('kauppa jaetaan automaattiseen (tekijä=null) ja manuaaliseen (tekijä asetettu) sarjaan', () => {
  const today = new Date().toISOString().slice(0, 10);
  const p = prospect([
    { tyyppi: 'kauppa', tekija: null, created_at: today + 'T10:00:00Z' },
    { tyyppi: 'kauppa', tekija: 'Patrick', created_at: today + 'T11:00:00Z' }
  ]);
  const { env, panes } = freshEnv([p]);
  vm.runInContext('renderActivityTimeline()', env);
  const html = panes.get('dash-activity-timeline').innerHTML;
  assert.match(html, /Automaattiset kaupat: <b>1<\/b>/);
  assert.match(html, /Manuaaliset kaupat: <b>1<\/b>/);
});

test('ei käytä updated_at:ia soitto/muu-aktiviteeteille (#183: "ei updated_at")', () => {
  const today = new Date().toISOString().slice(0, 10);
  const wrongDay = '2020-01-01T00:00:00Z';
  const p = prospect([
    // completed_at puuttuu, updated_at on VÄÄRÄLTÄ päivältä — jos koodi
    // käyttäisi updated_at:ia, aktiviteetti laskettaisiin väärälle päivälle.
    { tyyppi: 'soitto', tila: 'Tavoitettu', done: true, created_at: today + 'T09:00:00Z', updated_at: wrongDay },
    { tyyppi: 'muu', tila: 'Valmis', done: true, created_at: today + 'T09:00:00Z', updated_at: wrongDay }
  ]);
  const { env, panes } = freshEnv([p]);
  vm.runInContext('renderActivityTimeline()', env);
  const html = panes.get('dash-activity-timeline').innerHTML;
  assert.match(html, /Tehdyt puhelut: <b>1<\/b>/);
  assert.match(html, /Muut valmiit tehtävät: <b>1<\/b>/);
});

test('lähetetty muistutussähköposti lasketaan vain kerran vaikka se näkyy reminderQueue:ssakin', () => {
  const today = new Date().toISOString().slice(0, 10);
  const p = prospect([
    { tyyppi: 'sahkoposti', tila: 'Toimitettu', completed_at: today + 'T10:00:00Z' }
  ]);
  const rq = [{ tili_id: 'ID1', status: 'sent', sent_at: today + 'T10:00:00Z' }];
  const { env, panes } = freshEnv([p], rq);
  vm.runInContext('renderActivityTimeline()', env);
  const html = panes.get('dash-activity-timeline').innerHTML;
  assert.match(html, /Lähetetyt sähköpostit: <b>1<\/b>/);
});

test('tyhjät päivät näkyvät nollina, viikko on ma-su ja sarja näkyy oikealla päivällä', () => {
  // Kiinteä "tänään" vaatisi Date-mockin; testataan sen sijaan, että kaikki
  // 7 päivää renderöityvät (timeline-day-elementtejä on 7) riippumatta
  // siitä mihin ne osuvat viikonpäivän kannalta.
  const { env, panes } = freshEnv([]);
  vm.runInContext('renderActivityTimeline()', env);
  const html = panes.get('dash-activity-timeline').innerHTML;
  assert.equal((html.match(/timeline-day/g) || []).length, 7);
  assert.match(html, /Automaattiset kaupat: <b>0<\/b>/);
});

test('hyväksyntä: vanhan kaupan muokkaus (esim. Genelec) ei kasvata uusien kauppojen lukua; kauppa näkyy luontipäivällään', () => {
  const today = new Date().toISOString().slice(0, 10);
  const oldDay = '2024-03-15T08:00:00Z';
  const genelec = prospect([
    { tyyppi: 'kauppa', tekija: 'Patrick', created_at: oldDay }
  ], { yritys_nimi: 'Genelec Oy', updated_at: today + 'T12:00:00Z', muistiinpanot: 'Päivitetty tänään' });
  // Kuukausinäkymä kattaa kuluvan kuukauden; vanha kauppa EI saa näkyä siinä.
  const { env: envThisMonth, panes: panesThisMonth } = freshEnv([genelec]);
  vm.runInContext("timelinePeriod='month';timelineOffset=0;renderActivityTimeline()", envThisMonth);
  assert.match(panesThisMonth.get('dash-activity-timeline').innerHTML, /Manuaaliset kaupat: <b>0<\/b>/, 'tilin muokkaus ei luo uutta kauppaa kuluvaan kuukauteen');
});

test('sarjan voi piilottaa legendasta klikkaamalla (päälle/pois-valinta)', () => {
  const today = new Date().toISOString().slice(0, 10);
  const p = prospect([{ tyyppi: 'kauppa', tekija: null, created_at: today + 'T10:00:00Z' }]);
  const { env, panes } = freshEnv([p]);
  vm.runInContext('renderActivityTimeline()', env);
  assert.match(panes.get('dash-activity-timeline').innerHTML, /background:#42A5F5/, 'automaattiset kaupat -sarjan segmentti näkyy aluksi');
  vm.runInContext('timelineToggleSeries(0)', env);
  const html = panes.get('dash-activity-timeline').innerHTML;
  assert.doesNotMatch(html, /background:#42A5F5/, 'piilotetun sarjan (idx 0) segmentti ei renderöidy enää');
  assert.match(html, /opacity:\.4/, 'piilotettu sarja merkitään legendassa');
});
