import { env } from "cloudflare:workers";

type BindValue = string | number | null;

export async function query(sql: string, ...values: BindValue[]): Promise<unknown[]> {
  const { results } = await env.DB.prepare(sql).bind(...values).all();
  return results;
}
