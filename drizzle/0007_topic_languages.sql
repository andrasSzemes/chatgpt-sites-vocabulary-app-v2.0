-- Every existing topic in the hosted database is French. New topics
-- always receive the selected language explicitly from the server.
ALTER TABLE `topics` ADD COLUMN `target_language` text NOT NULL DEFAULT 'fr';
--> statement-breakpoint
CREATE INDEX `cards_topic_status` ON `cards` (`topic_id`,`status`);
--> statement-breakpoint
CREATE INDEX `readings_topic_status` ON `readings` (`topic_id`,`status`);
