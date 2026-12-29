# Purchase intake and manual VAT review (#209, #232)

Synthetic owner TEST stage only; independent from accounting policy / VAT posting.
No real document upload, email forwarding, OCR, bank access, payments, production
writes or tax submission. User-provided actual documents and personal identifiers
must never be put in these code fixtures.

One-shot setup `setupBillingPurchaseIntakeTest()`, armed privately with
`BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED=true`. The three optional tables are
added atomically, prior schema/data untouched. The private TEST setting
`purchase_intake_v1:{test_enabled:true}` explicitly enables intake; config returns
`purchase_intake_test_only` only for authenticated owner TEST. True does not
imply posting readiness.

- `accounting.recordPurchaseIntake`: owner-reviewed verified synthetic supplier legal
  identity, document number, document date/performance date, currency, supplier gross
  and VAT, original tax line amounts/rates, reverse-charge/deduction/ordinary flags,
  provenance ORIGINAL/FORWARDED with SHA-256 or reviewed override with reason.
  Stable legal identity/document number and canonical business fingerprint converge
  forwarded copies, preserve append-only evidence provenance, reject different content
  or reused evidence on another document.
- `accounting.matchPurchaseIntakeBank`: reviewed exact synthetic outgoing bank
  evidence (account, transaction, date, amount, evidence SHA-256). Stable account +
  transaction key prevents a replay through another provider alias. Matches do not
  create a payment or ledger entry. Conflicts with sales/exception or mismatched AP
  purchase event are denied.
- `accounting.purchaseIntakeList` and `accounting.purchaseIntakeGet`: read-only TEST
  status/evidence/bank-match detail for the owner, explicit no official VAT return.
- `READY_FOR_AP_TEST` requires ordinary Finnish EUR 25.5% fully deductible invoice
  or receipt with matching performance/invoice day, arithmetic, and actual reviewed
  original synthetic digest. Missing original remains `DOMESTIC_REVIEW` even with
  a reviewed override or forwarded copy. Existing narrow TEST AP route links matching
  ready original/document to `LINKED_AP_TEST`, not an approval to post; AP still needs
  separately verified policy, chart, periods, approved events and review.
- `QUARANTINED` preserves explicit tax review codes, not a computed Finnish VAT
  liability or amount. Synthetic EU SaaS EUR 100, zero supplier VAT, reverse charge
  is quarantined and cannot enter domestic purchase posting. Multi-rate, credits,
  non-/partly deductible, unknown rate, foreign currency/country, different date,
  arithmetic mismatch, nonordinary and zero supplier VAT likewise require manual review.

Manual review lane intentionally does not auto-resolve or override tax review status.
An eventual production implementation needs actual private supplier register and
legal identity verification, controlled original file retention/hash calculation,
source-email metadata, OCR review, immutable audit and bank ingestion, durable
duplicate/exception resolution, support for VAT categories and reconciled report
handoff. Intake is not an authoritative VAT register or official declaration.
