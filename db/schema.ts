import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey().notNull(),
    targetLanguage: text("target_language").notNull().default("fr"),
    title: text("title").notNull(),
    description: text("description"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  table => [
    check("topics_title_nonempty", sql`length(trim(${table.title})) > 0`),
  ],
);

export const readings = sqliteTable(
  "readings",
  {
    id: text("id").primaryKey().notNull(),
    topicId: text("topic_id").notNull().references(() => topics.id),
    targetLanguage: text("target_language").notNull(),
    difficultyLevel: text("difficulty_level").notNull(),
    title: text("title"),
    text: text("text"),
    translations: text("translations"),
    highlights: text("highlights").notNull().default("[]"),
    status: text("status").notNull().default("ai_pending"),
    workerTaskId: text("worker_task_id"),
    workerStartedAt: integer("worker_started_at"),
    generationAttempts: integer("generation_attempts").notNull().default(0),
    lastGenerationError: text("last_generation_error"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    finishedAt: integer("finished_at"),
  },
  table => [
    index("readings_topic_status").on(table.topicId, table.status),
    check("readings_difficulty_level", sql`${table.difficultyLevel} IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`),
    check(
      "readings_translations_array",
      sql`${table.translations} IS NULL
        OR (json_valid(${table.translations})
          AND json_type(${table.translations}) = 'array')`,
    ),
    check("readings_highlights_array", sql`json_valid(${table.highlights}) AND json_type(${table.highlights}) = 'array'`),
    check(
      "readings_status",
      sql`${table.status} IN (
          'ai_pending',
          'ai_processing',
          'ai_completed',
          'ai_failed',
          'discarded',
          'finished'
        )`,
    ),
    check(
      "readings_generated_content",
      sql`${table.status} IN ('ai_pending', 'ai_processing', 'ai_failed')
        OR (${table.title} IS NOT NULL
          AND ${table.text} IS NOT NULL
          AND ${table.translations} IS NOT NULL)`,
    ),
  ],
);

export const cards = sqliteTable(
  "cards",
  {
    id: text("id").primaryKey().notNull(),
    expression: text("expression").notNull(),
    sourceContext: text("source_context"),
    sourceFocusStart: integer("source_focus_start"),
    sourceFocusEnd: integer("source_focus_end"),
    expressionNormalized: text("expression_normalized"),
    status: text("status").notNull().default("ai_pending"),
    context: text("context"),
    focusStart: integer("focus_start"),
    focusEnd: integer("focus_end"),
    expressionTranslation: text("expression_translation"),
    contextTranslation: text("context_translation"),
    workerTaskId: text("worker_task_id"),
    workerStartedAt: integer("worker_started_at"),
    generationAttempts: integer("generation_attempts").notNull().default(0),
    lastGenerationError: text("last_generation_error"),
    targetLanguage: text("target_language").notNull(),
    translationLanguage: text("translation_language").notNull(),
    expressionDifficulty: text("expression_difficulty"),
    topicId: text("topic_id").notNull().references(() => topics.id),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  table => [
    index("cards_topic_status").on(table.topicId, table.status),
    check(
      "cards_status",
      sql`${table.status} IN (
          'ai_pending',
          'ai_processing',
          'ai_completed',
          'ai_failed',
          'anki_ready',
          'anki_saved',
          'discarded'
        )`,
    ),
    check(
      "cards_expression_difficulty",
      sql`${table.expressionDifficulty} IS NULL
        OR ${table.expressionDifficulty} IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`,
    ),
    check(
      "cards_source_offsets",
      sql`(${table.sourceContext} IS NULL
          AND ${table.sourceFocusStart} IS NULL
          AND ${table.sourceFocusEnd} IS NULL)
        OR (${table.sourceContext} IS NOT NULL
          AND ${table.sourceFocusStart} IS NOT NULL
          AND ${table.sourceFocusEnd} IS NOT NULL
          AND ${table.sourceFocusStart} >= 0
          AND ${table.sourceFocusEnd} > ${table.sourceFocusStart})`,
    ),
    check(
      "cards_focus_offsets",
      sql`(${table.focusStart} IS NULL
          AND ${table.focusEnd} IS NULL)
        OR (${table.focusStart} IS NOT NULL
          AND ${table.focusEnd} IS NOT NULL
          AND ${table.focusStart} >= 0
          AND ${table.focusEnd} > ${table.focusStart})`,
    ),
  ],
);

// Each generation queue has one Work subscription for this single-learner Site.
export const workSubscriptions = sqliteTable("work_subscriptions", {
  type: text("type", { enum: ["readings", "cards"] }).primaryKey().notNull(),
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  callback: text("callback").notNull(),
  secret: text("secret").notNull(),
  verifiedAt: integer("verified_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, table => [
  check("work_subscription_type", sql`${table.type} IN ('readings', 'cards')`),
]);
