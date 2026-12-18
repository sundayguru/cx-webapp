import { eq, inArray } from 'drizzle-orm';
import { v4 as uuid } from 'uuid';
import { CourseImportError, type CourseImport } from '~/utils/course-import';
import { getDb } from './connection';
import {
  authors,
  courseAuthors,
  courses,
  modules,
  quizzes,
  schools,
  units,
  type InsertModule,
  type InsertQuiz,
  type InsertUnit,
} from './schemas';

// D1 allows 100 bind parameters per statement. At most seven imported
// columns are bound per record (default values are provided by SQLite).
const chunks = <T>(records: T[]) => {
  const batches: T[][] = [];
  for (let i = 0; i < records.length; i += 12) {
    batches.push(records.slice(i, i + 12));
  }
  return batches;
};

export const importCourse = async (
  payload: CourseImport,
  userId: string,
  db = getDb(),
): Promise<string> => {
  const { authorIds = [], schoolId, ...details } = payload.course;

  const [matches, matchingSchool, matchingAuthors] = await Promise.all([
    db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.code, details.code))
      .limit(1),
    schoolId
      ? db
          .select({ id: schools.id })
          .from(schools)
          .where(eq(schools.id, schoolId))
          .limit(1)
      : [],
    authorIds.length
      ? db
          .select({ id: authors.id })
          .from(authors)
          .where(inArray(authors.id, authorIds))
      : [],
  ]);

  if (matches.length) {
    throw new CourseImportError('A course with this code already exists.', 409);
  }
  if (schoolId && !matchingSchool.length) {
    throw new CourseImportError('course.schoolId: school not found.');
  }
  const knownAuthors = new Set(matchingAuthors.map(({ id }) => id));
  const unknownAuthorIndex = authorIds.findIndex((id) => !knownAuthors.has(id));
  if (unknownAuthorIndex !== -1) {
    throw new CourseImportError(
      `course.authorIds[${unknownAuthorIndex}]: author not found.`,
    );
  }

  const courseId = uuid();
  const moduleRows: InsertModule[] = [];
  const unitRows: InsertUnit[] = [];
  const quizRows: InsertQuiz[] = [];

  payload.modules.forEach(({ units: unitItems, ...module }, moduleIndex) => {
    const moduleId = uuid();
    moduleRows.push({ ...module, id: moduleId, courseId, order: moduleIndex });
    unitItems.forEach(({ questions, ...unit }, unitIndex) => {
      const unitId = uuid();
      unitRows.push({ ...unit, id: unitId, moduleId, order: unitIndex });
      questions.forEach((question) => {
        const choices =
          question.questionType === 'choice' ? question.options : null;
        quizRows.push({
          id: uuid(),
          unitId,
          question: question.question,
          questionType: question.questionType,
          // Use the existing quiz player's index encoding, including for numeric choices.
          answer: choices
            ? String(choices.indexOf(question.answer))
            : question.answer,
          options: choices ? JSON.stringify(choices) : null,
        });
      });
    });
  });

  await db.batch([
    db.insert(courses).values({
      ...details,
      id: courseId,
      schoolId,
      authorId: authorIds[0],
      status: 'pending',
      createdBy: userId,
    }),
    ...chunks(authorIds).map((ids) =>
      db
        .insert(courseAuthors)
        .values(ids.map((authorId) => ({ courseId, authorId }))),
    ),
    ...chunks(moduleRows).map((rows) => db.insert(modules).values(rows)),
    ...chunks(unitRows).map((rows) => db.insert(units).values(rows)),
    ...chunks(quizRows).map((rows) => db.insert(quizzes).values(rows)),
  ]);
  return courseId;
};
