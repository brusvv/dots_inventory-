# Application / FIFO

Application-level FIFO use cases and projection coordination.

## Subsystems

- [projections/README.md](projections/README.md) — post-replay projection hook registry and dispatch contract.

## Boundaries

- Deterministic FIFO ordering, replay planning and valuation rules belong in Domain.
- Spreadsheet reads/writes, archive persistence, locking and replay orchestration remain in their owning modules.
- Projection hooks are invoked synchronously by the replay coordinator; preserve their position before IncrementalFifo in the ordered manifest.
