# Presentation

Presentation contains user-facing views and adapters that format application read models or diagnostic reports for display. It must not own business rules, persistence, or state-changing workflows.

## Subsystems

- [diagnostics/README.md](diagnostics/README.md) — read-only diagnostic views.
- [fifo/README.md](fifo/README.md) — historical FIFO valuation sheet and chart.
- [supplies/README.md](supplies/README.md) — supply-form edit events and presentation coordination.

## Rules

- Call Application use cases through public facades; do not call underscore helpers across modules.
- Keep output formatting and UI service calls here; do not duplicate preflight or domain logic.
- Preserve existing menu/trigger entrypoint names when relocating a view.
- Each functional subfolder must have its own README and focused tests.
