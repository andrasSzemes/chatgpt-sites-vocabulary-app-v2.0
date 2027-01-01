CREATE TABLE `topic_catalog` (
	`id` integer PRIMARY KEY NOT NULL,
	CONSTRAINT "single_topic_catalog" CHECK("topic_catalog"."id" = 1)
);
