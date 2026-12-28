import { sql } from 'drizzle-orm';
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { users } from './users';
import { schools } from './schools';
import { authors } from './authors';

export const courses = sqliteTable(
  'courses',
  {
    id: text('id', { length: 36 }).primaryKey(),
    title: text('title', { length: 255 }).notNull(),
    code: text('code', { length: 50 }).notNull(),
    description: text('description').notNull(),
    schoolId: text('school_id').references(() => schools.id, {
      onDelete: 'set null',
    }),
    authorId: text('author_id').references(() => authors.id, {
      onDelete: 'set null',
    }),
    thumbnailKey: text('thumbnail_key', { length: 511 }),
    level: text('level', { length: 50 }).notNull().default('Beginner'),
    schoolLevel: text('school_level', { length: 50 }),
    category: text('category', { length: 100 }).notNull().default('General'),
    status: text('status', { length: 20 }).notNull().default('pending'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    contentKey: text('content_key', { length: 511 }),
    contentType: text('content_type', { length: 100 }),
    contentSize: integer('content_size'),
    rawText: text('raw_text'),
    publishedAt: text('published_at'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    uniqueIndex('courses_school_code_unique').on(
      sql`coalesce(${table.schoolId}, '')`,
      sql`upper(replace(trim(${table.code}), ' ', ''))`,
    ),
  ],
);

export type SelectCourse = typeof courses.$inferSelect;
export type InsertCourse = typeof courses.$inferInsert;
