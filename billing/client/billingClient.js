// billingClient: yhteinen transportista riippumaton adapteri (ks.
// docs/billing/README.md §3 "Palvelusopimus #205/#206/#207/#204/#208",
// PR #210). billingClient.call(method, params, options) palauttaa aina
// Promisen joka resolvoituu muotoon
//   {ok:true, data, request_id, api_version:1}
// tai
//   {ok:false, error:{code,message,field_errors?,retryable?}, request_id, api_version:1}
// — koskaan ei hylätä (reject), jotta UI ei tarvitse kahta erillistä
// virhepolkua (throw vs. {ok:false}).
//
// Tämä tiedosto EI tiedä mistä data tulee: #203 kytkee myöhemmin oikean
// Apps Script -transportin (google.script.run.billingRpc). Toistaiseksi
// mukana on vain createMockTransport(tables, crm) — laskee vastaukset
// suoraan synteettisestä testiaineistosta. Rahalaskenta (money/totals),
// laskun tilasiirtymät JA metodikohtainen roolivaatimus (ROLES, ks. alla)
// on tarkoituksella kirjoitettu samoilla säännöillä kuin
// billing/server/Core.gs, jotta käytös ei muutu kun #203 kytkee oikean
// transportin tilalle — TÄMÄ EI OLE Core.gs:n täydellinen kopio: ei
// BillingAccess-taulun/oikean käyttäjätunnistuksen varaista tarkistusta
// (setActorRoles on puhtaasti testaus-/UI-kehitystyökalu, ei
// turvamekanismi), ei Operations-pohjaista idempotenttia
// uudelleenyritystä, ei RESERVED/ISSUING-välitilaa. Nämä ovat palvelimen
// omia turvamekanismeja (#203), joita selainmockissa ei ole mielekästä
// jäljitellä — UI:n kannalta merkityksellinen käyttäytyminen (summat,
// validointi, DRAFT→ISSUED-siirtymä, FORBIDDEN väärällä roolilla) on
// sama. Ei tuotantolähetyksiä, ei oikeita maksutietoja.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.billingClient = factory();
})(typeof self !== 'undefined' ? self : this, function createBillingClient() {
  'use strict';

  function uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function errResult(code, message, extra) {
    var error = { code: code, message: message };
    if (extra) Object.keys(extra).forEach(function (k) { error[k] = extra[k]; });
    return { ok: false, error: error };
  }
  // Pelkkä merkki errResult():n heittämiseksi try/catch-ketjun läpi
  // (ks. run()) — ei koskaan näy UI:lle sellaisenaan.
  function BillingMockError(result) { this.result = result; }

  function sum(rows, field) {
    return rows.reduce(function (a, r) { return a + (r[field] || 0); }, 0);
  }

  // Sama pyöristys (round-half-away-from-zero) kuin Core.gs:n money()/
  // schema-v1.json:n "Rahalaskenta"-kappaleessa. BigInt koska 1000/10000
  // -jakajilla tavallinen Number-kertolasku voisi pyöristyä väärin isoilla
  // summilla.
  function rounded(x, y) { return Number((2n * BigInt(x) + BigInt(y)) / (2n * BigInt(y))); }
  function money(r, sign) {
    sign = sign || 1;
    var base = rounded(BigInt(r.quantity_milli) * BigInt(r.unit_net_cents), 1000n);
    var net = rounded(BigInt(base) * BigInt(10000 - (r.discount_bps || 0)), 10000n);
    var vat = rounded(BigInt(net) * BigInt(r.vat_bps), 10000n);
    return { net_cents: sign * net, vat_cents: sign * vat, gross_cents: sign * (net + vat) };
  }
  function rowTotals(rows) {
    return { net_cents: sum(rows, 'net_cents'), vat_cents: sum(rows, 'vat_cents'), gross_cents: sum(rows, 'gross_cents') };
  }

  // ── Mock-transport ──────────────────────────────────────────────────────
  // tables: sama muoto kuin tests/fixtures/billing/scenarios-v1.json:n
  // "tables"-kenttä. crm: valinnainen {accounts,contacts,deals} — samassa
  // muodossa kuin fixturen "crm"-kenttä — käytetään laskuluonnoksen
  // ostaja-snapshotin täyttöön (vrt. Core.gs:n e.crm.getCrmAccount).
  // Kutsujan VASTUULLA on että tables on sama olio joka annettiin
  // useMockFixture():lle — mock MUUTTAA sitä paikallaan (push/splice),
  // jotta peräkkäiset kutsut (luo luonnos → esikatsele → vahvista)
  // näkevät toistensa muutokset saman sivulatauksen aikana.
  function createMockTransport(tables, crm) {
    var T = tables || {};
    crm = crm || {};
    function table(name) { if (!T[name]) T[name] = []; return T[name]; }
    function byId(name, idField, id) {
      return table(name).find(function (r) { return r[idField] === id; });
    }
    function must(name, idField, id, message) {
      var r = byId(name, idField, id);
      if (!r) throw new BillingMockError(errResult('NOT_FOUND', message || 'Tietuetta ei löydy'));
      return r;
    }
    function fail(code, message, extra) { throw new BillingMockError(errResult(code, message, extra)); }
    function setting(key) { var s = byId('Settings', 'key', key); return s ? s.value_json : undefined; }
    function page(items, params) {
      var limit = Math.min(100, Math.max(1, (params && params.limit) || 50));
      var start = (params && params.cursor != null) ? Number(params.cursor) : 0;
      return { items: items.slice(start, start + limit), next_cursor: (start + limit < items.length) ? String(start + limit) : null };
    }

    // balance = gross_original + sum(issued_credits.gross) - sum(posted_allocations.amount)
    // — täsmälleen schema-v1.json:n "Saldot lasketaan vain..." -sääntö.
    function invoiceBalance(invoice) {
      var credits = table('CreditNotes')
        .filter(function (c) { return c.original_invoice_id === invoice.invoice_id; })
        .map(function (c) { return byId('Invoices', 'invoice_id', c.credit_invoice_id); })
        .filter(function (c) { return c && c.state === 'ISSUED'; });
      var allocations = table('PaymentAllocations').filter(function (a) { return a.invoice_id === invoice.invoice_id; });
      return invoice.gross_cents + sum(credits, 'gross_cents') - sum(allocations, 'amount_cents');
    }

    function helsinkiToday() {
      var p = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Helsinki',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
      var get = function(k) { return p.find(function(x){return x.type===k;}).value; };
      return get('year')+'-'+get('month')+'-'+get('day');
    }
    function activeSubscription(sub, asOf, accountId) {
      var c = byId('Contracts','contract_id',sub.contract_id);
      var active = function(x){return x && x.status==='ACTIVE' && x.start_on<=asOf && (!x.end_on||x.end_on>=asOf);};
      return active(sub) && active(c) && (!sub.resumed_on||sub.resumed_on<=asOf) && (!accountId||c.account_id===accountId);
    }
    function monthlyNetCents(sub) {
      var net = money(sub).net_cents;
      return sub.cadence === 'ANNUAL' ? rounded(BigInt(net),12n) : net;
    }
    function annualNetCents(sub) {
      var net=money(sub).net_cents;
      return sub.cadence==='ANNUAL'?net:net*12;
    }

    function accountSummary(params) {
      var accountId = params && params.account_id;
      if (!accountId) return errResult('VALIDATION', 'account_id puuttuu', { field_errors: { account_id: 'required' } });
      var asOf = (params && params.as_of) || helsinkiToday();

      var invoices = table('Invoices').filter(function (i) { return i.account_id === accountId; });
      if (!invoices.length&&!table('Contracts').some(function(c){return c.account_id===accountId;})) return { ok: true, data: { totals: null, account_ref: accountId } };

      var issuedInvoices = invoices.filter(function (i) { return i.state === 'ISSUED' && i.kind === 'INVOICE'; });
      var issuedAll = invoices.filter(function (i) { return i.state === 'ISSUED'; });

      var openCents = 0, overdueCents = 0, disputedCents = 0, creditBalanceCents = 0;
      issuedInvoices.forEach(function (inv) {
        var balance = invoiceBalance(inv);
        if (inv.dispute_state === 'DISPUTED' && balance>0) { disputedCents += balance; return; }
        if (balance > 0) {
          openCents += balance;
          if (inv.due_date && inv.due_date < asOf) overdueCents += balance;
        } else if (balance < 0) {
          creditBalanceCents += -balance;
        }
      });

      var yearNetCents = sum(issuedAll.filter(function (i) { return i.issue_date && i.issue_date.slice(0, 4) === asOf.slice(0, 4); }), 'net_cents');

      var subs = table('Subscriptions').filter(function(s){return activeSubscription(s,asOf,accountId);});
      var mrrNetCents = subs.reduce(function (a, s) { return a + monthlyNetCents(s); }, 0);
      var arrNetCents = subs.reduce(function (a, s) { return a + annualNetCents(s); }, 0);
      var nextChargeOn = subs.map(function (s) { return s.next_charge_on; }).filter(Boolean).sort()[0] || null;

      return {
        ok: true,
        data: {
          totals: {
            invoiced_net_cents: sum(issuedAll, 'net_cents'),
            invoiced_gross_cents: sum(issuedAll, 'gross_cents'),
            open_cents: openCents,
            overdue_cents: overdueCents,
            disputed_cents: disputedCents,
            credit_balance_cents: creditBalanceCents,
            year_net_cents: yearNetCents,
            mrr_net_cents: mrrNetCents,
            arr_net_cents: arrNetCents,
            next_charge_on: nextChargeOn
          },
          account_ref: accountId
        }
      };
    }

    // #208 osa 1: myyntireskontran yhteenveto KAIKKIEN tilien yli (ei vain
    // yhden — eri asia kuin account.summary). Samat laskukaavat kuin
    // account.summary mutta aggregoituna. Ei virallisessa v1-sopimuksessa,
    // sama tilanne kuin account.summary: puhdas UI-mukavuusmetodi.
    function reskontraSummary(params) {
      var asOf = (params && params.as_of) || helsinkiToday();
      var invoices = table('Invoices').filter(function (i) { return i.state === 'ISSUED' && i.kind === 'INVOICE'; });
      var openCents = 0, overdueCents = 0, disputedCents = 0;
      var forecast = { overdue: 0, d30: 0, d60: 0, d90plus: 0 };
      invoices.forEach(function (inv) {
        var balance = invoiceBalance(inv);
        if (inv.dispute_state === 'DISPUTED' && balance>0) { disputedCents += balance; return; }
        if (balance <= 0) return;
        openCents += balance;
        if (!inv.due_date) return;
        if (inv.due_date < asOf) { overdueCents += balance; forecast.overdue += balance; return; }
        var days = Math.round((new Date(inv.due_date) - new Date(asOf)) / 86400000);
        if (days <= 30) forecast.d30 += balance;
        else if (days <= 60) forecast.d60 += balance;
        else forecast.d90plus += balance;
      });
      var activeSubs = table('Subscriptions').filter(function(s){return activeSubscription(s,asOf);});
      var mrrNetCents = activeSubs.reduce(function(a,s){return a+monthlyNetCents(s);},0);
      var arrNetCents = activeSubs.reduce(function(a,s){return a+annualNetCents(s);},0);
      // Kohdistamattomien jono (#208: "...ja kohdistamattomien jono") — maksut
      // joiden kohdistukset eivät vielä kata koko summaa.
      var unallocated = table('Payments').filter(function (pm) { return pm.status === 'POSTED'; }).map(function (pm) {
        var allocated = sum(table('PaymentAllocations').filter(function (a) { return a.payment_id === pm.payment_id; }), 'amount_cents');
        return { payment_id: pm.payment_id, amount_cents: pm.amount_cents, remaining_cents: pm.amount_cents - allocated, reference: pm.reference, booking_date: pm.booking_date };
      }).filter(function (pm) { return pm.remaining_cents > 0; });
      return {
        ok: true,
        data: {
          as_of: asOf, open_cents: openCents, overdue_cents: overdueCents, disputed_cents: disputedCents,
          forecast_cents: forecast, mrr_net_cents: mrrNetCents, arr_net_cents: arrNetCents,
          open_invoice_count: invoices.filter(function (i) { return invoiceBalance(i) > 0; }).length,
          unallocated_payments: !activeRoles||activeRoles.includes('accountant')?unallocated:[]
        }
      };
    }

    // ── Tuoterekisteri ────────────────────────────────────────────────────
    function productsList(params) {
      var items = table('Products').filter(function (x) { return !(params && params.active_only) || x.active; });
      return { ok: true, data: page(items, params) };
    }
    function productsSave(params) {
      var x = params && params.product;
      if (!x || typeof x !== 'object') fail('VALIDATION', 'product puuttuu');
      var prior = x.product_id ? byId('Products', 'product_id', x.product_id) : null;
      if (prior && prior.version !== params.expected_version) fail('CONFLICT', 'Tuotteen versio muuttunut');
      if (!x.sku || !x.name || !x.unit) fail('VALIDATION', 'sku, name ja unit ovat pakollisia');
      if (!Number.isSafeInteger(x.unit_net_cents) || x.unit_net_cents < 0) fail('VALIDATION', 'unit_net_cents puuttuu tai on virheellinen');
      if (!Number.isSafeInteger(x.vat_bps) || x.vat_bps < 0 || x.vat_bps > 10000) fail('VALIDATION', 'vat_bps puuttuu tai on virheellinen');
      if (table('Products').some(function (y) { return y.sku === x.sku && y.product_id !== prior?.product_id; })) fail('DUPLICATE', 'Tuotekoodi on jo käytössä');
      var product = {
        product_id: (prior && prior.product_id) || uuid(), sku: x.sku, name: x.name, description: x.description || null,
        unit: x.unit, unit_net_cents: x.unit_net_cents, vat_bps: x.vat_bps, tax_code: x.tax_code || 'FI_STANDARD',
        active: x.active !== false, version: ((prior && prior.version) || 0) + 1
      };
      if (prior) { Object.assign(prior, product); } else { table('Products').push(product); }
      return { ok: true, data: { product: product } };
    }

    // ── Laskuluonnos ──────────────────────────────────────────────────────
    function rowsFor(invoiceId) {
      return table('InvoiceRows').filter(function (r) { return r.invoice_id === invoiceId; }).sort(function (a, b) { return a.row_no - b.row_no; });
    }
    function invoiceResult(inv) {
      var rows = rowsFor(inv.invoice_id);
      return { invoice: inv, rows: rows, version: inv.version, totals: rowTotals(rows) };
    }
    function buildRows(invoiceId, input) {
      if (!Array.isArray(input) || !input.length || input.length > 40) fail('VALIDATION', 'Laskurivejä oltava 1-40');
      return input.map(function (r, n) {
        var product = r.product_id ? must('Products', 'product_id', r.product_id, 'Tuotetta ei löydy') : null;
        var vatBps = r.vat_bps != null ? r.vat_bps : (product && product.vat_bps);
        var taxCode = r.tax_code || (product && product.tax_code) || 'FI_STANDARD';
        if (vatBps == null || !Number.isSafeInteger(vatBps) || vatBps < 0 || vatBps > 10000) fail('VALIDATION', 'vat_bps puuttuu riviltä ' + (n + 1));
        var line = {
          row_id: uuid(), invoice_id: invoiceId, row_no: n + 1, product_id: (product && product.product_id) || null,
          subscription_id: null, period_key: null, original_row_id: null,
          description: r.description || (product && product.name) || fail('VALIDATION', 'description puuttuu riviltä ' + (n + 1)),
          unit: r.unit || (product && product.unit) || 'kpl',
          quantity_milli: Number.isSafeInteger(r.quantity_milli) && r.quantity_milli > 0 ? r.quantity_milli : fail('VALIDATION', 'quantity_milli puuttuu tai on virheellinen riviltä ' + (n + 1)),
          unit_net_cents: r.unit_net_cents != null ? r.unit_net_cents : (product && product.unit_net_cents),
          discount_bps: r.discount_bps || 0, vat_bps: vatBps, tax_code: taxCode,
          period_start: null, period_end_exclusive: null
        };
        if (!Number.isSafeInteger(line.unit_net_cents) || line.unit_net_cents < 0) fail('VALIDATION', 'unit_net_cents puuttuu riviltä ' + (n + 1));
        return Object.assign(line, money(line, 1));
      });
    }
    function setRows(inv, rows) {
      T.InvoiceRows = table('InvoiceRows').filter(function (r) { return r.invoice_id !== inv.invoice_id; }).concat(rows);
      Object.assign(inv, rowTotals(rows));
    }
    function buyerSnapshotFrom(accountId) {
      var a = (crm.accounts || []).find(function (x) { return x.spara_id === accountId; });
      if (!a) fail('NOT_FOUND', 'CRM-tiliä ei löydy');
      return { name: a.juridinen_yhtio || a.yritys_nimi, tax_id: a.y_tunnus || '', address: a.osoite || '', postal_code: a.postinumero || '', city: a.kaupunki || '', country: 'FI' };
    }
    function accountName(accountId) {
      var a = (crm.accounts || []).find(function (x) { return x.spara_id === accountId; });
      return a ? (a.juridinen_yhtio || a.yritys_nimi) : accountId;
    }
    // account_id on valinnainen (#208 osa 1: myyntireskontra tarvitsee
    // listan KAIKKIEN tilien avoimista laskuista, ei vain yhden tilin).
    // Säilyttää taaksepäinyhteensopivuuden: account_id annettuna käytös
    // on täsmälleen sama kuin #205:ssä (vain sen tilin laskut).
    function invoicesList(params) {
      var p = params || {};
      var items = table('Invoices').filter(function (i) {
        if (p.account_id && i.account_id !== p.account_id) return false;
        if (p.state && i.state !== p.state) return false;
        return true;
      }).map(function (i) { return Object.assign({ account_name: accountName(i.account_id), balance_cents: openBalanceOrNull(i) }, i); });
      return { ok: true, data: page(items, p) };
    }
    // null laskulle jolla ei vielä ole saldokäsitettä (luonnos/hyvitys itse) —
    // sama ehto molemmissa kutsupaikoissa (invoicesGet, invoicesList).
    function openBalanceOrNull(inv) { return (inv.kind === 'INVOICE' && inv.state === 'ISSUED') ? invoiceBalance(inv) : null; }
    function invoicesGet(params) {
      var inv = must('Invoices', 'invoice_id', params && params.invoice_id);
      var out = invoiceResult(inv);
      var creditLinks = table('CreditNotes').filter(function (c) { return c.original_invoice_id === inv.invoice_id || c.credit_invoice_id === inv.invoice_id; });
      out.credit_links = creditLinks; out.dispatches = table('Dispatches').filter(function (d) { return d.invoice_id === inv.invoice_id; }); out.balance = openBalanceOrNull(inv);
      return { ok: true, data: out };
    }
    function invoiceReminderCheck(params) {
      var inv=must('Invoices','invoice_id',params.invoice_id),balance=openBalanceOrNull(inv),day=helsinkiToday();
      var reason=balance==null?'NOT_ISSUED':balance<=0?'NO_BALANCE':inv.dispute_state==='DISPUTED'?'DISPUTED':!inv.due_date||inv.due_date>=day?'NOT_OVERDUE':null;
      return {ok:true,data:{eligible:reason===null,reason:reason,balance:balance,as_of:day,simulated:true,delivery_count:0}};
    }
    function invoicesCreateDraft(params) {
      var p = params || {};
      if (!p.account_id) fail('VALIDATION', 'account_id puuttuu');
      if (p.currency !== 'EUR') fail('VALIDATION', 'Vain EUR tuettu v1:ssä');
      var buyer = buyerSnapshotFrom(p.account_id);
      var paymentTermDays = Number.isSafeInteger(setting('payment_term_days')) ? setting('payment_term_days') : 14;
      var today = new Date().toISOString().slice(0, 10);
      var due = new Date(today + 'T00:00:00Z'); due.setUTCDate(due.getUTCDate() + paymentTermDays);
      var inv = {
        invoice_id: uuid(), kind: 'INVOICE', state: 'DRAFT', version: 1, account_id: p.account_id,
        source_account_id: p.source_account_id || null, deal_account_id: p.deal_account_id || null, deal_id: p.deal_id || null,
        recipient_contact_id: p.recipient_contact_id || null, currency: 'EUR',
        seller_snapshot_json: setting('seller') || { name: 'Testimyyjä', tax_id: 'TEST-ONLY', country: 'FI' },
        buyer_snapshot_json: buyer, recipient_snapshot_json: null,
        invoice_number: null, reference: null, issue_date: null, due_date: due.toISOString().slice(0, 10),
        service_from: null, service_through: null, order_ref: null,
        net_cents: 0, vat_cents: 0, gross_cents: 0, dispute_state: 'NONE'
      };
      var rows = buildRows(inv.invoice_id, p.rows);
      table('Invoices').push(inv); setRows(inv, rows);
      return { ok: true, data: invoiceResult(inv) };
    }
    function validServiceDate(value) {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      var d = new Date(value + 'T00:00:00Z');
      return !isNaN(d) && d.toISOString().slice(0, 10) === value;
    }
    function serviceDateError(inv, allowBlank) {
      if (inv.service_from == null && !inv.service_through && allowBlank) return '';
      if (!validServiceDate(inv.service_from)) return 'Palvelu-/toimituspäivä on pakollinen ja sen on oltava kelvollinen päivämäärä';
      if (inv.service_through != null && (!validServiceDate(inv.service_through) || inv.service_through < inv.service_from)) return 'Virheellinen palvelujakson loppupäivä';
      return '';
    }
    function invoicesUpdateDraft(params) {
      var p = params || {};
      var inv = must('Invoices', 'invoice_id', p.invoice_id);
      if (inv.state !== 'DRAFT') fail('CONFLICT', 'Vain luonnosta voi muokata');
      if (inv.version !== p.expected_version) fail('CONFLICT', 'Laskun versio tai tila muuttunut');
      var rows = p.rows == null ? rowsFor(inv.invoice_id) : buildRows(inv.invoice_id, p.rows);
      var patch = p.patch || {};
      var proposed = Object.assign({}, inv);
      ['due_date','service_from','service_through'].forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(patch,k)) proposed[k] = patch[k];
      });
      var dateError = serviceDateError(proposed,true);
      if (dateError) fail('VALIDATION',dateError);
      if ((inv.kind === 'CREDIT' || rowsFor(inv.invoice_id).some(function(r){return r.subscription_id;})) &&
          (p.rows != null || proposed.service_from !== inv.service_from || proposed.service_through !== inv.service_through)) fail('VALIDATION','Palvelujakso ja rivit ovat lukittu');
      Object.assign(inv,proposed);
      inv.version++;
      setRows(inv, rows);
      return { ok: true, data: invoiceResult(inv) };
    }
    function invoicesPreview(params) {
      var p = params || {};
      var inv = must('Invoices', 'invoice_id', p.invoice_id);
      if (inv.version !== p.expected_version) fail('CONFLICT', 'Versio muuttunut');
      var validation = [];
      var dateError=serviceDateError(inv,false);
      if (inv.state==='DRAFT'&&dateError) validation.push({code:'VALIDATION',message:dateError});
      if (inv.state === 'DRAFT' && !rowsFor(inv.invoice_id).length) validation.push({ code: 'VALIDATION', message: 'Laskulla ei ole rivejä' });
      return { ok: true, data: { snapshot: invoiceResult(inv), totals: rowTotals(rowsFor(inv.invoice_id)), draft_label: inv.state === 'DRAFT' ? 'LUONNOS' : null, validation: validation } };
    }
    function invoicesIssue(params) {
      var p = params || {};
      var inv = must('Invoices', 'invoice_id', p.invoice_id);
      if (inv.state !== 'DRAFT') fail('CONFLICT', 'Vain luonnon voi vahvistaa');
      if (inv.version !== p.expected_version) fail('CONFLICT', 'Versio muuttunut');
      var dateError=serviceDateError(inv,false);
      if (dateError) fail('VALIDATION',dateError);
      if (!rowsFor(inv.invoice_id).length) fail('VALIDATION', 'Laskulla ei ole rivejä');
      var seq = Number.isSafeInteger(setting('next_invoice_number')) ? setting('next_invoice_number') : 900001;
      var prefix = setting('invoice_prefix') || 'TEST-';
      var number = prefix + seq;
      var base = String(seq);
      var digits = base.split('').reverse().map(Number);
      var checksum = (10 - digits.reduce(function (a, d, i) { return a + d * [7, 3, 1][i % 3]; }, 0) % 10) % 10;
      var reference = base + checksum;
      var nextSeqRow = byId('Settings', 'key', 'next_invoice_number');
      if (nextSeqRow) nextSeqRow.value_json = seq + 1; else table('Settings').push({ key: 'next_invoice_number', value_json: seq + 1, version: 1 });
      Object.assign(inv, { state: 'ISSUED', invoice_number: number, reference: reference, issue_date: new Date().toISOString().slice(0, 10), version: inv.version + 1 });
      return { ok: true, data: invoiceResult(inv) };
    }
    function invoicesAbandonDraft(params) {
      var p = params || {};
      var inv = must('Invoices', 'invoice_id', p.invoice_id);
      if (inv.state !== 'DRAFT') fail('CONFLICT', 'Vain luonnoksen voi hylätä');
      if (inv.version !== p.expected_version) fail('CONFLICT', 'Versio muuttunut');
      if (!p.reason) fail('VALIDATION', 'reason puuttuu');
      inv.state = 'ABANDONED'; inv.version++;
      return { ok: true, data: invoiceResult(inv) };
    }

    // ── Suoritukset/kohdistus (#208 osa 2): README §3 "payments.import /
    // payments.allocate" -sopimus. Tuonti on idempotentti
    // (source+external_account_key+external_transaction_id uniikki) — sama
    // tapahtuma uudelleen tuotuna lasketaan duplikaatiksi eikä luo uutta
    // Payments-riviä eikä muuta saldoa (#208:n testivaatimus "Uusintatuonti
    // ei muuta saldoa"). Tuonti yrittää automaattikohdistaa viitteen mukaan
    // avoimeen laskuun; jos ei täsmää, tapahtuma jää kohdistamattomien
    // jonoon (payments.allocate hoitaa loput käsin).
    function paymentsImport(params) {
      var p = params || {};
      if (!p.source || !Array.isArray(p.transactions) || !p.transactions.length) fail('VALIDATION', 'source ja transactions pakollisia');
      var accepted = [], duplicates = [], unmatched = [];
      p.transactions.forEach(function (tx) {
        if (!tx.external_transaction_id || !Number.isSafeInteger(tx.amount_cents) || !tx.booking_date) { fail('VALIDATION', 'Tapahtumalta puuttuu external_transaction_id, amount_cents tai booking_date'); return; }
        var dup = table('Payments').find(function (pm) { return pm.source === p.source && pm.external_account_key === (tx.external_account_key || '') && pm.external_transaction_id === tx.external_transaction_id; });
        if (dup) { duplicates.push(dup.payment_id); return; }
        var payment = {
          payment_id: uuid(), source: p.source, external_account_key: tx.external_account_key || '', external_transaction_id: tx.external_transaction_id,
          currency: tx.currency || 'EUR', amount_cents: tx.amount_cents, booking_date: tx.booking_date, value_date: tx.value_date || tx.booking_date,
          reference: tx.reference || '', status: 'POSTED', reverses_payment_id: null, version: 1, created_at: new Date().toISOString()
        };
        table('Payments').push(payment);
        accepted.push(payment.payment_id);
        var inv = tx.reference ? table('Invoices').find(function (i) { return i.kind === 'INVOICE' && i.state === 'ISSUED' && i.reference === tx.reference; }) : null;
        var bal = inv ? openBalanceOrNull(inv) : null;
        if (inv && bal > 0 && payment.amount_cents > 0) {
          table('PaymentAllocations').push({ allocation_id: uuid(), payment_id: payment.payment_id, invoice_id: inv.invoice_id, amount_cents: Math.min(bal, payment.amount_cents), created_at: new Date().toISOString() });
        } else {
          unmatched.push(payment.payment_id);
        }
      });
      return { ok: true, data: { accepted: accepted, duplicates: duplicates, unmatched: unmatched } };
    }
    function paymentsAllocate(params) {
      var p = params || {};
      var payment = must('Payments', 'payment_id', p.payment_id);
      var inv = must('Invoices', 'invoice_id', p.invoice_id);
      if (inv.version !== p.expected_version) fail('CONFLICT', 'Lasku on muuttunut, hae tuore versio');
      if (!Number.isSafeInteger(p.amount_cents) || p.amount_cents <= 0) fail('VALIDATION', 'amount_cents oltava positiivinen kokonaisluku');
      var allocatedSoFar = sum(table('PaymentAllocations').filter(function (a) { return a.payment_id === payment.payment_id; }), 'amount_cents');
      if (allocatedSoFar + p.amount_cents > payment.amount_cents) fail('VALIDATION', 'Kohdistus ylittäisi maksun kokonaissumman (liikasuoritus kohdistetaan erikseen)');
      if (openBalanceOrNull(inv) == null) fail('VALIDATION', 'Laskulle ei voi kohdistaa suoritusta (ei vahvistettu INVOICE)');
      var allocation = { allocation_id: uuid(), payment_id: payment.payment_id, invoice_id: inv.invoice_id, amount_cents: p.amount_cents, created_at: new Date().toISOString() };
      table('PaymentAllocations').push(allocation);
      inv.version++;
      return { ok: true, data: { allocation: allocation, balance: openBalanceOrNull(inv) } };
    }

    // ── Kirjanpitovienti (#208 osa 2): README §3 "exports.create/exports.get".
    // CSV-kentät ovat EHDOTUS — "Sovi kirjanpitäjän kanssa CSV-kentät" on
    // vielä avoin #208:n tehtävänannossa, ei oikeaa kirjanpitäjää tässä
    // synteettisessä testivaiheessa. Vie VAIN toteutuneen (ISSUED-laskut,
    // POSTED-maksut) — ei DRAFT-luonnoksia eikä tulevia kausilaskuennusteita
    // (#208: "Erota ennuste toteumasta"). Idempotentti per tositetunniste:
    // sama jakso palauttaa aina saman export_id:n/manifestin, ei luo
    // kahta vientiä samalle periodille.
    function csvCell(v) { var s = (v == null ? '' : String(v)).replace(/"/g, '""'); return /[;"\n]/.test(s) ? '"' + s + '"' : s; }
    function buildExportCsv(invoices, payments) {
      var header = ['Tositenumero', 'Pvm', 'Tyyppi', 'Tili', 'Viite', 'Netto', 'ALV', 'Brutto', 'Valuutta'];
      var rows = [header];
      invoices.forEach(function (inv) {
        rows.push([
          inv.invoice_number || inv.invoice_id, inv.issue_date || '', inv.kind === 'CREDIT' ? 'HYVITYS' : 'LASKU',
          inv.account_id, inv.reference || '', (inv.net_cents / 100).toFixed(2), (inv.vat_cents / 100).toFixed(2), (inv.gross_cents / 100).toFixed(2), inv.currency
        ]);
      });
      payments.forEach(function (pm) {
        var allocs = table('PaymentAllocations').filter(function (a) { return a.payment_id === pm.payment_id; });
        var accountId = allocs.length ? (byId('Invoices', 'invoice_id', allocs[0].invoice_id) || {}).account_id || '' : '';
        rows.push([pm.reference || pm.payment_id, pm.booking_date, 'MAKSU', accountId, pm.reference || '', '', '', (pm.amount_cents / 100).toFixed(2), pm.currency]);
      });
      return rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\n');
    }
    function exportsCreate(params) {
      var p = params || {};
      if (!p.period_start || !p.period_end_exclusive) fail('VALIDATION', 'period_start ja period_end_exclusive pakollisia');
      if (p.format && p.format !== 'csv') fail('VALIDATION', 'Tuettu format: csv (ehdotus, vahvistetaan kirjanpitäjän kanssa)');
      var existing = table('ExportBatches').find(function (e) { return e.period_start === p.period_start && e.period_end_exclusive === p.period_end_exclusive; });
      if (existing) return { ok: true, data: JSON.parse(existing.manifest_json) };
      var invoices = table('Invoices').filter(function (i) { return i.state === 'ISSUED' && i.issue_date >= p.period_start && i.issue_date < p.period_end_exclusive; });
      var payments = table('Payments').filter(function (pm) { return pm.status === 'POSTED' && pm.booking_date >= p.period_start && pm.booking_date < p.period_end_exclusive; });
      var exportId = uuid();
      var manifest = {
        export_id: exportId, period_start: p.period_start, period_end_exclusive: p.period_end_exclusive, schema_version: 1,
        created_at: new Date().toISOString(), status: 'READY',
        invoice_ids: invoices.map(function (i) { return i.invoice_id; }), payment_ids: payments.map(function (pm) { return pm.payment_id; }),
        row_count: invoices.length + payments.length, csv_text: buildExportCsv(invoices, payments)
      };
      table('ExportBatches').push({ export_id: exportId, period_start: p.period_start, period_end_exclusive: p.period_end_exclusive, schema_version: 1, created_at: manifest.created_at, status: 'READY', file_id: null, file_hash: null, manifest_json: JSON.stringify(manifest), ack_at: null });
      return { ok: true, data: manifest };
    }
    function exportsGet(params) {
      var p = params || {};
      var row = must('ExportBatches', 'export_id', p.export_id);
      return { ok: true, data: JSON.parse(row.manifest_json) };
    }

    // ── Ostoreskontra (#267): mock-vain-apumetodit, kuten account.summary/
    // reskontra.summary — EI osa billing v1 -sopimusta. Ei vielä oikeaa
    // Gmail/Drive-ajuria (ei Google-tiliä käytettävissä); tämä on
    // täsmäytysosan (saapunut ostokuitti ↔ pankkitapahtuma, "leimaus")
    // tietomalli ja logiikka, testattavissa synteettisellä aineistolla.
    // source_channel lainaa #203:n TEST-harjoittelun evidence-sanaston
    // (ORIGINAL/FORWARDED/REVIEWED_OVERRIDE) yhdenmukaisuuden vuoksi, mutta
    // tämä taulu on tarkoitettu oikealle datalle myöhemmin, ei pelkkä
    // harjoitussandbox.
    function purchaseLedgerListReceipts(params) {
      var p = params || {};
      var rows = table('PurchaseReceipts').slice();
      if (p.status) rows = rows.filter(function (r) { return r.status === p.status; });
      rows.sort(function (a, b) { return (b.received_at || '').localeCompare(a.received_at || ''); });
      return { ok: true, data: { items: rows } };
    }
    function purchaseLedgerListTransactions(params) {
      var p = params || {};
      var rows = table('BankTransactions').slice();
      if (p.status) rows = rows.filter(function (r) { return r.status === p.status; });
      rows.sort(function (a, b) { return (b.booking_date || '').localeCompare(a.booking_date || ''); });
      return { ok: true, data: { items: rows } };
    }
    function purchaseLedgerMatch(params) {
      var p = params || {};
      var receipt = must('PurchaseReceipts', 'receipt_id', p.receipt_id, 'Ostokuittia ei löydy');
      var tx = must('BankTransactions', 'transaction_id', p.transaction_id, 'Pankkitapahtumaa ei löydy');
      if (receipt.version !== p.expected_receipt_version || tx.version !== p.expected_transaction_version) fail('CONFLICT', 'Kuitti tai pankkitapahtuma on muuttunut, hae tuore versio');
      if (receipt.status !== 'UNMATCHED' || tx.status !== 'UNMATCHED') fail('CONFLICT', 'Kuitti tai pankkitapahtuma on jo täsmäytetty');
      if (Number.isSafeInteger(receipt.amount_cents) && receipt.amount_cents !== tx.amount_cents) fail('VALIDATION', 'Kuitin ja pankkitapahtuman summat eivät täsmää');
      var now = new Date().toISOString();
      Object.assign(receipt, { status: 'MATCHED', matched_transaction_id: tx.transaction_id, matched_at: now, version: receipt.version + 1 });
      Object.assign(tx, { status: 'MATCHED', matched_receipt_id: receipt.receipt_id, matched_at: now, version: tx.version + 1 });
      return { ok: true, data: { receipt: receipt, transaction: tx } };
    }
    function purchaseLedgerUnmatch(params) {
      var p = params || {};
      var receipt = must('PurchaseReceipts', 'receipt_id', p.receipt_id, 'Ostokuittia ei löydy');
      if (receipt.version !== p.expected_receipt_version) fail('CONFLICT', 'Kuitti on muuttunut, hae tuore versio');
      if (receipt.status !== 'MATCHED') fail('CONFLICT', 'Kuitti ei ole täsmäytetty');
      var tx = byId('BankTransactions', 'transaction_id', receipt.matched_transaction_id);
      Object.assign(receipt, { status: 'UNMATCHED', matched_transaction_id: null, matched_at: null, version: receipt.version + 1 });
      if (tx) Object.assign(tx, { status: 'UNMATCHED', matched_receipt_id: null, matched_at: null, version: tx.version + 1 });
      return { ok: true, data: { receipt: receipt, transaction: tx || null } };
    }

    // Kirjanpidon kuukausittaiset kuvaajat (myynti/kulut/ALV-saldo).
    // HUOM: vat_balance_cents on YKSINKERTAISTETTU ARVIO (myyntilaskujen ALV
    // miinus ostokuittien ALV), EI oikean kassaperusteisen ALV-moottorin
    // (CashVatOpening.gs ym., yksityinen omistajan Apps Script -ketju)
    // laskelma — sitä ei ole tuotu CRM:n mock-rajapintaan. UI:n pitää
    // merkitä tämä selvästi, jotta sitä ei sekoiteta viralliseen
    // ALV-ilmoitukseen.
    function monthKey(dateStr) { return (dateStr || '').slice(0, 7) || null; }
    function reportsFinancialMonthly() {
      var months = {};
      function bucket(m) {
        if (!months[m]) months[m] = { month: m, sales_net_cents: 0, sales_vat_cents: 0, expenses_cents: 0, expenses_vat_cents: 0 };
        return months[m];
      }
      table('Invoices').filter(function (i) { return i.state === 'ISSUED'; }).forEach(function (i) {
        var m = monthKey(i.issue_date); if (!m) return;
        var b = bucket(m); b.sales_net_cents += i.net_cents || 0; b.sales_vat_cents += i.vat_cents || 0;
      });
      table('PurchaseReceipts').forEach(function (r) {
        if (!Number.isSafeInteger(r.amount_cents)) return; // summa ei vielä poimittu kuitista
        var m = monthKey(r.received_at); if (!m) return;
        var b = bucket(m); b.expenses_cents += r.amount_cents; b.expenses_vat_cents += r.vat_cents || 0;
      });
      var items = Object.keys(months).sort().map(function (m) {
        var b = months[m];
        return Object.assign({ vat_balance_cents: b.sales_vat_cents - b.expenses_vat_cents }, b);
      });
      return { ok: true, data: { items: items, vat_balance_is_estimate: true } };
    }

    var handlers = {
      'account.summary': accountSummary, 'reskontra.summary': reskontraSummary,
      'reports.financialMonthly': reportsFinancialMonthly,
      'products.list': productsList, 'products.save': productsSave,
      'invoices.list': invoicesList, 'invoices.get': invoicesGet, 'invoices.reminderCheck': invoiceReminderCheck,
      'invoices.createDraft': invoicesCreateDraft, 'invoices.updateDraft': invoicesUpdateDraft,
      'invoices.preview': invoicesPreview, 'invoices.issue': invoicesIssue, 'invoices.abandonDraft': invoicesAbandonDraft,
      'payments.import': paymentsImport, 'payments.allocate': paymentsAllocate,
      'exports.create': exportsCreate, 'exports.get': exportsGet,
      'purchaseLedger.listReceipts': purchaseLedgerListReceipts, 'purchaseLedger.listTransactions': purchaseLedgerListTransactions,
      'purchaseLedger.match': purchaseLedgerMatch, 'purchaseLedger.unmatch': purchaseLedgerUnmatch
    };
    // Sama taulukko kuin Core.gs:n roles-olio (vain ne metodit jotka mock
    // toteuttaa); client-mock ei ole serverin authorization-boundary.
    var ROLES = {
      'account.summary':['viewer','editor','approver','accountant'],'reskontra.summary':['viewer','editor','approver','accountant'],
      'products.list': ['viewer', 'editor'], 'products.save': ['editor'],
      'invoices.list': ['viewer', 'editor', 'approver', 'accountant'], 'invoices.get': ['viewer', 'editor', 'approver', 'accountant'],
      'invoices.preview': ['viewer', 'editor', 'approver'], 'invoices.createDraft': ['editor'], 'invoices.updateDraft': ['editor'],
      'invoices.reminderCheck':['approver'], 'invoices.issue': ['approver'], 'invoices.abandonDraft': ['editor', 'approver'],
      'payments.import': ['accountant'], 'payments.allocate': ['accountant'],
      'exports.create': ['accountant'], 'exports.get': ['accountant']
    };
    // null = rajoittamaton (kaikki roolit) — oletus, jotta olemassa oleva
    // UI/testit (osat 1-2) eivät tarvitse mitään roolinvalintaa toimiakseen.
    // setActorRoles(['viewer']) jäljittää oikeasti rajatun käyttäjän #205
    // osan 3 roolitestausta varten.
    var activeRoles = null;
    function setActorRoles(roles) { activeRoles = roles; }
    return Object.assign(function mockTransport(request) {
      var handler = handlers[request.method];
      var result;
      try {
        var required = ROLES[request.method];
        if (handler && required && activeRoles && !activeRoles.some(function (r) { return required.indexOf(r) >= 0; })) {
          throw new BillingMockError(errResult('FORBIDDEN', 'Ei laskutusoikeutta tähän toimintoon (' + request.method + ')'));
        }
        result = handler ? handler(request.params || {}) : errResult('NOT_READY', 'Metodia ei vielä toteutettu mock-transportissa: ' + request.method);
      } catch (e) {
        result = (e instanceof BillingMockError) ? e.result : errResult('INTERNAL', String((e && e.message) || e));
      }
      result.request_id = request.request_id;
      result.api_version = 1;
      return Promise.resolve(result);
    }, { setActorRoles: setActorRoles });
  }

  // ── Julkinen adapteri ───────────────────────────────────────────────────
  var activeTransport = null;

  function setTransport(fn) { activeTransport = fn; }
  function useMockFixture(tables, crm) { activeTransport = createMockTransport(tables, crm); }

  function call(method, params, options) {
    var requestId = (options && options.request_id) || uuid();
    if (!activeTransport) {
      return Promise.resolve({ ok: false, error: { code: 'NOT_READY', message: 'Laskutuspalvelua ei ole vielä liitetty. Testitietoja ei näytetä oikeassa CRM:ssä.' }, request_id: requestId, api_version: 1 });
    }
    var request = { api_version: 1, method: method, request_id: requestId, params: params || {} };
    // Kutsu myös synkronisen poikkeuksen varalta Promisen sisältä.
    // Verkkovirhe tai epäkelpo vastaus EI todista, ettei kirjoitusta tehty.
    var transport = activeTransport;
    function unknownOutcome() {
      return { ok: false, error: { code: 'UNKNOWN_OUTCOME', message: 'Palvelun vastausta ei voitu varmistaa. Tarkista operaation tila ennen uutta pyyntöä.', retryable: false }, request_id: request.request_id, api_version: 1 };
    }
    return Promise.resolve().then(function () { return transport(request); }).then(function (response) {
      if (!response || response.request_id !== request.request_id || response.api_version !== 1 ||
          (response.ok !== true && response.ok !== false) ||
          (response.ok === true && !Object.prototype.hasOwnProperty.call(response, 'data')) ||
          (response.ok === false && (!response.error || typeof response.error.code !== 'string'))) return unknownOutcome();
      return response;
    }, unknownOutcome);
  }

  // Käytettävissä ainoastaan Googlen autentikoidussa HtmlService-sivussa.
  // Pysyvä pyyntötunniste ja payloadin SHA-256, ei asiakas- tai laskudataa
  // tallennukseen. Web Lock serialisoi kirjoituspolun saman originin välilehdillä.
  var readMethods = ['templates.get','pdf.templatePreview','pdf.templateSample','accounts.get','accounts.search','account.summary','reskontra.summary','products.list','invoices.list','invoices.get',
    'invoices.preview','invoices.reminderCheck','dispatches.get','contracts.list','exports.get','operations.get',
    'accounting.journalConfig','accounting.salesProposal','accounting.journalList','accounting.salesJournalSummary','accounting.cashVatPreview','accounting.cashVatInvoicePreview','accounting.cashVatEventProposals','accounting.cashVatTestJournal','accounting.cashVatBankProposal','accounting.cashVatBankReconciliation','accounting.cashVatExceptionEvidence','accounting.purchaseIntakeList','accounting.purchaseIntakeGet','accounting.cashVatPurchaseList','accounting.cashVatPurchaseProposals','accounting.cashVatPurchaseJournal','accounting.cashVatMonthlyReconciliation','accounting.cashVatProductionPreflight','accounting.cashVatOpeningProposal','accounting.cashVatOpeningStatus','accounting.cashVatOpeningSettlementProposals','accounting.previewCashVatOpeningImport','accounting.previewCashVatBankStatement'];
  function createGoogleScriptTransport(scriptRun, platform) {
    if (!scriptRun || typeof scriptRun.withSuccessHandler !== 'function') throw new TypeError('HtmlService-transportti puuttuu');
    var key='suppilo.billing.pending.v1';
    function raw(req) {
      return new Promise(function (resolve,reject) {
        scriptRun.withSuccessHandler(resolve).withFailureHandler(reject).billingRpc(req);
      });
    }
    function failure(req,code,message) {
      return {ok:false,error:{code:code,message:message,retryable:false},request_id:req.request_id,api_version:1};
    }
    function valid(req,r) {
      return r&&r.request_id===req.request_id&&r.api_version===1&&
        ((r.ok===true&&Object.prototype.hasOwnProperty.call(r,'data'))||(r.ok===false&&r.error&&typeof r.error.code==='string'));
    }
    function canonical(x) {
      if(x===null||typeof x!=='object')return JSON.stringify(x);
      if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
      return '{'+Object.keys(x).sort().map(function(k){return JSON.stringify(k)+':'+canonical(x[k]);}).join(',')+'}';
    }
    function access() {
      var p=platform||globalThis;
      var storage=p.storage||p.localStorage,locks=p.locks||p.navigator?.locks,subtle=p.crypto?.subtle;
      if(!storage||!locks||!subtle||!p.TextEncoder)throw Error('Puuttuva pysyvä testitallennus tai välilehtilukko');
      return {storage:storage,locks:locks,subtle:subtle,Encoder:p.TextEncoder};
    }
    function parse(storage) {
      var r=storage.getItem(key);if(!r)return null;
      var q=JSON.parse(r);
      if(!q||typeof q.method!=='string'||!/^([a-f0-9]{64})$/.test(q.fingerprint||'')||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(q.request_id||''))throw Error('Virheellinen palautusmerkintä');
      return q;
    }
    async function lookup(pending) {
      var check={api_version:1,method:'operations.get',request_id:uuid(),params:{request_id:pending.request_id}};
      var status=await raw(check);
      if(!valid(check,status)||(status.ok&&status.data?.request_id!==pending.request_id))throw Error('Epäselvä operaation tila');
      return status;
    }
    async function transport(req) {
      req.params=JSON.parse(JSON.stringify(req.params));
      if(readMethods.includes(req.method))return raw(req);
      var p;
      try{p=access();}catch(e){return failure(req,'CONFIG_MISMATCH','Kirjoitus vaatii pysyvän palautustunnisteen ja välilehtilukon.');}
      return p.locks.request(key, async function(){
        var fingerprint=Array.from(new Uint8Array(await p.subtle.digest('SHA-256',new p.Encoder().encode(canonical({method:req.method,params:req.params}))))).map(function(x){return x.toString(16).padStart(2,'0');}).join('');
        var pending;
        try{pending=parse(p.storage);}catch(e){return failure(req,'UNKNOWN_OUTCOME','Edellisen operaation palautusmerkintä on tarkistettava.');}
        if(pending){
          req.request_id=pending.request_id;
          if(pending.method!==req.method||pending.fingerprint!==fingerprint)
            return failure(req,'UNKNOWN_OUTCOME','Edellinen tallennus on tarkistettava ennen uutta toimintoa.');
          var status=await lookup(pending);
          if(status.ok&&status.data.state==='COMMITTED'){
            p.storage.removeItem(key);
            return {ok:true,data:status.data.result,request_id:req.request_id,api_version:1};
          }
          // Sama pyyntö-ID on turvallinen uusinnassa; ei uutta tunnistetta.
          var safeRetry=(!status.ok&&status.error.code==='NOT_FOUND')||
            (status.ok&&status.data.state==='RESERVED'&&req.method==='invoices.issue');
          if(!safeRetry)return failure(req,'UNKNOWN_OUTCOME','Operaatiota ei voi uusia turvallisesti ennen tarkistusta.');
        }else{
          try{p.storage.setItem(key,JSON.stringify({method:req.method,request_id:req.request_id,fingerprint:fingerprint}));}
          catch(e){return failure(req,'CONFIG_MISMATCH','Palautustunnisteen tallennus epäonnistui; pyyntöä ei lähetetty.');}
        }
        var result=await raw(req);
        if(valid(req,result)&&(result.ok||!['UNKNOWN_OUTCOME','INTERNAL'].includes(result.error.code)))p.storage.removeItem(key);
        return result;
      });
    }
    // Käyttäjä voi tarkistaa edellisen toiminnon tilan erikseen.
    // Varmennetun COMMITTED-operaation tai atomisesti perutun aloittamattoman pyynnön kuittaus vapauttaa uuden.
    transport.reviewPending=async function(){
      var p=access();
      return p.locks.request(key,async function(){
        var pending=parse(p.storage);
        if(!pending)return {state:'NONE'};
        var status=await lookup(pending);
        if(status.ok&&status.data.state==='COMMITTED'){
          p.storage.removeItem(key);return {state:'COMMITTED',method:pending.method};
        }
        if(status.ok&&status.data.state==='FAILED_SAFE'){
          p.storage.removeItem(key);return {state:'CANCELLED_UNSEEN',method:pending.method};
        }
        if(!status.ok&&status.error.code==='NOT_FOUND'){
          // NOT_FOUND alone is not safe to clear: a late network request may
          // reach the service next. Explicitly reserve a FAILED_SAFE tombstone
          // on the server under its same lock before releasing the guard.
          var cancel={api_version:1,method:'operations.cancelUnseen',request_id:uuid(),params:{request_id:pending.request_id,method:pending.method,confirm_cancel_unseen:true}};
          var outcome=await raw(cancel);
          if(!valid(cancel,outcome)||!outcome.ok||outcome.data?.request_id!==pending.request_id)return {state:'UNKNOWN_OUTCOME',method:pending.method};
          if(outcome.data.state==='FAILED_SAFE'||outcome.data.state==='COMMITTED'){
            p.storage.removeItem(key);return {state:outcome.data.state==='COMMITTED'?'COMMITTED':'CANCELLED_UNSEEN',method:pending.method};
          }
          return {state:outcome.data.state,method:pending.method};
        }
        return {state:status.ok?status.data.state:status.error.code,method:pending.method};
      });
    };
    return transport;
  }
  async function reviewPending() {
    if(!activeTransport?.reviewPending)return {state:'NOT_READY'};
    try{return await activeTransport.reviewPending();}catch(e){return {state:'UNKNOWN_OUTCOME'};}
  }

  // Vain mock-transportilla merkitystä — oikealla transportilla (#203)
  // rooli tulee palvelimen omasta BillingAccess-tarkistuksesta eikä
  // selaimen pidä pystyä vaikuttamaan siihen. Ei-mock-transportilla
  // tämä on hiljainen no-op.
  function setActorRoles(roles) { if (activeTransport && activeTransport.setActorRoles) activeTransport.setActorRoles(roles); }

  return { createIsolatedClient: createBillingClient, call: call, setTransport: setTransport, useMockFixture: useMockFixture, createMockTransport: createMockTransport, createGoogleScriptTransport: createGoogleScriptTransport, reviewPending: reviewPending, setActorRoles: setActorRoles };
});
