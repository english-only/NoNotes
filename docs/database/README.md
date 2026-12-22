# Database

The running application's database code lives with the code under `lib/db/manan/`. This folder is the documentation index so database material is easy to find without duplicating the implementation.

## Runtime database (v1)

Manan v1 stores learner data locally in IndexedDB through Dexie, under the database name `manan`.

| File | Responsibility |
| --- | --- |
| `lib/db/manan/database.ts` | Dexie database declaration, schema versions and upgrade paths. |
| `lib/db/manan/schema.ts` | Record types and stored shapes. |
| `lib/db/manan/repositories.ts` | The only read/write path for tables: transactions, bulk writes, cascades, import/export. |
| `lib/db/manan/seed.ts` | Initial seeding (curriculum/course data). |
| `lib/db/manan/settings.ts` | Settings persistence. |
| `lib/db/manan/client.ts` | Browser client entry point. |
| `lib/db/AGENTS.md` | Binding persistence rules for this folder. |
| `lib/db/manan/*.test.ts(x)` | Repository, schema, migration, seed, export and settings tests using `fake-indexeddb`. |

There are no server-side SQL migration files in the repository yet; v2's hosted Postgres/Supabase schema is proposed only.

## Design documents

| Document | Scope |
| --- | --- |
| [`../plans/manan-v2/DATA_MODEL.md`](../plans/manan-v2/DATA_MODEL.md) | Postgres schema, RLS, RPCs, and the local/Dexie adapter used in demo mode. |
| [`../plans/manan-v2/SPEC.md`](../plans/manan-v2/SPEC.md) §15–§16 | Proposed v2 hosted Postgres/Supabase data model, row ownership, RLS, storage, cascades and indexes. Awaiting approval. |
