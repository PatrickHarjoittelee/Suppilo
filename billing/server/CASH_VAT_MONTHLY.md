# Monthly cash VAT reconciliation and production evidence preflight

This is an isolated owner/accountant **TEST review packet**, not a tax return,
payment order, filing, production ledger, or proof of statutory eligibility.
No production posting or new production write route is enabled.

## TEST setup and review

Include `CashVatReconciliation.gs` in the tested Apps Script source bundle.
Owner arms `BILLING_TEST_CASH_MONTH_SETUP_ENABLED=true` and invokes
`setupBillingCashVatMonthTest()` once. Adds only `CashVatReviewPackets`;
existing tables/numbering/history are retained. The usual separate sales,
bank, exceptions, purchase and receipt-intake setup/gates must already be
configured in TEST. Private policy additionally requires
`monthly_reconciliation_test_enabled:true` and an accountant grant.

`accounting.cashVatMonthlyReconciliation {period_id:"YYYY-MM"}` returns
`{packet,reviewed_packet}`: signed output VAT, deductible input VAT and their
net difference; deferred output and input opening/movement/closing balances;
prior-reported legacy opening VAT shown separately, never counted in this
month; reviewed posted source counts, bank clearing and bank movement;
explicit blockers and warnings, source and blocker manifests and fingerprint.
Only verified, exact POSTED_TEST source-prefix entries enter amounts.
`amounts_complete:false` explicitly marks any blocked/partial reconciliation. Unverified
posted rows are excluded and explicitly block review. Supplier intake does not
enter VAT amounts; every non-linked, quarantined or invalid stage and every
unposted AP event blocks review. Draft sales are excluded; interrupted issuing
or missing credit lineage require review.

An unfinished month or any unlocked/missing month from transition through
the requested month blocks final review. Missing, mismatched, unallocated or
unapproved bank evidence blocks review, as does a nonzero cumulative clearing
balance. All sales/purchase/bank account codes must be separate. Legacy
already-reported open invoices require an opening-balance workflow: the
review register is shown but current code does not post openings or count
their historical VAT again.

Private synthetic policy must include explicit external review register
evidence for the period (never inferred from account 3000 or cash receipts):
```js
monthly_review_registers: {
  "2027-02": {
    bank_statement: {verified:true, evidence_id:"SYNTHETIC-...", evidence_sha256:"<64 hex>",
       reviewed_on:"2027-03-01",
       accounts:[{account_code:"TEST-BANK",opening_cents:10000,
         closing_cents:10000,net_movement_cents:0}]},
    receipt_register: {verified:true,evidence_id:"SYNTHETIC-...",evidence_sha256:"<64 hex>",reviewed_on:"2027-03-01"},
    opening_register: {verified:true,evidence_id:"SYNTHETIC-...",evidence_sha256:"<64 hex>",reviewed_on:"2027-03-01"},
    unsupported_cases: {verified:true,evidence_id:"SYNTHETIC-...",evidence_sha256:"<64 hex>",reviewed_on:"2027-03-01"}
  }
},
statutory_turnover_registers: {
  "2027": {
    verified:true, calendar_year:"2027", method:"STATUTORY_CALENDAR_YEAR",
    includes_outside_suppilo:true, total_cents:45000000,
    reviewed_through:"2027-02-28", reviewed_on:"2027-03-01",
    evidence_id:"SYNTHETIC-...", evidence_sha256:"<64 hex>"
  }
}
```
The reviewed bank statement account list must exactly reconcile signed posted
bank movement for every mapped account. Register evidence is an explicit
operator declaration in this TEST slice, not actual external document
verification. Turnover coverage must extend through the end/as-of of the
requested month; ≥450,000€ warns, >500,000€ blocks. Include statutory sales
outside Suppilo; do not derive turnover solely from cash, payments or a
sales-income ledger. Current-day config separately exposes the verified
calendar register status. Keep historical annual cumulative snapshots as an
array under each calendar year; a reviewed month retains its earliest
sufficient snapshot, and competing declarations for the same coverage date
block review.

Only a blocker-free, ended, locked period is eligible for
`accounting.reviewCashVatMonth {period_id,fingerprint,confirm_review:true,review_reason}`.
It records immutable REVIEWED_TEST packet and audit/operation receipt under
the standard lock; exact request replay and identical new-ID review never
duplicate. A later source or register change invalidates the current match,
cannot overwrite the reviewed packet, and requires separate reconciliation.

## Production read-only preflight

`accounting.cashVatProductionPreflight {}` is an owner-only PROD read for
selected CASH basis. It reads reviewed evidence declarations from private
`accounting_cash_preflight_v1`: verified_chart, opening_receivables,
opening_payables, verified_bank_mapping, unsupported_cases_review,
cash_vat_election, monthly_packet_review, owner_approval. Each uses
`{verified:true,evidence_id,evidence_sha256,reviewed_on}`; the current
statutory turnover register is separate. All missing evidence is shown as
blockers. Even if all declarations exist, `declared_evidence_ready:true` is only a declaration summary. `actual_records_verified:false`, `evidence_ready:false`, `activation_ready:false`,
`production_posting_enabled:false` and ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED / PRODUCTION_RUNTIME_DISABLED remain.
Actual chart/AR/AP/bank data, unsupported cases, receipt verification,
eligibility and owner activation are not assumed or written by this route.
