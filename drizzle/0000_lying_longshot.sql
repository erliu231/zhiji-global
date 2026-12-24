CREATE TABLE `marks` (
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`item` text NOT NULL,
	PRIMARY KEY(`user_id`, `kind`, `item`)
);
--> statement-breakpoint
CREATE TABLE `source_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`checked` integer NOT NULL,
	`payload` text NOT NULL
);
