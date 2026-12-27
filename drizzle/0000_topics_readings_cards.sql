CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "topics_title_nonempty" CHECK(length(trim("topics"."title")) > 0)
) STRICT;
--> statement-breakpoint
CREATE TABLE `readings` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`target_language` text NOT NULL,
	`difficulty_level` text NOT NULL,
	`title` text,
	`text` text,
	`translations` text,
	`highlights` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'ai_pending' NOT NULL,
	`worker_task_id` text,
	`worker_started_at` integer,
	`generation_attempts` integer DEFAULT 0 NOT NULL,
	`last_generation_error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "readings_difficulty_level" CHECK("readings"."difficulty_level" IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
	CONSTRAINT "readings_translations_array" CHECK("readings"."translations" IS NULL
        OR (json_valid("readings"."translations")
          AND json_type("readings"."translations") = 'array')),
	CONSTRAINT "readings_highlights_array" CHECK(json_valid("readings"."highlights") AND json_type("readings"."highlights") = 'array'),
	CONSTRAINT "readings_status" CHECK("readings"."status" IN (
          'ai_pending',
          'ai_processing',
          'ai_completed',
          'ai_failed',
          'discarded',
          'finished'
        )),
	CONSTRAINT "readings_generated_content" CHECK("readings"."status" IN ('ai_pending', 'ai_processing', 'ai_failed')
        OR ("readings"."title" IS NOT NULL
          AND "readings"."text" IS NOT NULL
          AND "readings"."translations" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`expression` text NOT NULL,
	`source_context` text,
	`source_focus_start` integer,
	`source_focus_end` integer,
	`expression_normalized` text,
	`status` text DEFAULT 'ai_pending' NOT NULL,
	`context` text,
	`focus_start` integer,
	`focus_end` integer,
	`expression_translation` text,
	`context_translation` text,
	`worker_task_id` text,
	`worker_started_at` integer,
	`generation_attempts` integer DEFAULT 0 NOT NULL,
	`last_generation_error` text,
	`target_language` text NOT NULL,
	`translation_language` text NOT NULL,
	`expression_difficulty` text,
	`topic_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cards_status" CHECK("cards"."status" IN (
          'ai_pending',
          'ai_processing',
          'ai_completed',
          'ai_failed',
          'anki_ready',
          'anki_saved',
          'discarded'
        )),
	CONSTRAINT "cards_expression_difficulty" CHECK("cards"."expression_difficulty" IS NULL
        OR "cards"."expression_difficulty" IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
	CONSTRAINT "cards_source_offsets" CHECK(("cards"."source_context" IS NULL
          AND "cards"."source_focus_start" IS NULL
          AND "cards"."source_focus_end" IS NULL)
        OR ("cards"."source_context" IS NOT NULL
          AND "cards"."source_focus_start" IS NOT NULL
          AND "cards"."source_focus_end" IS NOT NULL
          AND "cards"."source_focus_start" >= 0
          AND "cards"."source_focus_end" > "cards"."source_focus_start")),
	CONSTRAINT "cards_focus_offsets" CHECK(("cards"."focus_start" IS NULL
          AND "cards"."focus_end" IS NULL)
        OR ("cards"."focus_start" IS NOT NULL
          AND "cards"."focus_end" IS NOT NULL
          AND "cards"."focus_start" >= 0
          AND "cards"."focus_end" > "cards"."focus_start"))
) STRICT;
