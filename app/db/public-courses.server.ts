import { and, asc, eq } from 'drizzle-orm';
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
    .orderBy(asc(courses.code));

export const getPublicCourseSummary = async (code: string) => {
  const [course] = await getDb()
    .select({ ...publicCourseColumns, id: courses.id })
    .from(courses)
    .where(and(eq(courses.status, 'published'), eq(courses.code, code)))
    .limit(1);
  return course ?? null;
};
