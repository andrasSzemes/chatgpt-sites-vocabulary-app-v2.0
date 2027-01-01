import { env } from "cloudflare:workers";

type BindValue = string | number | null;

export async function query(sql: string, ...values: BindValue[]): Promise<unknown[]> {
  const { results } = await env.DB.prepare(sql).bind(...values).all();
  return results;
}

export async function batch(statements: [string, ...BindValue[]][]) {
  const commands = statements.map(([sql, ...values]) => env.DB.prepare(sql).bind(...values));
  const results = await env.DB.batch(commands);
  return results.map(result => result.results);
}
