# Opening trial balance and prior-tax open items (owner-only TEST)

This is an isolated synthetic opening-balance workflow. **No 2026 real
balances, customer/supplier records, actual chart codes, production settings,
tax filing, actual bank payment or production journal are imported or changed.**
The eventual 2027 production cutover needs independently verified private
2026 closing balances and prior VAT classification. Production remains
disabled.

## Setup and required evidence

Include `CashVatOpening.gs` in the exact tested source bundle. As TEST owner,
arm `BILLING_TEST_CASH_OPENING_SETUP_ENABLED=true` and invoke
`setupBillingCashVatOpeningTest()` once. The additive atomic migration creates
four optional tables, never resets other data or numbered invoices, and
disarms its flag. Existing TEST and PROD billing work without them.

Private synthetic cash policy:
- `opening_register_test_enabled:true` and optionally
  `opening_register_required:true` to enforce a verified posted opening voucher
  before any new-period sales, bank or purchase posting.
- `opening_fiscal_year_start` must equal the cash transition date; the supplied
  previous closing date must be exactly the preceding calendar day.
- Existing verified sales and purchase roles and per-external-account bank
  mapping (all distinct), plus `opening_balance_sheet_accounts:{code:"ASSET"|
  "LIABILITY"|"EQUITY"}` for explicitly verified active balance sheet codes.
  No real/default accounts are inferred. Sales, expense and bad-debt expense
  cannot be opened; prior P&L must be closed.

`accounting.recordCashVatOpening {source,confirm_review:true,review_reason}`
records one immutable owner-reviewed source packet. Source fields:

- cutover_date, previous_close_date, closing_evidence_id (SYNTHETIC prefix),
  closing_evidence_sha256 (64 lowercase hex).
- coverage declaring prior_close_complete, tax_classification_complete,
  all_open_items_complete, bank_statement_complete, profit_loss_closed all true.
- trial_balance: unique account_code/debit_cents/credit_cents (each nonzero
  line one-sided; exact equal total debits/credits; only verified balance
  sheet codes). Net AR debit and AP credit must exactly match open-item gross
  totals. Every existing positive legacy Suppilo AR balance at the transition
  must be linked and reconciled; omitted, overpaid/negative or incomplete
  sources fail, even if a trial balance artificially balances.
- open_items: unique item_key, kind AR/AP, counterparty_key, document_number,
  document_date/performance_date (same completed prior-period date in this
  narrow lane), source_sha256, optional source_invoice_id (linked issued
  synthetic original AR must match document/account, immutable digest,
  exact previous payment allocations and tax amounts; prior credits require
  separate review), original_gross_cents/original_vat_cents,
  open_gross_cents/open_vat_cents, prior_tax_period before transition,
  prior_tax_treatment ALREADY_REPORTED (AR) or ALREADY_DEDUCTED (AP),
  tax_evidence_id/tax_evidence_sha256, EUR/domestic:true/ordinary:true/
  FI_STANDARD/2550, AP fully_deductible:true.
  External source and counterparty identifiers are synthetic only.
  Partial old payments are supported with precise remaining gross/VAT component;
  no previously reported/deducted VAT is recognized again. Unknown,
  unreported, partly deductible, foreign, recurring, prior-credit and
  advance-payment exceptions fail closed.
- bank_balances: every mapped external account explicitly supplies
  statement_balance_cents, evidence_id and evidence_sha256; exactly matches
  corresponding trial balance including explicit zero. Negative bank
  overdrafts need a separate liability classification and are blocked here.
- tax_opening_balances: explicit signed output_vat_net_credit_cents,
  deductible_input_vat_net_debit_cents, deferred_output_vat_net_credit_cents,
  deferred_input_vat_net_debit_cents, bank_clearing_net_debit_cents, evidence_id
  and evidence_sha256. All tie exactly to trial balance; deferred and clearing
  must be zero for this invoice-basis→cash transition. Prior output/input
  balances may be nonzero and are carried in the opening voucher only,
  never as this month's revenue or VAT. No silent assumed zero for tax/bank.

The source packet, chart mapping/classification and reviewed metadata are
fingerprinted. Duplicate exact record is safe, changed source is refused.

## Separate voucher approval and prior-tax settlements

- `accounting.cashVatOpeningProposal {}` returns the balanced opening
  voucher, fingerprint, status and can_approve.
- `accounting.approveCashVatOpening {fingerprint,confirm_post:true,review_reason}`:
  one POSTED_TEST opening voucher, only on open cutover period and before
  any new-period journal/approved monthly packet. Lines are opening_balance,
  vat_effect_cents=0. Exact request replay and identical new-ID approval
  never duplicate. `accounting.cashVatOpeningStatus {}` shows source packet,
  posted voucher, recorded vs posted remaining open items and settlement rows.
- External prior-tax open item:
  `accounting.recordCashVatOpeningSettlement {item_key,settlement,confirm_review:true,review_reason}`.
  settlement includes source SYNTHETIC, external_account_key,
  external_transaction_id, signed amount_cents (positive settlement,
  negative exact reversal), booking_date/value_date (same date),
  evidence_id/evidence_sha256, and reverses_settlement_id for reversal.
  Separate direct bank proof is required and cross-lane duplicate bank IDs
  (including provider/case aliases) fail.
- Linked legacy Suppilo AR:
  `accounting.recordCashVatOpeningAllocation {item_key,allocation_id,confirm_review:true,review_reason}`.
  Existing verified approved TEST bank voucher and immutable payment
  allocation required. The opening item is cleared against bank clearing,
  not another bank debit. Exact allocation reversal references its prior
  settlement; reversals of payments before opening and legacy credits require
  a separate exception review. One allocation cannot be used twice.
- `accounting.cashVatOpeningSettlementProposals {}`, then
  `accounting.approveCashVatOpeningSettlement {source_key,fingerprint,confirm_post:true,review_reason}`.
  Only next chronological event in an open period, exact partial/reversal
  with no overpayment. AR receipt bank/clearing debit vs AR credit; AP
  payment AP debit vs bank credit. Reversal exact opposite. All have
  vat_effect_cents=0, no current VAT/revenue lines.

Monthly reconciliation uses verified opening source and journal separately,
shows prior-reported AR and prior-deducted AP open VAT information (not
included in current output/input), beginning/remaining old receivables and
payables, bank openings and prior VAT control balances. Bank statement
opening must equal actual reviewed opening plus prior approved movements.
Any unposted/missing legacy settlement, unsupported old credit, missing
opening voucher or altered source blocks a reviewed month. If opening scope
is not configured, existing prior TEST monthly packet format is preserved.

The real production activation preflight continues to block actual posting.
A reviewed synthetic packet is not proof of actual 2026 financial records,
actual bank statements, actual prior VAT return or chart verification.
