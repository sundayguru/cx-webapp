ALTER TABLE `courses` ADD `published_at` text;--> statement-breakpoint
-- The legacy publish action recorded one notification per recipient. Recover
-- the latest known publication time once per course, without using edit dates.
WITH publication_events AS (
  SELECT action_url, MAX(created_at) AS published_at
  FROM notifications
  WHERE title = 'New Course Published' AND action_url LIKE '/courses/%'
  GROUP BY action_url
)
UPDATE courses
SET published_at = (
  SELECT strftime('%Y-%m-%dT%H:%M:%fZ', publication_events.published_at)
  FROM publication_events
  WHERE publication_events.action_url = '/courses/' || courses.id
)
WHERE status = 'published' AND published_at IS NULL;
