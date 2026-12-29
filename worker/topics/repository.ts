type BindValue = string | number | null;
export type Query = (sql: string, ...values: BindValue[]) => Promise<unknown[]>;

async function selectTopics(query: Query, language: string) {
  return query(`
    SELECT t.id, t.title, t.description,
      COUNT(CASE WHEN r.status = 'finished' THEN 1 END) AS finished,
      COUNT(CASE WHEN r.status IN ('ai_pending', 'ai_processing') THEN 1 END) AS preparing,
      COUNT(CASE WHEN r.status = 'ai_completed' THEN 1 END) AS available
    FROM topics AS t
    LEFT JOIN readings AS r ON r.topic_id = t.id AND r.target_language = ?
    GROUP BY t.id
    ORDER BY t.updated_at DESC, t.title COLLATE NOCASE, t.id
  `, language);
}

async function initializeTopics(query: Query) {
  // Check again inside the insert so simultaneous first visits seed the catalog only once.
  const now = Date.now();
  await query(`
    WITH initial(id, title) AS (VALUES (?, ?), (?, ?), (?, ?))
    INSERT INTO topics (id, title, created_at, updated_at)
    SELECT id, title, ?, ? FROM initial WHERE NOT EXISTS (SELECT 1 FROM topics)
  `,
    crypto.randomUUID(), "Work and Career",
    crypto.randomUUID(), "Food, Cooking and Eating Out",
    crypto.randomUUID(), "Everyday Life",
    now, now,
  );
}

type TopicInput = {
  title: string;
  description: string | null;
};

export async function listTopics(query: Query, language: string) {
  let topics = await selectTopics(query, language);
  if (topics.length === 0) {
    await initializeTopics(query);
    topics = await selectTopics(query, language);
  }
  return topics;
}

export async function createTopic(query: Query, { title, description }: TopicInput) {
  const now = Date.now();
  await query(`
    INSERT INTO topics (id, title, description, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `, crypto.randomUUID(), title, description, now, now);
  return { title, description };
}

export async function updateTopic(query: Query, id: string, { title, description }: TopicInput) {
  const now = Date.now();
  const [updated] = await query(`
    UPDATE topics
    SET title = ?, description = ?,
        updated_at = CASE WHEN title = ? AND description IS ? THEN updated_at ELSE ? END
    WHERE id = ?
    RETURNING title, description
  `, title, description, title, description, now, id);
  return updated;
}
