CREATE TABLE `work_subscriptions` (
	`type` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`callback` text NOT NULL,
	`secret` text NOT NULL,
	`verified_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	CONSTRAINT "work_subscription_type" CHECK("work_subscriptions"."type" IN ('readings', 'cards'))
);
--> statement-breakpoint
INSERT INTO `work_subscriptions` (`type`, `id`, `owner`, `callback`, `secret`, `verified_at`, `expires_at`)
SELECT `slot`, `id`, `owner`, `callback`, `secret`, `verified_at`, `expires_at` FROM `reading_subscription`;
--> statement-breakpoint
DROP TABLE `reading_subscription`;
