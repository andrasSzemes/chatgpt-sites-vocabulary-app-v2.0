import { query } from "#database";

export type SubscriptionType = "readings" | "cards";

export type Subscription = {
  type: SubscriptionType;
  id: string;
  owner: string;
  callback: string;
  secret: string;
  verified_at: number;
  expires_at: number;
};

export async function activeSubscription(type: SubscriptionType) {
  const [row] = await query(`
    SELECT * FROM work_subscriptions WHERE type = ? AND expires_at > ?
  `, type, Date.now());
  return row as Subscription | undefined;
}

export async function activeSubscriber(type: SubscriptionType) {
  const [row] = await query(`
    SELECT owner FROM work_subscriptions WHERE type = ? AND expires_at > ?
  `, type, Date.now());
  return (row as { owner: string } | undefined)?.owner;
}

export async function storeSubscription(target: Subscription, now: number) {
  const { type, id, owner, callback, secret, verified_at, expires_at } = target;
  const [stored] = await query(`
    INSERT INTO work_subscriptions (type, id, owner, callback, secret, verified_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(type) DO UPDATE SET id = excluded.id, callback = excluded.callback,
      owner = excluded.owner, secret = excluded.secret, verified_at = excluded.verified_at,
      expires_at = excluded.expires_at
    WHERE work_subscriptions.owner = excluded.owner OR work_subscriptions.expires_at <= ?
    RETURNING id
  `, type, id, owner, callback, secret, verified_at, expires_at, now);
  return Boolean(stored);
}

export async function removeSubscription(type: SubscriptionType, owner: string, callback: string) {
  await query(`
    DELETE FROM work_subscriptions WHERE type = ? AND owner = ? AND callback = ?
  `, type, owner, callback);
}

export async function removeGoneSubscription(target: Subscription) {
  // A delayed 410 must not remove a subscription renewed during delivery.
  await query(`
    DELETE FROM work_subscriptions
    WHERE type = ? AND id = ? AND secret = ? AND expires_at = ? AND verified_at = ?
  `, target.type, target.id, target.secret, target.expires_at, target.verified_at);
}
