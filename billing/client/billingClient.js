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
})(typeof self !== 'undefined' ? self : this, function () {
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

    function monthlyNetCents(sub) {
      var rows = table('InvoiceRows').filter(function (r) { return r.subscription_id === sub.subscription_id; });
      var net = rows.length ? rows[rows.length - 1].net_cents : Math.round(sub.quantity_milli * sub.unit_net_cents / 1000 * (10000 - (sub.discount_bps || 0)) / 10000);
      return sub.cadence === 'ANNUAL' ? Math.round(net / 12) : net;
    }

    function accountSummary(params) {
      var accountId = params && params.account_id;
      if (!accountId) return errResult('VALIDATION', 'account_id puuttuu', { field_errors: { account_id: 'required' } });
      var asOf = (params && params.as_of) || new Date().toISOString().slice(0, 10);

      var invoices = table('Invoices').filter(function (i) { return i.account_id === accountId; });
      if (!invoices.length) return { ok: true, data: { totals: null, account_ref: accountId } };

      var issuedInvoices = invoices.filter(function (i) { return i.state === 'ISSUED' && i.kind === 'INVOICE'; });
      var issuedAll = invoices.filter(function (i) { return i.state === 'ISSUED'; });

      var openCents = 0, overdueCents = 0, disputedCents = 0, creditBalanceCents = 0;
      issuedInvoices.forEach(function (inv) {
        var balance = invoiceBalance(inv);
        if (inv.dispute_state && inv.dispute_state !== 'NONE') { disputedCents += Math.max(0, balance); return; }
        if (balance > 0) {
          openCents += balance;
          if (inv.due_date && inv.due_date < asOf) overdueCents += balance;
        } else if (balance < 0) {
          creditBalanceCents += -balance;
        }
      });

      var yearNetCents = sum(issuedInvoices.filter(function (i) { return i.issue_date && i.issue_date.slice(0, 4) === asOf.slice(0, 4); }), 'net_cents');

      var subs = table('Subscriptions').filter(function (s) {
        if (s.status !== 'ACTIVE') return false;
        var c = byId('Contracts', 'contract_id', s.contract_id);
        return c && c.account_id === accountId;
      });
      var mrrNetCents = subs.reduce(function (a, s) { return a + monthlyNetCents(s); }, 0);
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
            arr_net_cents: mrrNetCents * 12,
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
      var asOf = (params && params.as_of) || new Date().toISOString().slice(0, 10);
      var invoices = table('Invoices').filter(function (i) { return i.state === 'ISSUED' && i.kind === 'INVOICE'; });
      var openCents = 0, overdueCents = 0, disputedCents = 0;
      var forecast = { overdue: 0, d30: 0, d60: 0, d90plus: 0 };
      invoices.forEach(function (inv) {
        var balance = invoiceBalance(inv);
        if (inv.dispute_state && inv.dispute_state !== 'NONE') { disputedCents += Math.max(0, balance); return; }
        if (balance <= 0) return;
        openCents += balance;
        if (!inv.due_date) return;
        if (inv.due_date < asOf) { overdueCents += balance; forecast.overdue += balance; return; }
        var days = Math.round((new Date(inv.due_date) - new Date(asOf)) / 86400000);
        if (days <= 30) forecast.d30 += balance;
        else if (days <= 60) forecast.d60 += balance;
        else forecast.d90plus += balance;
      });
      var mrrNetCents = table('Subscriptions').filter(function (s) { return s.status === 'ACTIVE'; }).reduce(function (a, s) { return a + monthlyNetCents(s); }, 0);
      return {
        ok: true,
        data: {
          as_of: asOf, open_cents: openCents, overdue_cents: overdueCents, disputed_cents: disputedCents,
          forecast_cents: forecast, mrr_net_cents: mrrNetCents, arr_net_cents: mrrNetCents * 12,
          open_invoice_count: invoices.filter(function (i) { return invoiceBalance(i) > 0; }).length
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

    var handlers = {
      'account.summary': accountSummary, 'reskontra.summary': reskontraSummary,
      'products.list': productsList, 'products.save': productsSave,
      'invoices.list': invoicesList, 'invoices.get': invoicesGet,
      'invoices.createDraft': invoicesCreateDraft, 'invoices.updateDraft': invoicesUpdateDraft,
      'invoices.preview': invoicesPreview, 'invoices.issue': invoicesIssue, 'invoices.abandonDraft': invoicesAbandonDraft
    };
    // Sama taulukko kuin Core.gs:n roles-olio (vain ne metodit jotka mock
    // toteuttaa). account.summary ei ole listassa — se ei ole vielä Core.gs:n
    // puolella toteutettu/suojattu metodi, ei siis tässäkään.
    var ROLES = {
      'products.list': ['viewer', 'editor'], 'products.save': ['editor'],
      'invoices.list': ['viewer', 'editor', 'approver', 'accountant'], 'invoices.get': ['viewer', 'editor', 'approver', 'accountant'],
      'invoices.preview': ['viewer', 'editor', 'approver'], 'invoices.createDraft': ['editor'], 'invoices.updateDraft': ['editor'],
      'invoices.issue': ['approver'], 'invoices.abandonDraft': ['editor', 'approver']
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
      return Promise.resolve({ ok: false, error: { code: 'NOT_READY', message: 'billingClient-transporttia ei ole vielä asetettu' }, request_id: requestId, api_version: 1 });
    }
    var request = { api_version: 1, method: method, request_id: requestId, params: params || {} };
    return Promise.resolve(activeTransport(request)).catch(function (e) {
      return { ok: false, error: { code: 'INTERNAL', message: String((e && e.message) || e) }, request_id: requestId, api_version: 1 };
    });
  }

  // Vain mock-transportilla merkitystä — oikealla transportilla (#203)
  // rooli tulee palvelimen omasta BillingAccess-tarkistuksesta eikä
  // selaimen pidä pystyä vaikuttamaan siihen. Ei-mock-transportilla
  // tämä on hiljainen no-op.
  function setActorRoles(roles) { if (activeTransport && activeTransport.setActorRoles) activeTransport.setActorRoles(roles); }

  return { call: call, setTransport: setTransport, useMockFixture: useMockFixture, createMockTransport: createMockTransport, setActorRoles: setActorRoles };
});
