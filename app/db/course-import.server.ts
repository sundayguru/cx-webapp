import { and, sql } from 'drizzle-orm';
import { v4 as uuid } from 'uuid';
import { CourseImportError, type CourseImport } from '~/utils/course-import';
import {
  COURSE_CODE_CONFLICT,
  isCourseCodeConflict,
  parseCourseCode,
} from '~/utils/course-code';
import { normalizedCodeMatches, schoolScopeMatches } from './course-identity';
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

type NamedTable = typeof schools | typeof authors;

const nameMatches = (table: NamedTable, name: string) =>
  sql`trim(${table.name}) COLLATE NOCASE = ${name}`;

// Resolve inside the batch so concurrent imports can reuse records inserted
// by the previous transaction. Prefer exact spelling if old variants coexist.
const namedId = (table: NamedTable, name: string) =>
  sql<string>`(SELECT ${table.id} FROM ${table}
    WHERE ${nameMatches(table, name)}
    ORDER BY (${table.name} = ${name}) DESC, ${table.id}
    LIMIT 1)`;

const ensureNamedRecord = (
  db: ReturnType<typeof getDb>,
  table: NamedTable,
  name: string,
  userId: string,
) => {
  const id = uuid();
  const baseSlug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 200) || 'name';
  // Distinct names can produce the same slug, especially with punctuation.
  const slug = `${baseSlug}-${id}`;
  return db.insert(table).select(sql`
    SELECT ${id}, ${name}, ${slug}, ${userId}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE ${nameMatches(table, name)})
  `);
};

export const importCourse = async (
  payload: CourseImport,
  userId: string,
  db = getDb(),
): Promise<string> => {
  const { authorName, authorNames, schoolName, ...details } = payload.course;
  const code = parseCourseCode(details.code);
  const seenNames = new Set<string>();
  const names = (authorNames ?? (authorName ? [authorName] : [])).filter(
    (name) => {
      // Match SQLite NOCASE folding so references cannot duplicate.
      const key = name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
      if (seenNames.has(key)) {
        return false;
      }
      seenNames.add(key);
      return true;
    },
  );

  const existing = await db
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(
        normalizedCodeMatches(code),
        schoolName
          ? sql`${courses.schoolId} = ${namedId(schools, schoolName)}`
          : schoolScopeMatches(null),
      ),
    )
    .limit(1);
  if (existing.length) {
    throw new CourseImportError(COURSE_CODE_CONFLICT, 409);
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

  const courseInsert = db.insert(courses).values({
    ...details,
    code,
    id: courseId,
    schoolId: schoolName ? namedId(schools, schoolName) : undefined,
    authorId: names[0] ? namedId(authors, names[0]) : undefined,
    status: 'pending',
    createdBy: userId,
  });
  const referenceWrites = [
    ...(schoolName ? [ensureNamedRecord(db, schools, schoolName, userId)] : []),
    ...names.map((name) => ensureNamedRecord(db, authors, name, userId)),
  ];
  const first = referenceWrites.at(0);
  try {
    await db.batch([
      first ?? courseInsert,
      ...referenceWrites.slice(1),
      ...(first ? [courseInsert] : []),
      ...chunks(names).map((group) =>
        db.insert(courseAuthors).values(
          group.map((name) => ({
            courseId,
            authorId: namedId(authors, name),
          })),
        ),
      ),
      ...chunks(moduleRows).map((rows) => db.insert(modules).values(rows)),
      ...chunks(unitRows).map((rows) => db.insert(units).values(rows)),
      ...chunks(quizRows).map((rows) => db.insert(quizzes).values(rows)),
    ]);
  } catch (error) {
    if (isCourseCodeConflict(error)) {
      throw new CourseImportError(COURSE_CODE_CONFLICT, 409);
    }
    throw error;
  }
  return courseId;
};
