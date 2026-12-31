// Kehitys-/testausfixture crm.html:lle (#205) — TÄSMÄLLEEN sama sisältö
// kuin tests/fixtures/billing/scenarios-v1.json:n "tables"-kenttä (PR #210
// kanoninen sopimusfixture, tests/billing-client.test.cjs:n tarkistama).
// tests/billing-dev-fixture-sync.test.cjs varmistaa ettei tämä pääse
// hiljaa eroamaan kanonisesta fixturesta.
//
// Tämä EI ole oikeaa tuotantodataa. Tavallinen CRM ei lataa tätä tiedostoa.
// Testiajuri lataa sen erikseen ja kutsuu activateBillingDevFixture() vain
// eristetyssä synteettisessä sivussa. Pelkkä scriptin lataus ei kytke mockia.
(function () {
  'use strict';
  if (typeof billingClient === 'undefined') return;
  var BILLING_DEV_FIXTURE_TABLES = {
    "Products": [
      {"product_id":"P-ONE","sku":"TEST-ONE","name":"Kertalaskutus","unit":"kpl","unit_net_cents":7968,"vat_bps":2550,"tax_code":"FI_STANDARD","active":true,"version":1},
      {"product_id":"P-SUB","sku":"TEST-SUB","name":"Kuukausipalvelu","unit":"kk","unit_net_cents":10000,"vat_bps":2550,"tax_code":"FI_STANDARD","active":true,"version":1}
    ],
    "Contracts": [{"contract_id":"C-TEST","account_id":"ID99990001","source_account_id":"ID99990002","deal_account_id":"ID99990001","deal_id":"TK-TEST-1","agreement_ref":"SYNTHETIC","status":"ACTIVE","start_on":"2027-01-31","end_on":null,"version":1}],
    "Subscriptions":[{"subscription_id":"S-TEST","contract_id":"C-TEST","product_id":"P-SUB","quantity_milli":1000,"unit_net_cents":10000,"vat_bps":2550,"tax_code":"FI_STANDARD","discount_bps":0,"cadence":"MONTHLY","anchor_day":31,"anchor_eom":true,"start_on":"2027-01-31","end_on":null,"next_charge_on":"2027-01-31","status":"ACTIVE","version":1}],
    "Invoices":[
      {"invoice_id":"I-TEST","kind":"INVOICE","state":"ISSUED","account_id":"ID99990001","source_account_id":"ID99990002","deal_account_id":"ID99990001","deal_id":"TK-TEST-1","recipient_contact_id":"YH-TEST-1","currency":"EUR","buyer_snapshot_json":{"name":"Synteettinen Asiakas Oy","tax_id":"TEST-ONLY","address":"Testikatu 1"},"seller_snapshot_json":{"name":"Testimyyjä","tax_id":"TEST-ONLY"},"invoice_number":"TEST-900001","reference":"9000014","issue_date":"2027-01-01","due_date":"2027-01-15","net_cents":7968,"vat_cents":2032,"gross_cents":10000,"version":1,"dispute_state":"NONE"},
      {"invoice_id":"I-CREDIT","kind":"CREDIT","state":"ISSUED","account_id":"ID99990001","currency":"EUR","invoice_number":"TEST-900002","reference":"9000027","issue_date":"2027-01-05","due_date":"2027-01-05","net_cents":-797,"vat_cents":-203,"gross_cents":-1000,"version":1,"dispute_state":"NONE"},
      {"invoice_id":"I-SUB","kind":"INVOICE","state":"DRAFT","account_id":"ID99990001","currency":"EUR","invoice_number":null,"reference":null,"net_cents":10000,"vat_cents":2550,"gross_cents":12550,"version":1,"dispute_state":"NONE"}
    ],
    "InvoiceRows":[
      {"row_id":"R-ONE","invoice_id":"I-TEST","row_no":1,"product_id":"P-ONE","description":"Kertalaskutus","quantity_milli":1000,"unit_net_cents":7968,"discount_bps":0,"vat_bps":2550,"tax_code":"FI_STANDARD","net_cents":7968,"vat_cents":2032,"gross_cents":10000},
      {"row_id":"R-CREDIT","invoice_id":"I-CREDIT","row_no":1,"original_row_id":"R-ONE","description":"Osahyvitys","quantity_milli":1000,"unit_net_cents":797,"discount_bps":0,"vat_bps":2550,"tax_code":"FI_STANDARD","net_cents":-797,"vat_cents":-203,"gross_cents":-1000},
      {"row_id":"R-SUB","invoice_id":"I-SUB","row_no":1,"product_id":"P-SUB","subscription_id":"S-TEST","period_key":"S-TEST|2027-01-31|2027-02-28","period_start":"2027-01-31","period_end_exclusive":"2027-02-28","description":"Kuukausipalvelu","quantity_milli":1000,"unit_net_cents":10000,"discount_bps":0,"vat_bps":2550,"tax_code":"FI_STANDARD","net_cents":10000,"vat_cents":2550,"gross_cents":12550}
    ],
    "CreditNotes":[{"credit_invoice_id":"I-CREDIT","original_invoice_id":"I-TEST","reason":"Synteettinen osahyvitys"}],
    "Payments":[{"payment_id":"PM-TEST","source":"SYNTHETIC","external_account_key":"TEST-ACCOUNT","external_transaction_id":"BANK-TEST-001","currency":"EUR","amount_cents":4000,"booking_date":"2027-01-03","reference":"9000014","status":"POSTED","version":1}],
    "PaymentAllocations":[{"allocation_id":"PA-TEST","payment_id":"PM-TEST","invoice_id":"I-TEST","amount_cents":4000}],
    "Dispatches":[],
    "Settings":[
      {"key":"delivery_enabled","value_json":false,"version":1},
      {"key":"payment_term_days","value_json":14,"version":1},
      {"key":"seller","value_json":{"name":"Testimyyjä","tax_id":"TEST-ONLY","country":"FI"},"version":1},
      {"key":"invoice_prefix","value_json":"TEST-","version":1},
      {"key":"next_invoice_number","value_json":900100,"version":1}
    ],
    "BillingAccess":[],
    "Operations":[],
    "AuditLog":[],
    "ExportBatches":[],
    "PurchaseReceipts":[
      {"receipt_id":"PR-TEST-1","supplier_name":"Testitoimittaja Oy","received_at":"2027-01-10","source_channel":"FORWARDED","evidence_sha256":null,"drive_file_id":null,"amount_cents":5000,"vat_cents":1008,"currency":"EUR","status":"UNMATCHED","matched_transaction_id":null,"matched_at":null,"notes":"","version":1},
      {"receipt_id":"PR-TEST-2","supplier_name":"Toinen Toimittaja Oy","received_at":"2027-01-12","source_channel":"ORIGINAL","evidence_sha256":null,"drive_file_id":null,"amount_cents":null,"vat_cents":null,"currency":"EUR","status":"UNMATCHED","matched_transaction_id":null,"matched_at":null,"notes":"Summa ei vielä poimittu","version":1}
    ],
    "BankTransactions":[
      {"transaction_id":"BT-TEST-1","booking_date":"2027-01-11","amount_cents":5000,"counterparty":"Testitoimittaja Oy","reference":"","status":"UNMATCHED","matched_receipt_id":null,"matched_at":null,"source":"SYNTHETIC","version":1},
      {"transaction_id":"BT-TEST-2","booking_date":"2027-01-13","amount_cents":7500,"counterparty":"Tuntematon","reference":"","status":"UNMATCHED","matched_receipt_id":null,"matched_at":null,"source":"SYNTHETIC","version":1}
    ]
  };
  // Sama "crm"-kenttä kuin fixturen scenarios-v1.json:ssa — käytetään
  // vain laskuluonnoksen ostaja-snapshotin täyttöön (ks. billingClient.js:n
  // buyerSnapshotFrom), ei kirjoiteta mihinkään oikeaan CRM-dataan.
  var BILLING_DEV_FIXTURE_CRM = {
    "accounts": [
      {"spara_id":"ID99990001","yritys_nimi":"Synteettinen Asiakas Oy","juridinen_yhtio":"Synteettinen Asiakas Oy","y_tunnus":"TEST-ONLY","osoite":"Testikatu 1","postinumero":"00000","kaupunki":"Testikaupunki"},
      {"spara_id":"ID99990002","yritys_nimi":"Testitoimipaikka","parent_tili_id":"ID99990001"}
    ],
    "contacts": [{"id":"YH-TEST-1","tili_id":"ID99990001","nimi":"Testiyhteyshenkilö","sahkoposti":"test@example.invalid"}],
    "deals": [{"tili_id":"ID99990001","id":"TK-TEST-1","tyyppi":"kauppa","arvo":100,"arr":1200}]
  };
  globalThis.activateBillingDevFixture = function () {
    billingClient.useMockFixture(
      JSON.parse(JSON.stringify(BILLING_DEV_FIXTURE_TABLES)),
      JSON.parse(JSON.stringify(BILLING_DEV_FIXTURE_CRM))
    );
  };
})();
