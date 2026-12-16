CREATE TABLE `place_list_members` (
	`id` int AUTO_INCREMENT NOT NULL,
	`listId` int NOT NULL,
	`userId` int NOT NULL,
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `place_list_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `place_list_members_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `place_lists` (
	`id` int AUTO_INCREMENT NOT NULL,
	`inviteCode` varchar(12) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `place_lists_id` PRIMARY KEY(`id`),
	CONSTRAINT `place_lists_inviteCode_unique` UNIQUE(`inviteCode`)
);
--> statement-breakpoint
CREATE TABLE `places` (
	`id` int AUTO_INCREMENT NOT NULL,
	`listId` int NOT NULL,
	`name` varchar(160) NOT NULL,
	`address` varchar(255),
	`category` varchar(40) NOT NULL,
	`status` enum('want','been') NOT NULL DEFAULT 'want',
	`avgPriceCents` int,
	`rating` int,
	`notes` text,
	`latitude` varchar(24),
	`longitude` varchar(24),
	`visitedOn` varchar(10),
	`osmId` varchar(40),
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `places_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
DROP TABLE `finance_connections`;--> statement-breakpoint
DROP TABLE `finance_entries`;--> statement-breakpoint
DROP TABLE `finance_plans`;