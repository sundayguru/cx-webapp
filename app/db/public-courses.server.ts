import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { getDb } from './connection';
import { courses } from './schemas';

const publicCourseColumns = {
  code: courses.code,
  title: courses.title,
  description: courses.description,
  category: courses.category,
  schoolLevel: courses.schoolLevel,
};

export const getPublicCourseSummaries = () =>
  getDb()
    .select(publicCourseColumns)
    .from(courses)
    .where(eq(courses.status, 'published'))
    .orderBy(sql`${courses.title} collate nocase`, asc(courses.code));

export const getRecentlyPublishedCourses = () =>
  getDb()
    .select({ id: courses.id, code: courses.code, title: courses.title })
    .from(courses)
    .where(eq(courses.status, 'published'))
    .orderBy(
      desc(courses.publishedAt),
      desc(courses.createdAt),
      asc(courses.code),
    )
    .limit(5);

export const getPublicCourseSummary = async (code: string) => {
  const [course] = await getDb()
    .select({ ...publicCourseColumns, id: courses.id })
    .from(courses)
    .where(and(eq(courses.status, 'published'), eq(courses.code, code)))
    .limit(1);
  return course ?? null;
};
