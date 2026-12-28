import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { courses } from './courses';

// Preserve the pre-migration URL even if a course's code changes. A deleted
// course leaves a tombstone: its old URL must never open someone else's course.
export const courseLegacyCodes = sqliteTable('course_legacy_codes', {
  code: text('code', { length: 50 }).primaryKey(),
  courseId: text('course_id').references(() => courses.id, {
    onDelete: 'set null',
  }),
});
