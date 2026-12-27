# Cloudflare D1: Concepts, SQL, Queries, Indexes, and Migrations

## Purpose

This document introduces Cloudflare D1 from first principles and then shows how it is used from a Cloudflare Worker and a ChatGPT Site.

It covers:

- what kind of database D1 is;
- where and how it is hosted;
- its advantages and tradeoffs;
- table creation and data types;
- inserting, reading, updating, and deleting data;
- prepared statements and batches from TypeScript;
- indexes and query plans;
- migrations and table changes;
- SQL compatibility and platform limits;
- the additional workflow rules that apply in ChatGPT Sites.

## What D1 is

Cloudflare D1 is a managed, serverless relational database built on SQLite.

Those terms mean different things:

| Term | Meaning |
| --- | --- |
| Relational | Data is organized into tables, rows, columns, keys, and relationships. |
| SQL | The database is queried and modified using SQLite-compatible SQL. |
| SQLite-based | D1 uses SQLite's query engine and follows most SQLite semantics. |
| Managed | Cloudflare operates the database service, storage, durability, backups, and infrastructure. |
| Serverless | The application does not provision or maintain a database server process. Capacity and access are provided as a platform service. |

D1 is not an SQLite file placed inside a Worker. A Worker isolate is temporary and does not own the database file. D1 is a separate Cloudflare-managed service that the Worker accesses through a binding.

```text
Browser or client
       │ HTTP request
       ▼
Cloudflare Worker
       │ env.DB binding
       ▼
Cloudflare D1 service
       │
       └── managed SQLite-compatible database
```

The Worker contains application code. D1 contains durable relational data.

## How D1 is hosted

Each D1 database has a primary database instance. Cloudflare chooses a primary location automatically by default, normally near the place where the database is created. A location hint or a jurisdiction restriction can be selected during creation.

Jurisdiction settings control where the database is stored and run. Cloudflare currently documents `eu`, `us`, and `fedramp` jurisdictions. A jurisdiction must be selected when the database is created and cannot be added or changed later.

Optional global read replication creates read-only replicas in Cloudflare regions closer to users. Replicas reduce read latency and increase read capacity, but they do not move writes away from the primary. Applications must use D1's Sessions API to take advantage of read replicas and preserve the required consistency between related queries.

Without the Sessions API, queries continue to use the primary database even when read replication is enabled.

## How D1 fits into ChatGPT Sites

A server-backed Site declares a logical D1 binding in `.openai/hosting.json`:

```json
{
  "project_id": "<sites-project-id>",
  "d1": "DB",
  "r2": null
}
```

`DB` is the binding name, not a password or connection string. Sites provisions or attaches the hosted D1 resource and makes it available to the Worker as `env.DB`.

```ts
interface Env {
  DB: D1Database;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const result = await env.DB.prepare("SELECT 1 AS value").first<{
      value: number;
    }>();

    return Response.json(result);
  },
};
```

A Site that uses D1 must be Worker-backed. It cannot be a purely static deployment because browser code must not receive direct database access.

Local preview databases and hosted databases are separate. Applying a local migration does not change the hosted database.

## D1 compared with other Cloudflare storage products

| Product | Best suited for |
| --- | --- |
| D1 | Structured relational data, SQL queries, filtering, joins, and constraints. |
| Workers KV | Globally distributed key-value reads where eventual consistency is acceptable. |
| R2 | Files and large objects such as images, audio, video, and exports. |
| Durable Objects | Strongly consistent state combined with coordination, serialization, or real-time behavior. |

D1 is a good choice when the data has relationships or the application benefits from SQL. It is not automatically the best place for uploaded files, large binary objects, cache entries, or real-time coordination.

## Advantages

### Familiar relational model

D1 supports tables, indexes, joins, foreign keys, constraints, views, and much of SQLite SQL. Existing SQL knowledge transfers well.

### No database server to operate

There is no PostgreSQL or MySQL server to patch, scale, expose to the network, or keep alive. Cloudflare manages the service.

### Native Worker integration

The Worker receives a typed `D1Database` binding. It does not need a TCP database driver, a connection pool, or credentials in each query.

### Prepared statements

Values can be bound safely through placeholders, which prevents user-controlled values from becoming executable SQL.

### Atomic batches

Multiple prepared statements can be sent with `env.DB.batch([...])`. D1 executes them in order inside one managed SQLite transaction and rolls back the batch if a statement or commit fails.

### SQLite features

D1 supports a subset of SQLite extensions, including JSON functions, math functions, and FTS5 full-text search.

### Recovery and observability

D1 includes query metadata such as rows read and rows written. Cloudflare also provides Time Travel point-in-time recovery within the plan's retention window.

### Optional read replication

Read replicas can reduce global read latency when the application uses the Sessions API correctly.

## Tradeoffs and disadvantages

### It is not PostgreSQL or MySQL

D1 follows SQLite semantics. Database-specific PostgreSQL or MySQL features, types, procedures, extensions, administration commands, and drivers are not automatically available.

### One database has bounded size and throughput

An individual D1 database is designed as a relatively small database. Cloudflare's architecture encourages horizontal partitioning across multiple databases for large multi-tenant systems.

Each individual database processes queries serially. Slow queries reduce the total throughput of that database, and excessive concurrent work can eventually return an overloaded error.

### Writes go through the primary

Read replication helps reads, not write scaling. Write-heavy workloads may need a different data model or product.

### No manual transaction control through the Worker API

Statements such as `BEGIN`, `COMMIT`, `ROLLBACK`, and `SAVEPOINT` are rejected through the Worker binding and REST API. Use `batch()` or a single atomic SQL statement instead.

### SQLite schema changes can require table reconstruction

Simple `ALTER TABLE` operations are easy, but complex changes may require creating a replacement table, copying data, dropping the old table, and renaming the new one.

### Indexes have a cost

Indexes improve reads but consume storage and add work to inserts, updates, and deletes. An index should exist because a real query pattern benefits from it.

### Platform limits apply

Database size, query duration, row size, bound parameters, columns, result size, and per-invocation calls are limited. D1 is not a drop-in replacement for every general-purpose database workload.

## SQLite data model

SQLite and D1 use five fundamental storage classes:

| Storage class | Typical use |
| --- | --- |
| `NULL` | Missing value. |
| `INTEGER` | Whole numbers, booleans represented as `0` or `1`, and integer timestamps. |
| `REAL` | Floating-point numbers. |
| `TEXT` | Strings, ISO timestamps, and serialized JSON. |
| `BLOB` | Binary data within D1's row and value limits. |

JavaScript and D1 do not have identical types:

- JavaScript `boolean` values are stored as `INTEGER` and read back as `0` or `1`.
- JavaScript `undefined` is not a supported bound value; use `null` when the schema permits it.
- JavaScript `BigInt` is not supported by the binding API. SQLite can store signed 64-bit integers, but JavaScript numbers are precisely safe only through `Number.MAX_SAFE_INTEGER`.
- JavaScript objects are not stored automatically. Serialize them to JSON text or normalize them into relational tables.
- Dates should have an explicit convention, such as Unix milliseconds in `INTEGER` or ISO 8601 strings in `TEXT`.

Use `STRICT` tables where possible so SQLite enforces declared column types more consistently.

## Creating a table

The following schema creates a small, generic task table:

```sql
CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'cancelled')),
  metadata_json TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
```

Important elements:

| Element | Purpose |
| --- | --- |
| `PRIMARY KEY` | Uniquely identifies a row. |
| `NOT NULL` | Prevents a missing value. |
| `DEFAULT` | Supplies a value when the insert omits the column. |
| `CHECK` | Enforces an application invariant in the database. |
| `STRICT` | Requests stricter SQLite type enforcement. |

Generate text identifiers such as UUIDs in application code:

```ts
const id = crypto.randomUUID();
```

Do not create tables during normal request handling. Put schema changes in migrations so they run once, are reviewed, and are versioned with the source code.

## Foreign keys

D1 enforces foreign keys by default. A relationship can be declared when the table is created:

```sql
CREATE TABLE task_comments (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
) STRICT;
```

The database then prevents invalid references. `ON DELETE CASCADE` removes related comments when their parent task is deleted.

Foreign keys express data integrity. They do not replace application authorization: the Worker must still verify that the authenticated user may access the row.

## Accessing D1 from a Worker

The normal sequence is:

```text
env.DB
  └── prepare(SQL)
        └── bind(values)
              └── first(), run(), raw(), or batch()
```

Use placeholders for every value that is not a fixed part of the SQL statement.

### Insert data

```ts
type CreateTask = {
  ownerId: string;
  title: string;
  metadata?: Record<string, unknown>;
};

async function createTask(db: D1Database, input: CreateTask) {
  const now = Date.now();
  const id = crypto.randomUUID();

  const result = await db.prepare(`
    INSERT INTO tasks (
      id,
      owner_id,
      title,
      metadata_json,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    id,
    input.ownerId,
    input.title,
    input.metadata ? JSON.stringify(input.metadata) : null,
    now,
    now,
  ).run();

  return { id, result };
}
```

### Read one row

```ts
type TaskRow = {
  id: string;
  owner_id: string;
  title: string;
  status: "pending" | "completed" | "cancelled";
  metadata_json: string | null;
  created_at: number;
  updated_at: number;
};

async function getTask(
  db: D1Database,
  ownerId: string,
  taskId: string,
): Promise<TaskRow | null> {
  return db.prepare(`
    SELECT
      id,
      owner_id,
      title,
      status,
      metadata_json,
      created_at,
      updated_at
    FROM tasks
    WHERE owner_id = ? AND id = ?
  `).bind(ownerId, taskId).first<TaskRow>();
}
```

`first<T>()` returns the first matching row or `null`.

### Read multiple rows

```ts
async function listPendingTasks(
  db: D1Database,
  ownerId: string,
  limit: number,
): Promise<TaskRow[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  const result = await db.prepare(`
    SELECT
      id,
      owner_id,
      title,
      status,
      metadata_json,
      created_at,
      updated_at
    FROM tasks
    WHERE owner_id = ? AND status = 'pending'
    ORDER BY created_at DESC
    LIMIT ?
  `).bind(ownerId, safeLimit).run<TaskRow>();

  return result.results;
}
```

`run<T>()` returns a `D1Result<T>` containing `success`, `results`, and `meta`. The metadata includes useful measurements such as rows read and rows written.

### Update data

```ts
async function completeTask(
  db: D1Database,
  ownerId: string,
  taskId: string,
) {
  return db.prepare(`
    UPDATE tasks
    SET status = 'completed', updated_at = ?
    WHERE owner_id = ?
      AND id = ?
      AND status = 'pending'
    RETURNING id, status, updated_at
  `).bind(Date.now(), ownerId, taskId).first<{
    id: string;
    status: "completed";
    updated_at: number;
  }>();
}
```

The status predicate makes the state transition atomic. If another request has already changed the row, the statement returns no row rather than overwriting the newer state.

### Delete data

```ts
async function deleteTask(
  db: D1Database,
  ownerId: string,
  taskId: string,
) {
  return db.prepare(`
    DELETE FROM tasks
    WHERE owner_id = ? AND id = ?
  `).bind(ownerId, taskId).run();
}
```

The ownership predicate is intentional. A database lookup by identifier alone is not an authorization check.

## Prepared statements and SQL injection

Never interpolate user-controlled values into SQL:

```ts
// Unsafe: input becomes executable SQL text.
const statement = env.DB.prepare(
  `SELECT * FROM tasks WHERE title = '${userInput}'`,
);
```

Bind values instead:

```ts
const statement = env.DB
  .prepare("SELECT * FROM tasks WHERE title = ?")
  .bind(userInput);
```

Placeholders represent values, not table names, column names, or SQL keywords. Dynamic identifiers require an application-controlled allowlist.

## Multiple statements and atomic work

D1 manages transactions for Worker code. Use `batch()` when several prepared statements must succeed or fail together:

```ts
const now = Date.now();

const results = await env.DB.batch([
  env.DB.prepare(`
    UPDATE tasks
    SET status = 'completed', updated_at = ?
    WHERE id = ? AND owner_id = ? AND status = 'pending'
  `).bind(now, taskId, ownerId),

  env.DB.prepare(`
    INSERT INTO task_audit (
      id,
      task_id,
      action,
      created_at
    ) VALUES (?, ?, 'completed', ?)
  `).bind(crypto.randomUUID(), taskId, now),
]);
```

D1 executes the statements in order in one SQLite transaction. If a statement fails or the transaction cannot commit, none of the batch changes take effect.

For conditional state changes, one guarded `UPDATE ... WHERE ... RETURNING` statement is often safer and cheaper than a separate `SELECT` followed by an `UPDATE`.

Do not send `BEGIN`, `COMMIT`, or `ROLLBACK` yourself.

## Main Worker binding methods

| Method | Use |
| --- | --- |
| `prepare(sql)` | Creates a prepared statement without executing it. |
| `bind(...values)` | Binds values to `?` or numbered placeholders. |
| `first<T>()` | Returns the first row or `null`. |
| `run<T>()` | Executes a statement and returns `D1Result<T>`. |
| `raw()` | Returns rows as arrays rather than objects. |
| `batch(statements)` | Executes several prepared statements atomically in one managed transaction. |
| `exec(sql)` | Executes raw SQL text; better suited to trusted administrative input than request data. |

Prefer prepared statements for application queries. Use one statement per `prepare()` call and `batch()` for multiple statements.

## Indexes

An index is an additional data structure that lets SQLite find matching rows without scanning the entire table.

Indexes are useful for columns that frequently appear in:

- `WHERE` predicates;
- `JOIN` conditions;
- sorting and range queries;
- uniqueness rules;
- recurring multi-column filters.

### Create a single-column index

```sql
CREATE INDEX IF NOT EXISTS idx_tasks_owner_id
  ON tasks(owner_id);
```

### Create a unique index

```sql
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique
  ON users(email);
```

A unique index both accelerates lookups and enforces uniqueness.

### Create a composite index

The pending-task query filters by owner and status and sorts by creation time:

```sql
CREATE INDEX IF NOT EXISTS idx_tasks_owner_status_created
  ON tasks(owner_id, status, created_at DESC);
```

Column order matters. SQLite can normally use the leftmost prefix of a composite index:

```text
Index: (owner_id, status, created_at)

WHERE owner_id = ?                              useful
WHERE owner_id = ? AND status = ?               useful
WHERE owner_id = ? AND status = ? ORDER BY ...  useful
WHERE status = ?                                 usually not useful
```

### Create a partial index

A partial index includes only rows matching a predicate:

```sql
CREATE INDEX IF NOT EXISTS idx_tasks_pending_by_owner
  ON tasks(owner_id, created_at DESC)
  WHERE status = 'pending';
```

This can be smaller and cheaper to maintain when completed rows greatly outnumber active rows.

### List indexes

```sql
SELECT name, type, sql
FROM sqlite_schema
WHERE type = 'index';
```

### Check whether an index is used

```sql
EXPLAIN QUERY PLAN
SELECT *
FROM tasks
WHERE owner_id = ? AND status = 'pending'
ORDER BY created_at DESC;
```

Look for `SEARCH ... USING INDEX` in the plan. `SCAN` often indicates a full table scan, although a scan can still be correct for small tables or queries returning much of the table.

After creating indexes, `PRAGMA optimize` lets SQLite update query-planner statistics when appropriate:

```sql
PRAGMA optimize;
```

### Modify or remove an index

An existing index definition is not edited in place. Drop and recreate it through a migration:

```sql
DROP INDEX IF EXISTS idx_tasks_owner_id;

CREATE INDEX idx_tasks_owner_status
  ON tasks(owner_id, status);
```

### Index tradeoffs

Every relevant insert, update, and delete must also update the index. Indexes consume storage and increase rows written. They should be selected from actual query patterns and verified with `EXPLAIN QUERY PLAN` and D1 query metadata.

D1 billing counts rows read and rows written, not only rows returned. A useful index can therefore reduce both latency and cost.

## Migrations

A migration is a versioned SQL file that changes the database schema in a repeatable order.

```text
migrations/
├── 0001_create_tasks.sql
├── 0002_add_task_status_index.sql
└── 0003_add_task_priority.sql
```

D1 records applied migration names in a bookkeeping table named `d1_migrations` by default. Only unapplied migrations are applied, in numeric order.

### Create a migration

For a new Cloudflare CLI project:

```sh
cf d1 migrations create add_task_priority
```

Wrangler projects can use:

```sh
npx wrangler d1 migrations create <database-name> add_task_priority
```

Then edit the generated SQL file:

```sql
ALTER TABLE tasks
  ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;

CREATE INDEX idx_tasks_owner_priority
  ON tasks(owner_id, priority DESC);
```

### List and apply migrations

Cloudflare CLI:

```sh
# Show pending migrations.
cf d1 migrations list <database-id>

# Apply to local development state.
cf d1 migrations apply <database-id> --local

# Apply to the hosted database.
cf d1 migrations apply <database-id>
```

Wrangler has equivalent `wrangler d1 migrations list` and `wrangler d1 migrations apply` commands.

### Sites migration workflow

The standard Sites starter uses schema declarations and generated migrations:

1. Change the schema source, normally `db/schema.ts`.
2. Run `npm run db:generate`.
3. Inspect the generated SQL and Drizzle metadata.
4. Commit the schema, migration SQL, and metadata together.
5. Apply pending migrations to the local preview database using the starter's local migration command.
6. Publish through the Sites workflow.
7. Sites applies hosted migrations before uploading the new Worker version.

Do not separately apply a Sites-managed hosted migration unless the project's deployment procedure explicitly requires it. The source-controlled migration history and the deployment workflow should stay in agreement.

Applied migrations are immutable history. Never edit or delete a migration that may already have run. Append a new migration to correct or extend the schema.

A failed deployment can still leave a migration applied. Always inspect the actual hosted migration state before retrying an uncertain deployment.

## Changing an existing table

### Add a nullable column

```sql
ALTER TABLE tasks
  ADD COLUMN description TEXT;
```

Existing rows receive `NULL`.

### Add a required column

Existing rows need a valid value. In a Sites migration, use a non-null constant default:

```sql
ALTER TABLE tasks
  ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;
```

Avoid dynamic defaults in ordinary `ADD COLUMN` migrations. If the correct value depends on each row, separate the schema change from the data backfill.

### Rename a column

```sql
ALTER TABLE tasks
  RENAME COLUMN title TO display_title;
```

Renaming is a breaking application change. The deployed Worker and the hosted schema must remain compatible throughout deployment.

### Drop a column

```sql
ALTER TABLE tasks
  DROP COLUMN metadata_json;
```

Before dropping a column, remove code and indexes that depend on it. For safer deployments, first release code that no longer reads the column, then drop it in a later migration.

### Complex table changes

SQLite cannot express every table alteration directly. The general reconstruction pattern is:

1. Create a replacement table with the desired schema.
2. Copy or transform data into it.
3. Verify constraints.
4. Drop the old table.
5. Rename the replacement table.
6. Recreate indexes, triggers, and views.

For example:

```sql
PRAGMA defer_foreign_keys = on;

CREATE TABLE tasks_new (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

INSERT INTO tasks_new (
  id,
  owner_id,
  title,
  status,
  created_at,
  updated_at
)
SELECT
  id,
  owner_id,
  title,
  status,
  created_at,
  updated_at
FROM tasks;

DROP TABLE tasks;
ALTER TABLE tasks_new RENAME TO tasks;

CREATE INDEX idx_tasks_owner_status_created
  ON tasks(owner_id, status, created_at DESC);

PRAGMA foreign_key_check;
```

This approach can be expensive for a large table. Sites migrations should remain bounded and schema-focused. Large data backfills should run as a separate, observable, resumable application job rather than making deployment depend on a long migration.

## Safe migration strategy for deployments

Prefer backward-compatible, multi-step changes:

```text
Release 1: add a nullable column
Release 2: write both old and new representations
Backfill:  populate old rows in a resumable job
Release 3: read only the new representation
Release 4: add stricter constraints or remove the old column
```

This expand-and-contract approach avoids requiring the new code and the new schema to become active at exactly the same instant.

## Is every SQL command available?

No.

D1 supports most SQLite conventions, not every SQL dialect and not every SQLite capability in every execution context.

### Generally available

- `SELECT`, `INSERT`, `UPDATE`, and `DELETE`;
- `CREATE TABLE`, `ALTER TABLE`, and `DROP TABLE` within SQLite's capabilities;
- indexes, views, triggers, foreign keys, and constraints supported by D1;
- common joins, subqueries, common table expressions, and `RETURNING`;
- JSON functions, math functions, and FTS5 from D1's supported extension subset;
- supported schema-inspection and optimization `PRAGMA` statements.

### Important restrictions

- Manual transaction-control statements such as `BEGIN`, `COMMIT`, `END`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`, and `ROLLBACK TO` are rejected through the Worker binding and REST API.
- Only a documented subset of SQLite `PRAGMA` statements and extensions is supported.
- PostgreSQL, MySQL, and SQL Server-specific syntax and features are not part of SQLite merely because they are SQL.
- One `prepare()` call should contain one statement; use `batch()` for multiple application statements.
- API and platform limits constrain statement size, parameters, duration, rows, columns, and result size.
- D1 types follow SQLite rather than PostgreSQL or MySQL type systems.
- Direct TCP database connections and conventional connection pools are not how Workers access D1.

When a feature matters to the architecture, verify it in the current D1 SQL compatibility documentation rather than assuming that generic SQL support implies it exists.

## Current platform limits

The following limits are a snapshot of Cloudflare's documentation on 2026-12-13 and can change. Always check the current [D1 limits page](https://developers.cloudflare.com/d1/platform/limits/) before making an architectural decision.

| Limit | Workers Paid | Free |
| --- | ---: | ---: |
| Maximum database size | 10 GB | 500 MB |
| Maximum account storage | 1 TB | 5 GB |
| Databases per account | 1,000,000 | 10 |
| Time Travel retention | 30 days | 7 days |
| Queries per Worker invocation | 1,000 | 50 |

Limits that apply to both plans include:

| Limit | Value |
| --- | ---: |
| Columns per table | 100 |
| Columns in a query result | 100 |
| Maximum row, string, or BLOB size | 2 MB |
| Maximum SQL statement length | 100 KB |
| Maximum bound parameters per query | 100 |
| Maximum SQL query duration | 30 seconds |
| Maximum query result size | 50 MB |
| Compound `SELECT` terms | 5 |

Rows per table are not assigned a separate numeric maximum, but the database-size and other platform limits still apply.

Each statement inside `batch()` must satisfy the individual statement limits. A batch counts as one query against the per-Worker-invocation query limit, even though it contains multiple statements.

## Common mistakes

- Treating D1 as memory local to a Worker isolate.
- Sending a D1 binding or database access to browser code.
- Interpolating user data into SQL strings instead of using `bind()`.
- Trusting TypeScript types without runtime validation.
- Looking up a row by ID without also enforcing ownership or authorization.
- Creating tables or indexes during request handling.
- Editing an already-applied migration.
- Assuming local and hosted databases share data or migration state.
- Adding indexes without checking actual query patterns.
- Creating a separate index for an `INTEGER PRIMARY KEY` that already uses SQLite's row identifier.
- Using `SELECT *` when the application needs only a few columns.
- Performing a read and then a write when one guarded atomic statement would be safer.
- Assuming HTTP request concurrency means one D1 database executes writes concurrently.
- Storing files in D1 when R2 is the appropriate object store.
- Assuming every SQL dialect or SQLite extension is supported.

## Practical design checklist

Before adding D1 to a Site:

1. Confirm that the data is relational and belongs in D1 rather than R2, KV, or Durable Objects.
2. Choose the Site binding name, normally `DB`.
3. Design ownership fields and authorization predicates before API routes.
4. Define strict tables, primary keys, constraints, and timestamp conventions.
5. Identify common queries and create only the indexes they need.
6. Put every schema change in an append-only migration.
7. Apply and test migrations against a local database first.
8. Use prepared statements and bound values in Worker code.
9. Use atomic statements or `batch()` for related changes.
10. Inspect query plans and `rows_read` or `rows_written` metadata.
11. Test duplicate requests, concurrent state transitions, and failed deployments.
12. Check current D1 limits before relying on database size or throughput assumptions.

## Official references

- [Cloudflare D1 documentation](https://developers.cloudflare.com/d1/)
- [D1 Workers Binding API](https://developers.cloudflare.com/d1/worker-api/)
- [D1 prepared statement methods](https://developers.cloudflare.com/d1/worker-api/prepared-statements/)
- [D1 SQL statements and compatibility](https://developers.cloudflare.com/d1/sql-api/sql-statements/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [D1 indexes](https://developers.cloudflare.com/d1/best-practices/use-indexes/)
- [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/)
- [D1 data location](https://developers.cloudflare.com/d1/configuration/data-location/)
- [D1 read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/)
- [D1 platform limits](https://developers.cloudflare.com/d1/platform/limits/)
