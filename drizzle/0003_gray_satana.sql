CREATE TABLE `beta_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`digest` text NOT NULL,
	`label` text NOT NULL,
	`slots` integer NOT NULL,
	`issued` integer NOT NULL,
	`expires` integer NOT NULL,
	`revoked` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `beta_invites_digest_unique` ON `beta_invites` (`digest`);--> statement-breakpoint
CREATE TABLE `beta_passes` (
	`digest` text PRIMARY KEY NOT NULL,
	`invite` text NOT NULL,
	`user_id` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`invite`) REFERENCES `beta_invites`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `beta_passes_user_id_unique` ON `beta_passes` (`user_id`);--> statement-breakpoint
CREATE INDEX `beta_passes_by_invite` ON `beta_passes` (`invite`);