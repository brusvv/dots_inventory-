/** Dots Inventory — pure static table schema definitions; no Spreadsheet services. */
var DI3_TABLE_SCHEMAS = Object.freeze({
  Products: [
    "product_id", "identity_key", "brand", "model", "diameter",
    "category", "shape", "material", "thickness", "foam",
    "current_sale_price", "active", "created_at", "updated_at", "last_seen_at"
  ],
  PackVariants: [
    "pack_variant_id", "product_id", "units_per_pack", "variant_label",
    "is_current", "active", "source", "created_at", "updated_at"
  ],
  ProductCostHistory: [
    "cost_history_id", "product_id", "pack_variant_id", "cost_per_pack",
    "unit_cost", "currency", "source_type", "source_key",
    "effective_at", "recorded_at", "note"
  ],
  StockLedger: [
    "movement_id", "operation_id", "event_key", "product_id",
    "document_type", "document_id", "quantity_delta", "effective_at",
    "recorded_at", "unit_cost_before", "unit_cost_after", "comment", "ledger_sequence"
  ],
  Operations: [
    "operation_id", "idempotency_key", "operation_type", "document_type",
    "document_id", "status", "payload_hash", "started_at",
    "committed_at", "error", "actor"
  ],
  OperationAttempts: [
    "attempt_id", "operation_id", "attempt_number", "operation_type",
    "status_before", "execution_mode", "started_at", "finished_at",
    "result_status", "error_class", "error_message", "actor"
  ],
  DocumentStatusHistory: [
    "history_id", "document_type", "document_id", "old_status",
    "new_status", "changed_at", "actor", "operation_id", "comment"
  ],
  _AppMeta: ["key", "value", "updated_at"],
  SchemaMigrations: ["migration_id", "migration_key", "from_schema_version", "to_schema_version", "status", "started_at", "completed_at", "backup_file_id", "details", "error", "actor"],
  Settings: ["setting_key", "setting_value", "value_type", "is_editable", "description", "updated_at", "updated_by"],
  StockMovementDetails: [
    "movement_id", "display_code", "movement_type", "reason_code",
    "unit_sale_price", "revenue_amount", "cost_status", "reversal_of_movement_id",
    "actor", "note", "source_module"
  ],
  StockLots: [
    "lot_id", "product_id", "source_movement_id", "source_type", "source_id",
    "pack_variant_id", "effective_at", "recorded_at", "initial_quantity",
    "unit_cost", "cost_status", "currency", "note", "remaining_quantity", "total_cost_minor"
  ],
  StockAllocations: [
    "allocation_id", "allocation_run_id", "movement_id", "lot_id", "product_id",
    "allocation_type", "quantity", "unit_cost", "cost_status", "allocated_cost",
    "effective_at", "recorded_at", "reverses_allocation_id", "allocated_cost_minor"
  ],
  FifoAllocationRuns: [
    "run_id", "run_sequence", "status", "reason", "created_at", "committed_at",
    "ledger_rows_count", "allocation_rows_count", "products_count", "error",
    "operation_id", "replay_id", "scope_type", "scope_json", "input_fingerprint"
  ],
  FifoAllocationArchive: [
    "archive_row_id", "replay_id", "archived_at", "archive_reason",
    "source_allocation_id", "source_allocation_run_id", "movement_id", "lot_id",
    "product_id", "allocation_type", "quantity", "unit_cost", "cost_status",
    "allocated_cost", "effective_at", "recorded_at", "reverses_allocation_id",
    "allocated_cost_minor"
  ],
  FifoLotCacheArchive: [
    "archive_row_id", "replay_id", "lot_id", "product_id",
    "previous_remaining_quantity", "archived_at"
  ],
  FifoReplayEvents: [
    "replay_event_id", "replay_id", "event_sequence", "event_type",
    "fifo_run_id", "operation_id", "scope_type", "scope_json", "input_fingerprint",
    "source_allocations_fingerprint", "target_allocations_fingerprint",
    "source_lot_cache_fingerprint", "target_lot_cache_fingerprint",
    "created_at", "details_json"
  ],
  FifoProductState: [
    "product_id", "last_effective_at", "last_recorded_at", "last_movement_id",
    "last_processed_ledger_sequence", "movement_count", "remaining_quantity", "updated_at"
  ],
  OperationPayloads: [
    "operation_id", "payload_json", "created_at"
  ],
  ProductPublicCodes: [
    "product_id", "display_code", "created_at"
  ],
  V3_Supplies: [
    "supply_id", "supply_number", "supplier", "status", "created_at",
    "sent_at", "awaiting_at", "received_at", "goods_amount",
    "seller_discount_amount", "partner_discount_amount", "discount_total",
    "shipping_amount", "final_amount", "notes", "currency", "updated_at",
    "supplier_order_date", "expected_received_date"
  ],
  V3_SupplyItems: [
    "supply_item_id", "supply_id", "line_no", "product_id", "product_label_snapshot",
    "pack_variant_id", "units_per_pack", "packs", "purchase_price_per_pack",
    "base_line_amount", "allocated_seller_discount", "allocated_partner_discount",
    "allocated_shipping", "final_pack_cost", "received_units", "final_line_amount",
    "unit_cost", "created_at", "updated_at"
  ],
  V3_Orders: [
    "order_id", "order_number", "created_at", "status", "goods_amount",
    "commission_rate", "commission_amount", "discount_rate", "discount_amount",
    "payable_total", "estimated_fifo_cost_total", "estimated_fifo_cost_status",
    "actual_fifo_cost_total", "actual_fifo_cost_status", "profit_total", "notes",
    "delivery_method", "dispatched_at", "completed_at", "returning_at",
    "returned_at", "cancelled_at", "updated_at", "seller_revenue",
    "platform_commission_realized", "buyer_paid_total", "settlement_status",
    "settlement_finalized_at", "commission_payer", "business_date"
  ],
  V3_OrderItems: [
    "order_item_id", "order_id", "line_no", "product_id", "product_label_snapshot",
    "quantity", "sale_unit_price", "line_revenue", "estimated_unit_cost",
    "estimated_line_cost", "estimated_cost_status", "dispatch_movement_id",
    "actual_fifo_cost", "actual_fifo_cost_status", "created_at", "updated_at"
  ],
  V3_DeliveryMethods: [
    "method_id", "method_name", "active", "sort_order", "created_at", "updated_at"
  ],
  PeriodLocks: [
    "period_key", "period_start", "period_end", "status", "locked_at", "locked_by",
    "reopened_at", "reopened_by", "reopen_reason", "note"
  ],
  OrderCostSnapshots: [
    "snapshot_id", "order_id", "order_item_id", "calculation_version", "fifo_run_id",
    "cost_amount_minor", "cost_status", "quantity", "captured_at", "reason",
    "previous_snapshot_id", "delta_amount_minor"
  ],
  SupplyCorrectionEvents: [
    "event_id", "relation_id", "correction_id", "operation_id", "supply_id",
    "event_sequence", "event_type", "relation_type", "source_movement_id",
    "replacement_movement_id", "source_product_id", "replacement_product_id",
    "source_supply_item_id", "replacement_supply_item_id", "effective_at",
    "created_at", "details_json"
  ]
});

var DI3_CORE_TABLE_NAMES = Object.freeze(Object.keys(DI3_TABLE_SCHEMAS));
// Small intentional input area for user-maintained reference values (not a large blank grid).
var DI3_TABLE_MIN_ROWS = Object.freeze({ V3_DeliveryMethods: 11, Settings: 5, OperationAttempts: 2, SchemaMigrations: 2 });
