// Generated from docs/billing/schema-v1.json. Do not edit by hand.
const BILLING_SCHEMA_ = {
  "schema_version": 1,
  "currency": "EUR",
  "zone": "Europe/Helsinki",
  "types": {
    "*_cents": "safe integer",
    "*_bps": "integer basis points",
    "quantity_milli": "positive safe integer",
    "*_json": "JSON string in Sheets; object in service DTO",
    "*_at": "UTC ISO8601",
    "*_on / *_date / period_start / period_end_exclusive": "YYYY-MM-DD",
    "ids": "opaque string",
    "version": "positive integer"
  },
  "unique_nulls": "ignore null for optional keys; period_key only on original charge rows, not credits",
  "tables": {
    "Products": {
      "primary_key": "product_id",
      "columns": [
        "product_id",
        "sku",
        "name",
        "description",
        "unit",
        "unit_net_cents",
        "vat_bps",
        "tax_code",
        "effective_from",
        "active",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [
        [
          "sku"
        ]
      ],
      "foreign_keys": {},
      "enums": {}
    },
    "Contracts": {
      "primary_key": "contract_id",
      "columns": [
        "contract_id",
        "account_id",
        "source_account_id",
        "deal_account_id",
        "deal_id",
        "agreement_ref",
        "status",
        "start_on",
        "end_on",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {
        "account_id": "CRM.Tilit.spara_id",
        "source_account_id": "CRM.Tilit.spara_id",
        "deal_account_id": "CRM.Tilit.spara_id"
      },
      "enums": {
        "status": [
          "DRAFT",
          "ACTIVE",
          "PAUSED",
          "ENDED"
        ]
      }
    },
    "Subscriptions": {
      "primary_key": "subscription_id",
      "columns": [
        "subscription_id",
        "contract_id",
        "product_id",
        "quantity_milli",
        "unit_net_cents",
        "vat_bps",
        "tax_code",
        "discount_bps",
        "cadence",
        "anchor_day",
        "anchor_eom",
        "start_on",
        "end_on",
        "paused_on",
        "resumed_on",
        "next_charge_on",
        "status",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {
        "contract_id": "Contracts.contract_id",
        "product_id": "Products.product_id"
      },
      "enums": {
        "cadence": [
          "MONTHLY",
          "ANNUAL"
        ],
        "status": [
          "ACTIVE",
          "PAUSED",
          "ENDED"
        ]
      }
    },
    "Invoices": {
      "primary_key": "invoice_id",
      "columns": [
        "invoice_id",
        "kind",
        "state",
        "version",
        "account_id",
        "source_account_id",
        "deal_account_id",
        "deal_id",
        "recipient_contact_id",
        "currency",
        "seller_snapshot_json",
        "buyer_snapshot_json",
        "recipient_snapshot_json",
        "invoice_number",
        "reference",
        "issue_date",
        "due_date",
        "service_from",
        "service_through",
        "order_ref",
        "net_cents",
        "vat_cents",
        "gross_cents",
        "tax_breakdown_json",
        "immutable_hash",
        "dispute_state",
        "created_at",
        "created_by",
        "issued_at",
        "issued_by",
        "updated_at"
      ],
      "unique": [
        [
          "invoice_number"
        ],
        [
          "reference"
        ]
      ],
      "foreign_keys": {
        "account_id": "CRM.Tilit.spara_id",
        "source_account_id": "CRM.Tilit.spara_id",
        "deal_account_id": "CRM.Tilit.spara_id",
        "recipient_contact_id": "CRM.Yhteyshenkilöt.id"
      },
      "enums": {
        "kind": [
          "INVOICE",
          "CREDIT"
        ],
        "state": [
          "DRAFT",
          "ISSUING",
          "ISSUED",
          "ABANDONED"
        ],
        "dispute_state": [
          "NONE",
          "DISPUTED",
          "RESOLVED"
        ]
      }
    },
    "InvoiceRows": {
      "primary_key": "row_id",
      "columns": [
        "row_id",
        "invoice_id",
        "row_no",
        "product_id",
        "subscription_id",
        "period_key",
        "original_row_id",
        "description",
        "unit",
        "quantity_milli",
        "unit_net_cents",
        "discount_bps",
        "vat_bps",
        "tax_code",
        "tax_reason",
        "period_start",
        "period_end_exclusive",
        "net_cents",
        "vat_cents",
        "gross_cents"
      ],
      "unique": [
        [
          "invoice_id",
          "row_no"
        ],
        [
          "period_key"
        ]
      ],
      "foreign_keys": {
        "invoice_id": "Invoices.invoice_id",
        "product_id": "Products.product_id",
        "subscription_id": "Subscriptions.subscription_id",
        "original_row_id": "InvoiceRows.row_id"
      },
      "enums": {}
    },
    "CreditNotes": {
      "primary_key": "credit_invoice_id",
      "columns": [
        "credit_invoice_id",
        "original_invoice_id",
        "reason",
        "created_at"
      ],
      "unique": [],
      "foreign_keys": {
        "credit_invoice_id": "Invoices.invoice_id",
        "original_invoice_id": "Invoices.invoice_id"
      },
      "enums": {}
    },
    "Payments": {
      "primary_key": "payment_id",
      "columns": [
        "payment_id",
        "source",
        "external_account_key",
        "external_transaction_id",
        "currency",
        "amount_cents",
        "booking_date",
        "value_date",
        "reference",
        "status",
        "reverses_payment_id",
        "version",
        "created_at"
      ],
      "unique": [
        [
          "source",
          "external_account_key",
          "external_transaction_id"
        ]
      ],
      "foreign_keys": {
        "reverses_payment_id": "Payments.payment_id"
      },
      "enums": {
        "status": [
          "POSTED",
          "REVERSED"
        ]
      }
    },
    "PaymentAllocations": {
      "primary_key": "allocation_id",
      "columns": [
        "allocation_id",
        "payment_id",
        "invoice_id",
        "amount_cents",
        "reverses_allocation_id",
        "created_at",
        "created_by"
      ],
      "unique": [],
      "foreign_keys": {
        "payment_id": "Payments.payment_id",
        "invoice_id": "Invoices.invoice_id",
        "reverses_allocation_id": "PaymentAllocations.allocation_id"
      },
      "enums": {}
    },
    "Dispatches": {
      "primary_key": "dispatch_id",
      "columns": [
        "dispatch_id",
        "invoice_id",
        "request_id",
        "channel",
        "recipient_snapshot_json",
        "state",
        "attempt_no",
        "provider_id",
        "archive_id",
        "archive_hash",
        "created_at",
        "sent_at",
        "updated_at",
        "error_code"
      ],
      "unique": [
        [
          "request_id"
        ]
      ],
      "foreign_keys": {
        "invoice_id": "Invoices.invoice_id",
        "request_id": "Operations.request_id"
      },
      "enums": {
        "channel": [
          "EMAIL",
          "EINVOICE"
        ],
        "state": [
          "PREPARED",
          "SUBMITTING",
          "ACCEPTED",
          "DELIVERED",
          "REJECTED",
          "UNKNOWN",
          "SIMULATED"
        ]
      }
    },
    "Settings": {
      "primary_key": "key",
      "columns": [
        "key",
        "value_json",
        "version",
        "updated_at",
        "updated_by"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    },
    "BillingAccess": {
      "primary_key": "access_id",
      "columns": [
        "access_id",
        "identity",
        "role",
        "scope_json",
        "status",
        "version",
        "updated_at",
        "updated_by"
      ],
      "unique": [
        [
          "identity",
          "role",
          "scope_json"
        ]
      ],
      "foreign_keys": {},
      "enums": {
        "role": [
          "viewer",
          "editor",
          "approver",
          "accountant",
          "admin"
        ],
        "status": [
          "ACTIVE",
          "DISABLED"
        ]
      }
    },
    "Operations": {
      "primary_key": "request_id",
      "columns": [
        "request_id",
        "actor_id",
        "method",
        "payload_hash",
        "state",
        "entity_id",
        "reserved_number",
        "result_json",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {
        "state": [
          "RESERVED",
          "COMMITTED",
          "FAILED_SAFE",
          "NEEDS_REVIEW"
        ]
      }
    },
    "AuditLog": {
      "primary_key": "event_id",
      "columns": [
        "event_id",
        "occurred_at",
        "actor_id",
        "request_id",
        "entity_type",
        "entity_id",
        "action",
        "previous_version",
        "next_version",
        "reason_code",
        "payload_hash"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    },
    "ExportBatches": {
      "primary_key": "export_id",
      "columns": [
        "export_id",
        "period_start",
        "period_end_exclusive",
        "schema_version",
        "created_at",
        "status",
        "file_id",
        "file_hash",
        "manifest_json",
        "ack_at"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    }
  }
};
