# `src/lib/database` — persistence rules

Scope: the Manan Dexie database and its single repository module. Everything that touches
IndexedDB goes through here. Components must not open tables directly.

## Contracts

- **One database, one write path.** `src/lib/database/manan/database.ts` declares the `manan` schema.
  `src/lib/database/manan/repositories.ts` is the only module that reads or writes tables. UI →
  repository → Dexie. If a component needs a new query, add a repository function and a
  test; do not inline `db.table.where(...)` in a component.
- **The schema is versioned.** Adding a store, index or field means a new Dexie version, an
  upgrade path that preserves existing rows, and a migration case in
  `src/lib/database/manan/schema.test.ts` or `repositories.test.ts`.
- **Never lower a Dexie version or delete a table** to fix a migration. Existing learner
  data is the product.
- The old `nonotes` database is not opened, migrated or deleted. It belongs to the previous
  app; Manan neither reads nor imports it.

## Writes

- One transaction per logical operation: `db.transaction("rw", tables, async () => {...})`.
- Bulk operations use `bulkAdd` / `bulkPut` inside that transaction; never `await` a write
  once per row. Measured: 1,000 chunks cost 4,067 ms per-row vs 76 ms in one bulk call.
- Cascades are mandatory: deleting a course removes its topics, notes, revisions, sources,
  chunks, papers, questions, answers, cards, logs, plan blocks, sessions, attempts and
  progress in the same transaction. `deleteCourse` covers both keep-library and full
  removal; keep its tests green.
- Review grading reads, schedules and writes inside one `rw` transaction.

## Queries

- Use declared indexes; a new index needs the query it serves.
- Bound list queries. Do not `toArray()` an unbounded user-content table in a render path.
- Keep ordering explicit (`sortBy`, `orderBy`); do not rely on insertion order.

## Tests

- `fake-indexeddb` only; never real browser storage. Reset the database between tests.
- Every repository function gets a happy path, a missing/empty case and the constraint that
  matters (cascade, uniqueness, ordering).
- Migration tests open a previous version with representative rows, run the upgrade, and
  assert nothing was lost.
