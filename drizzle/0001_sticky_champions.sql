CREATE TABLE `login_limit` (
	`bucket` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `staff_session` (
	`token` text PRIMARY KEY NOT NULL,
	`company` integer NOT NULL,
	`person` text NOT NULL,
	`revision` text NOT NULL,
	`expires` integer NOT NULL
);
