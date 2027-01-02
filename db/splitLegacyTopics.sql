-- Only needed for older local databases with non-French content.
-- Run once, immediately after 0007 and before accepting new requests.
CREATE TEMP TABLE topic_languages AS
WITH used_languages AS (
  SELECT topic_id, target_language FROM readings
  UNION
  SELECT topic_id, target_language FROM cards
)
SELECT t.id AS old_id, t.title, t.description, t.created_at, t.updated_at,
  coalesce(u.target_language, 'fr') AS target_language,
  CASE WHEN row_number() OVER (PARTITION BY t.id ORDER BY u.target_language) = 1 THEN t.id
    ELSE lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
      substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (random() & 3), 1) ||
      substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))
  END AS id
FROM topics AS t LEFT JOIN used_languages AS u ON u.topic_id = t.id;

UPDATE topics SET target_language = m.target_language
FROM topic_languages AS m
WHERE topics.id = m.old_id AND m.old_id = m.id AND topics.target_language <> m.target_language;

INSERT INTO topics (id, target_language, title, description, created_at, updated_at)
SELECT id, target_language, title, description, created_at, updated_at
FROM topic_languages WHERE id <> old_id;

UPDATE readings AS r SET topic_id = m.id
FROM topic_languages AS m
WHERE r.topic_id = m.old_id AND r.target_language = m.target_language AND m.id <> m.old_id;

UPDATE cards AS c SET topic_id = m.id
FROM topic_languages AS m
WHERE c.topic_id = m.old_id AND c.target_language = m.target_language AND m.id <> m.old_id;

DROP TABLE topic_languages;
