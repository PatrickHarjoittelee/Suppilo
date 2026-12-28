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
// mukana on vain createMockTransport(tables) — laskee vastaukset suoraan
// synteettisestä testiaineistosta samoilla säännöillä kuin
// tests/billing-contract.test.cjs tarkistaa (ks. docs/billing/schema-v1.json
// "Rahalaskenta ja tilat"). Ei tuotantolähetyksiä, ei oikeita maksutietoja.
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

  function sum(rows, field) {
    return rows.reduce(function (a, r) { return a + (r[field] || 0); }, 0);
  }

  // ── Mock-transport ──────────────────────────────────────────────────────
  // tables: sama muoto kuin tests/fixtures/billing/scenarios-v1.json:n
  // "tables"-kenttä (Products, Contracts, Subscriptions, Invoices,
  // InvoiceRows, CreditNotes, Payments, PaymentAllocations, …).
  function createMockTransport(tables) {
    var T = tables || {};
    function table(name) { return T[name] || []; }
    function byId(name, idField, id) {
      return table(name).find(function (r) { return r[idField] === id; });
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
      // v1: kuukausitilaukset sellaisenaan; vuositilaukset jaettuna 12:lla.
      // Hinnat ja määrät ovat jo kokonaislukuja (unit_net_cents × quantity_milli/1000,
      // alennus tässä mock-polussa oletetaan jo sovelletuksi laskuriveillä — tilauksen
      // oma kk-arvo luetaan sen viimeisimmästä riviaineistosta jos saatavilla.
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

    return function mockTransport(request) {
      var handlers = { 'account.summary': accountSummary };
      var handler = handlers[request.method];
      var result = handler ? handler(request.params || {}) : errResult('NOT_READY', 'Metodia ei vielä toteutettu mock-transportissa: ' + request.method);
      result.request_id = request.request_id;
      result.api_version = 1;
      return Promise.resolve(result);
    };
  }

  // ── Julkinen adapteri ───────────────────────────────────────────────────
  var activeTransport = null;

  function setTransport(fn) { activeTransport = fn; }
  function useMockFixture(tables) { activeTransport = createMockTransport(tables); }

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

  return { call: call, setTransport: setTransport, useMockFixture: useMockFixture, createMockTransport: createMockTransport };
});
