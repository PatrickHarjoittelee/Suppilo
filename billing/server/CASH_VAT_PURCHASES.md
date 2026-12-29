# Cash VAT purchases — isolated synthetic TEST only (#232)

This additive stage is **not a production activation, real receipt upload, or tax return**.
The owner-only setup function `setupBillingCashVatPurchasesTest()` uses the private
one-shot `BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED` flag. It creates the three
optional purchase tables atomically. Partial schemas are rejected; the existing
invoice sequence, workbook, and journal tables are not changed. The read-only
journal config exposes `cash_purchase_test_only` only with the verified synthetic
cash policy and required tables. No actual chart account numbers are supplied.

The private TEST cash policy must explicitly enable `purchase_journal_test_enabled`,
provide verified chart, distinct `purchase_accounts` roles (expense, payables,
deferred_input_vat, deductible_input_vat), journal periods, and per-account verified
bank mapping. Accounts and source identities are never inferred from live data.

RPC workflow (owner TEST only):
- `accounting.recordCashVatPurchase` — reviewed immutable synthetic invoice or receipt
  with document identity, evidence ID and SHA-256, domestic ordinary fully deductible
  EUR 25.5% line scope, exact gross/VAT and performance/invoice dates.
- `accounting.recordCashVatPurchasePayment` — verified synthetic bank evidence,
  positive outgoing partial payments or negative exact reversal/refund, linked to
  purchase and (where appropriate) earlier event/credit. No invented production event.
- `accounting.recordCashVatPurchaseCredit` — immutable synthetic credit evidence;
  explicit paid/pending gross/VAT allocation if ambiguous; refunds are separate.
- `accounting.cashVatPurchaseList`, `accounting.cashVatPurchaseProposals`,
  `accounting.cashVatPurchaseJournal` — read only; ledger contains posted TEST entries
  and monthly deductible input VAT, not an actual official tax return.
- `accounting.approveCashVatPurchaseEvent` — explicit review reason, current source
  fingerprint and confirmation, chronological prefix/open-period check, lock,
  exact retry/idempotency and audit log.

Accrual debits expense and deferred input VAT, credits AP. Payment debits AP,
credits mapped bank, debits deductible input VAT and credits deferred input VAT.
Reversal is the opposite; credits reverse the appropriate expense/AP and VAT
components; refunds debit bank/credit AP. Evidence cannot be reused across sources
with identical (source, external account key, external transaction ID). A production
bank integration must normalize provider aliases before considering activation.

Scope intentionally excludes real bank feeds/payment initiation, OCR and document
storage, multi-rate/foreign/reverse-charge/non-deductible purchases, unsupported
date differences and production cutover/reconciliation. Production remains blocked
until these requirements, eligible accounting policy, actual private chart mapping,
verified evidence ingestion and independent acceptance tests are complete.
