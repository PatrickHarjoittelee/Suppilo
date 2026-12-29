# Combined cash VAT TEST rehearsal (editor only)

This verification is **not production activation**, a real payment, a VAT
return, a real document import, a bank integration, or a full opening balance.
It uses only the existing isolated TEST workbook and synthetic CRM account.
All ledger rows are POSTED_TEST. Never deploy or run the smoke in PROD.

## Source bundle and setup

Include all existing server files from the exact tested main revision. In a
combined editor script, load `Schema.gs`, `Core.gs`, `CashVat.gs`,
`CashVatJournal.gs`, `CashVatExceptions.gs`, `CashVatPurchases.gs`,
`Sheets.gs`, `Delivery.gs`, `Subscriptions.gs`, `Smoke.gs`, and
`CashVatSmoke.gs`; keep the existing manifest and HTML assets unchanged
except as included in that revision. Apps Script project files need not be
concatenated if all are installed separately.

Only the TEST owner may arm and invoke each additive setup function, once:

| Script Property (set to true) | Editor function |
| --- | --- |
| BILLING_TEST_JOURNAL_SETUP_ENABLED | setupBillingJournalTest |
| BILLING_TEST_CASH_VAT_SETUP_ENABLED | setupBillingCashVatTest |
| BILLING_TEST_CASH_BANK_SETUP_ENABLED | setupBillingCashVatBankTest |
| BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED | setupBillingCashVatExceptionTest |
| BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED | setupBillingCashVatPurchasesTest |

Existing tables are retained; all migration flags disarm. The rehearsal
requires these tables before first invocation; it will never create a new
workbook or reset invoice numbering. It refuses to overwrite a foreign TEST
chart or an already configured cash policy. The existing archived
TEST-JOURNAL-SMOKE chart with its gate off is supported; exact previous
settings rows are saved and restored.

## Run/resume

1. Set private Script Property `BILLING_TEST_CASH_SMOKE_STEP_ENABLED=true`
   in the TEST project and invoke `runBillingCashVatSmokeTest()` in the
   Apps Script editor. The property is consumed before any Sheet reads.
2. The function runs at most five of 32 logical steps per invocation, with
   12-second spacing between RPCs outside locks. This limits per-minute
   Sheets reads and execution time. It returns progress with completed count,
   next step and whether original settings were restored.
3. Re-arm only that same step property and invoke the same function until
   it returns the final result rather than `status:ACTIVE`. Plan IDs,
   source IDs and next step are saved under private
   `BILLING_TEST_CASH_SMOKE_PLAN`; **do not delete/reset that property**.
   Exact same request IDs are reused after a lost response. Invoices must
   be issued during the same TEST date as the initial plan.
4. If a Google quota/error occurs, wait at least one minute before retrying,
   retain the stored plan, re-arm the same step property and resume. The
   original settings are restored between phases when quota permits. If a
   run was terminated, the lease expires after seven minutes; do not clear
   it manually or create a second plan.
5. For independent final verification, arm
   `BILLING_TEST_CASH_SMOKE_VERIFY_ENABLED=true` and invoke
   `verifyBillingCashVatSmokeTest()`. It checks actual saved table rows,
   balances, unique sources, prefix hashes of all prior TEST rows, unrelated
   settings and the expected three-number invoice sequence advance.
6. If the owner chooses to abandon a partial run, arm
   `BILLING_TEST_CASH_SMOKE_CLOSE_ENABLED=true` and invoke
   `closeBillingCashVatSmokeTest()` after the quota clears. It restores
   only the exact prior settings, marks the existing plan ABORTED, and
   preserves all synthetic rows and the request history. An aborted plan
   cannot be silently rearmed as a new run.

Do not use the normal TEST UI while this private plan is active; it is
blocked on page load. No one-shot flags should remain true after execution.
Existing production configuration and data are never read or touched.

## Expected result (integer minor units)

* One €125.50 sales invoice: accrual, €50.20 receipt, bank/clearing, and
  output VAT 1020; then €75.30 reviewed unpaid write-off does not reduce
  already reported output VAT; €25.10 recovery adds 510, yielding final
  output VAT 1530. Deferred VAT and receivables zero.
* One separate, entirely unpaid €125.50 sales invoice and full credit:
  net sales, output VAT, deferred VAT and receivables all zero.
* One €125.50 fully deductible synthetic purchase invoice: accrual,
  €50.20 payment recognizes deductible input VAT 1020; exact payment
  reversal leaves input VAT 0, deferred input VAT 2550, payable 12550,
  bank zero for that purchase.
* Six cash sales journal entries, one bank entry, two reviewed exception
  evidence rows and three purchase entries; all unique/balanced POSTED_TEST.
  Repeated approval with a different request ID does not duplicate postings.
  Previous TEST chains remain byte-for-byte unchanged.

The actual TEST date may be before 2027: this synthetic rehearsal is
deliberately independent of the PROD 2027 invoice issuance gate. The
production cash activation flag remains false. Local regression additionally
covers 12-month backstop, cross-period VAT, credits after receipt, refunds,
legacy cutover and purchase credits. Actual eligibility, full opening
balance, verified real accounts and documents, payment import/reconciliation,
statutory return and owner production approval remain separate readiness work.
