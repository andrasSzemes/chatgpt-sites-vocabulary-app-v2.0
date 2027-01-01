// Match D1 batch semantics in the local server and in-memory tests.
export function sqliteBatch(db, statements) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const results = statements.map(([sql, ...values]) => db.prepare(sql).all(...values));
    db.exec("COMMIT");
    return results;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
