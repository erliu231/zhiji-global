CREATE TABLE `replies` (
	`id` text PRIMARY KEY NOT NULL,
	`topic` text NOT NULL,
	`author` text NOT NULL,
	`byline` text NOT NULL,
	`body` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`topic`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `replies_by_topic` ON `replies` (`topic`,`created`);--> statement-breakpoint
CREATE INDEX `replies_by_user` ON `replies` (`author`,`created`);--> statement-breakpoint
CREATE TABLE `reports` (
	`topic` text NOT NULL,
	`author` text NOT NULL,
	PRIMARY KEY(`topic`, `author`),
	FOREIGN KEY (`topic`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`author` text NOT NULL,
	`byline` text NOT NULL,
	`kind` text NOT NULL,
	`product` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`stars` integer,
	`stage` text DEFAULT 'open' NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `topics_newest` ON `topics` (`created`);--> statement-breakpoint
CREATE INDEX `topics_by_user` ON `topics` (`author`,`created`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_review` ON `topics` (`author`,`product`) WHERE stars IS NOT NULL;--> statement-breakpoint
CREATE TABLE `votes` (
	`topic` text NOT NULL,
	`author` text NOT NULL,
	PRIMARY KEY(`topic`, `author`),
	FOREIGN KEY (`topic`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
