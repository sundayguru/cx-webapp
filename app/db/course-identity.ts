import { eq, sql } from 'drizzle-orm';
import { normalizeCourseCode } from '~/utils/course-code';
import { courses } from './schemas/courses';

// Keep the SQL expression identical to the unique index for actual index use.
export const normalizedCodeMatches = (code: string) =>
  eq(
    sql<string>`upper(replace(trim(${courses.code}), ' ', ''))`,
    normalizeCourseCode(code),
  );

export const schoolScopeMatches = (schoolId: string | null) =>
  eq(sql<string>`coalesce(${courses.schoolId}, '')`, schoolId ?? '');
