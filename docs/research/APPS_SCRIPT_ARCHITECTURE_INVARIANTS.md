# Apps Script architecture invariants

Date: 2026-11-30  
Purpose: rules that modularization must preserve unless a separately reviewed domain change explicitly supersedes them.

These invariants summarize the current project understanding and inspected design documentation. They are not a substitute for regression and runtime verification.

## 1. Product and pack identity

- `product_id` is the stable internal product identity.
- Public/display product codes are not the stable identity and must not be used as a replacement for `product_id`.
- Pack variant identity is tied to `product_id + units_per_pack`.
- Historical records must remain resolvable even when a product or pack variant is inactive; current catalog availability and historical identity are different concerns.

## 2. Supplies and stock ledger

- Supply lifecycle changes must preserve an auditable operation history.
- StockLedger is append-only; do not mutate historical movement rows as a refactoring shortcut.
- `ledger_sequence` is unique, immutable, and monotonically allocated. Sequence allocation requires concurrency protection.
- Supply correction must express changes through explicit relations/effective views, not by rewriting the original source receipt or its original movement records.
- Any write that can be partially persisted must have an explicit recovery outcome; unknown states must fail closed.

## 3. FIFO determinism

- FIFO replay must be deterministic for the same canonical event input.
- Event ordering must use explicit stable tie-breakers when timestamps collide; correction overlays must not introduce nondeterministic ordering.
- A FIFO replay must not run while another FIFO replay is pending or while the ledger/event snapshot is inconsistent.
- Corrections should produce an effective event set or overlay consumed by the shared FIFO engine. They must not fork a second independent FIFO implementation.
- Replay, allocation snapshots, lot caches, and recovery state must agree after commit.

## 4. Orders and returns

- Creating an order does not reserve stock.
- Stock is deducted at dispatch.
- Completing an order updates settlement/profit state; it must not deduct stock a second time.
- Returns restore inventory through the original dispatch FIFO allocations.
- Partial returns are currently unsupported in the documented lifecycle and must remain unsupported unless deliberately redesigned, migrated, and tested.
- Returned-lot valuation must preserve provable provenance to the original dispatch allocation. Ambiguous or non-one-to-one provenance must fail closed.

## 5. Finance and money

- Buyer payment, seller revenue, platform commission, discounts, cost, and seller profit are distinct values.
- Commission is paid by the buyer and retained by the platform; it is not a seller expense and must not be included in seller profit.
- Seller revenue is goods amount less seller discount.
- Seller profit is seller revenue less FIFO cost.
- MoneyCore uses integer money representation and explicit rounding rules; do not introduce floating-point drift during extraction.

## 6. Operations and recovery

- Operation payloads are immutable once accepted for execution.
- Operations must use idempotency keys and explicit lifecycle phases (including PREPARED and COMMITTED where defined).
- Persist the immutable payload before applying business mutations.
- Multi-step writes must account for partial completion and verify persisted state by read-back/fingerprint.
- A retry must be safe and must not duplicate ledger movements or relationships.
- Unknown or ambiguous partial states are quarantined or blocked; do not guess a successful state.
- Locks protect shared sequence allocation and non-repeatable critical sections.

## 7. Backup and restore

- Backup/restore must validate the backup content, metadata, read-back, hashes, schema identity, Script ID, and Spreadsheet ID as required by the existing contract.
- A successful backup or restore is not established by a status flag alone; expected content must be verified.
- Restore and code rollback are separate from data rollback. Rolling back Apps Script code must not imply that ledger, supplies, orders, or inventory data has been reverted.

## 8. Schema and timezone

- Schema migrations are explicit, versioned, and independently tested.
- A code refactor must not silently run setup, schema migration, data repair, or FIFO rebuild.
- The application timezone configuration, Apps Script project timezone, and spreadsheet timezone must agree according to the existing release contract.
- The feature-branch documentation observed during research uses Europe/Moscow; verify the exact current `dev` configuration before encoding any value into build/release metadata. Do not hardcode a timezone based only on a previous branch.

## 9. Updater and release safety

- Release source must be pinned to an immutable commit.
- Every downloaded artifact/source file is hash-verified before installation.
- Preview and explicit confirmation remain mandatory before a deployment mutation.
- Preserve the target's actual `appsscript.json` and unmanaged project files.
- Take and validate a backup before replacing project content.
- Rollback restores code state only; it is not a substitute for data recovery.
- Manifest v1 and v2 are distinct contracts. Compatibility must be explicit, with updater minimum-version gating where needed.
- Disposable-project runtime acceptance must precede production use of a new deployment artifact.

## 10. Probe isolation

- Runtime probes are not ordinary application modules and must never be included in the production bundle by accident.
- Mutation-capable probes run only against a disposable/restored workbook and a separate Apps Script project.
- CI/unit/integration tests must not require or mutate the live production spreadsheet.

## 11. Change control

Any proposed invariant change must include:
1. the invariant being changed;
2. the reason and expected behavior;
3. data compatibility/migration implications;
4. regression tests;
5. runtime acceptance evidence where external services or persistence are involved;
6. an explicit decision before rollout.
