CREATE TABLE `reading_subscription` (
	`slot` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`callback` text NOT NULL,
	`secret` text NOT NULL,
	`verified_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	CONSTRAINT "single_reading_subscription" CHECK("reading_subscription"."slot" = 'readings')
);
