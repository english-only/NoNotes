# `lib/db` — persistence rules

Scope: Dexie schema, client, repositories. Everything that touches IndexedDB goes through
here. Components must not open tables directly.

## Contracts

- **Repositories are the only write path.** UI → `lib/db/repositories/*` → Dexie. If a
  component needs a new query, add a repository function and a test — do not inline
  `db.table.where(...)` in a component.
- **Schema is versioned.** `lib/db/index.ts` holds `version(1..4)` stores/upgrades. Adding
  a store, index or field means: new `this.version(n).stores(...)`, an upgrade path that
  preserves existing rows, and a case in `db-migration.test.ts`.
- **Never lower a Dexie version or delete a table** to fix a migration. Existing user data
  is the product.

## Writes

- One transaction per logical operation. `db.transaction("rw", tables, async () => {...})`.
- Bulk operations use `bulkAdd` / `bulkPut` / `createChunks` — never `await` inside a
  `for` loop over rows. Measured: 1,000 chunks = 4,067 ms per-row vs 76 ms bulk (53×).
- Per-row loops are allowed only when each row needs its own read-validate-write cycle;
  say why in a comment.
- Cascades are mandatory: deleting a course removes its decks, cards, chunks, sources,
  topics and reviews in the same transaction. Cover it in `cascades.test.ts`.

## Queries

- Use the declared indexes; adding an index requires a justification (which query, which
  plan) in the PR description or commit body.
- Bound list queries. No unbounded `toArray()` over user content in a render path.
- Keep result ordering explicit (`sortBy`, `orderBy`) — do not rely on insertion order.

## Tests

- `fake-indexeddb` only; never real browser storage. Reset the DB between tests.
- Every repository function gets a test for: happy path, empty result, and the constraint
  that matters (cascade, uniqueness, ordering).
- Migration tests open a v(n-1) database with representative rows, run the upgrade, and
  assert nothing was lost.
