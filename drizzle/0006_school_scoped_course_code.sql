-- Preserve every old global-code URL before enabling duplicates across schools.
CREATE TABLE `course_legacy_codes` (
  `code` text(50) PRIMARY KEY NOT NULL,
  `course_id` text,
  FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `course_legacy_codes` (`code`, `course_id`)
SELECT `code`, `id` FROM `courses`;
--> statement-breakpoint
-- Build the new constraint while the old one is still present. No table
-- rebuild or changes to any course IDs, references, or published records.
CREATE UNIQUE INDEX `courses_school_code_unique` ON `courses` (coalesce(`school_id`, ''), upper(replace(trim(`code`), ' ', '')));
--> statement-breakpoint
DROP INDEX `courses_code_unique`;
