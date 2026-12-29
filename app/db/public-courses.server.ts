import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from './connection';
import { courseLegacyCodes, courses, schools } from './schemas';
import { normalizedCodeMatches } from './course-identity';
import { normalizeCourseCode } from '~/utils/course-code';
import { NO_SCHOOL_SLUG } from '~/utils/discovery';
import { courseMedia, mediaColumns } from './course-media.server';

const publicCourseColumns = {
  id: courses.id,
  code: courses.code,
  title: courses.title,
  description: courses.description,
  category: courses.category,
  schoolLevel: courses.schoolLevel,
  schoolName: schools.name,
  schoolSlug: schools.slug,
};

export const getPublicCourseSummaries = (db = getDb()) => {
  const media = courseMedia(db);
  return db
    .select({ ...publicCourseColumns, ...mediaColumns(media) })
    .from(courses)
    .leftJoin(schools, eq(courses.schoolId, schools.id))
    .leftJoin(media, eq(courses.id, media.courseId))
    .where(eq(courses.status, 'published'))
    .orderBy(
      sql`${courses.title} collate nocase`,
      asc(courses.code),
      asc(courses.id),
    );
};

export const getRecentlyPublishedCourses = (db = getDb()) =>
  db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      schoolName: schools.name,
      schoolSlug: schools.slug,
    })
    .from(courses)
    .leftJoin(schools, eq(courses.schoolId, schools.id))
    .where(eq(courses.status, 'published'))
    .orderBy(
      desc(courses.publishedAt),
      desc(courses.createdAt),
      asc(courses.code),
      asc(courses.id),
    )
    .limit(5);

export const getPublicCourseSummary = async (
  code: string,
  schoolSlug?: string,
  db = getDb(),
) => {
  const published = () =>
    db
      .select(publicCourseColumns)
      .from(courses)
      .leftJoin(schools, eq(courses.schoolId, schools.id));

  if (schoolSlug !== undefined) {
    const [course] = await published()
      .where(
        and(
          eq(courses.status, 'published'),
          normalizedCodeMatches(code),
          schoolSlug === NO_SCHOOL_SLUG
            ? isNull(courses.schoolId)
            : eq(schools.slug, schoolSlug),
        ),
      )
      .limit(1);
    return course ?? null;
  }

  // The original global code may belong to a pending/deleted course; never
  // accidentally expose a different school's published course via that link.
  let [alias] = await db
    .select({ id: courseLegacyCodes.courseId })
    .from(courseLegacyCodes)
    .where(eq(courseLegacyCodes.code, code))
    .limit(1);
  if (!alias) {
    const aliases = await db
      .select({ id: courseLegacyCodes.courseId })
      .from(courseLegacyCodes)
      .where(
        eq(
          sql<string>`upper(replace(trim(${courseLegacyCodes.code}), ' ', ''))`,
          normalizeCourseCode(code),
        ),
      )
      .limit(2);
    if (aliases.length > 1) {
      return null;
    }
    [alias] = aliases;
  }
  if (alias) {
    if (!alias.id) {
      return null;
    }
    const [course] = await published()
      .where(and(eq(courses.status, 'published'), eq(courses.id, alias.id)))
      .limit(1);
    return course ?? null;
  }

  // Unqualified new codes are supported only if one public match exists.
  // Canonical catalogue and sitemap links are always school-qualified.
  const matches = await published()
    .where(and(eq(courses.status, 'published'), normalizedCodeMatches(code)))
    .limit(2);
  return matches.length === 1 ? matches[0] : null;
};
