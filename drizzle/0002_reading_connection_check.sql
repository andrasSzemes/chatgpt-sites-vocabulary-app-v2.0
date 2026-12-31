CREATE TABLE `reading_connection_check` (
	`method` text PRIMARY KEY NOT NULL,
	`outcome` text NOT NULL,
	`checked_at` integer NOT NULL
);
