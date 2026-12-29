# Owner TEST opening and bank import dry-runs

**Read-only, synthetic TEST only.** No real export, uploaded records, provider
connection, bank payment, write to ledger/source/operations, official VAT
return or production posting is performed. Input text is parsed in memory
and not stored. Add `CashVatImportPreview.gs` to the exact tested service
bundle. The existing opening, cash, chart and permission gates remain.
Private TEST policy explicitly enables `opening_import_preview_test_enabled`
and/or `bank_import_preview_test_enabled`. The UI must use config
`cash_opening_import_preview_test_only` / `cash_bank_import_preview_test_only`
before opening these forms. No PROD route is available.

## Opening dry-run

`accounting.previewCashVatOpeningImport`
- JSON: `{format:"JSON",text,expected_sha256?:{opening_json:"<64 lowercase hex>"}}`.
  JSON is the exact opening `source` format in CASH_VAT_OPENING.md. Duplicate
  object keys, unsafe/fractional/exponent numbers and malformed structures
  are refused. No date, account or amount inference.
- Canonical CSV bundle:
  `{format:"CSV_BUNDLE",delimiter:";"|",",metadata_json,trial_csv,open_items_csv,bank_balances_csv,expected_sha256?}`.
  If provided, expected_sha256 must cover **all four** exact raw texts by
  field name. UTF-8 BOM, LF/CRLF and escaped/quoted single-line cells are
  supported; no multiline cells, locale guessing or implicit money conversion.
  CSV uses exact integer minor units, not decimal euros. Convert external
  provider exports to the canonical template explicitly. Unknown/missing/
  duplicate headers, inconsistent row widths, malformed quoting and
  ambiguous amounts fail closed.

Metadata JSON fields:
cutover_date, previous_close_date, closing_evidence_id,
closing_evidence_sha256, coverage, tax_opening_balances (explicit prior tax
controls). The CSV headers in exact order:

```text
account_code;debit_cents;credit_cents

item_key;kind;counterparty_key;document_number;document_date;performance_date;source_sha256;source_invoice_id;original_gross_cents;original_vat_cents;open_gross_cents;open_vat_cents;prior_tax_period;prior_tax_treatment;tax_evidence_id;tax_evidence_sha256;currency;domestic;ordinary;tax_code;vat_bps;fully_deductible

external_account_key;statement_balance_cents;evidence_id;evidence_sha256
```
Booleans are literal true/false; linked source_invoice_id blank for external
open item, fully_deductible blank for AR / true for AP. Data remains subject
to the existing exact opening register validation, including all previous
AR, AP, bank and VAT source controls.

Result: normalized source, normalized source_hash, per-input exact
input_hashes, balanced trial/open receivables/payables/banks/prior-tax totals,
duplicate status and existing opening ID, can_record and blockers. A
different previously reviewed opening prevents replacement. All result flags
remain can_apply:false and production_posting:false.

After independent owner review, the existing explicit
`accounting.recordCashVatOpening` call can take
`expected_source_hash:<preview source_hash>` along with the exact source
and confirm_review/reason; any difference is rejected. The original source
evidence identifiers/digests are carried by the source register; retain
raw export files and their returned input hashes in private evidence storage.
No automatic recording or approval from a preview.

Public repo synthetic template fixtures (not actual financial records) live
under `tests/fixtures/billing/import-preview/`.

## Bank statement dry-run

`accounting.previewCashVatBankStatement` supports:

- Canonical CSV:
  `{format:"CSV",text,delimiter:";"|",",statement:{statement_id,external_account_key,currency:"EUR",period_start,period_end,opening_balance_cents,closing_balance_cents},expected_sha256?}`.
  Metadata is explicitly operator-supplied (not claimed embedded in CSV).
  CSV header in exact order:
  ```text
  external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator
  ```
  Signed integer cents positive credit/incoming, negative debit/outgoing;
  booking_status BOOK and reversal_indicator true/false. A blank reference
  requires review. Both dates explicit.
- CAMT053: `{format:"CAMT053",text,expected_sha256?}`. Narrow single-statement
  subset of camt.053.001.02 and .08, not full ISO schema or bank-provider
  compliance. One synthetic Othr account ID resolved via private confirmed
  TEST bank mapping, EUR amounts, explicit period and one OPBD/CLBD balance
  (optional matching PRCD); booked single entries with AcctSvcrRef stable
  synthetic ID, BookgDt/ValDt dates, CRDT/DBIT and optional structured
  creditor reference. Decimal EUR amounts converted exactly, max two
  fraction digits. Reject actual IBAN, foreign amounts, non-booked status,
  pagination, multi/aggregate entries, fees/amount-detail/currency conversion,
  DTD/entities/processing instructions and mixed namespaces. A real bank's
  provider format, IBAN mapping, multi-day balance and paginated imports
  require separate verified adapters before any production ingestion.
  References: [ISO 20022 camt.053.001.08](https://www.iso20022.org/standardsrepository/type/BankToCustomerStatementV08)
  and [Finanssiala ISO 20022 tilioteopas](https://www.finanssiala.fi/wp-content/uploads/2021/03/ISO-20022-Tilioteopas-2020.pdf).

Result shows raw text evidence SHA-256, metadata source and normalized
metadata/statement hashes, exact movement, calculated closing balance,
balance difference, reconciled flag and NEW_REVIEW / EXACT_DUPLICATE /
CONFLICT transaction classification. Account + bank transaction ID is
matched across sales, AP, intake, opening settlements and exception lanes
(case/alias normalized); exact date/amount/reversal and known reference must
match. A legitimately linked intake-bank proof and AP event is one duplicate,
not two posted transactions. EXACT_DUPLICATE only means an existing source,
not that the journal is posted or validated. Each match reports whether a
TEST posting row is present; absent posting or incomplete sales allocation
adds EXISTING_SOURCE_POSTING_REVIEW. Multiple separate lanes or differing fields
block. Duplicate IDs within a statement are rejected.

All new transactions require owner review; unmatched reference, outgoing
supplier/refund flow, reversal lineage, pre-transition or booking/value
date discrepancy have explicit review reasons. The dry-run reconciles
opening + signed movement = closing, not bank authenticity. A mismatch or
conflict blocks preview readiness; supply corrected export/evidence, do not
override amounts. No automatic application, journal entry or payment.
Actual signed bank source, complete statement coverage, real chart/IBAN
mapping, receipt evidence, prior period closure and production runtime
remain separately gated.
