CREATE TABLE `board_history` (
	`source` text NOT NULL,
	`day` text NOT NULL,
	`updated` integer NOT NULL,
	`positions` text NOT NULL,
	PRIMARY KEY(`source`, `day`)
);
--> statement-breakpoint
CREATE TABLE `check_windows` (
	`part` text PRIMARY KEY NOT NULL,
	`started` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `linked_seats` (
	`account` text PRIMARY KEY NOT NULL,
	`member` text NOT NULL,
	FOREIGN KEY (`member`) REFERENCES `beta_passes`(`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `linked_seats_member_unique` ON `linked_seats` (`member`);--> statement-breakpoint
CREATE TABLE `source_health` (
	`id` text PRIMARY KEY NOT NULL,
	`attempted` integer NOT NULL,
	`succeeded` integer NOT NULL,
	`failures` integer NOT NULL
);
