// Match the SQLite unique index: trim surrounding ASCII spaces, remove
// internal spaces in printed university codes and fold ASCII case.
export const normalizeCourseCode = (code: string) =>
  code.replace(/ /g, '').replace(/[a-z]/g, (letter) => letter.toUpperCase());

export const parseCourseCode = (code: unknown) => {
  if (typeof code !== 'string') {
    throw new Error('Provide a course code.');
  }
  const normalized = normalizeCourseCode(code);
  if (!normalized || normalized.length > 50 || /[\s/\\?#]/.test(normalized)) {
    throw new Error('Provide a valid course code of up to 50 characters.');
  }
  return normalized;
};

export const COURSE_CODE_CONFLICT =
  'A course with this code already exists at the selected school.';

export class CourseCodeConflictError extends Error {
  constructor() {
    super(COURSE_CODE_CONFLICT);
  }
}

// Drizzle and D1 may wrap constraint failures; do not misclassify other
// foreign-key or unique constraints as course-code conflicts.
export const isCourseCodeConflict = (error: unknown): boolean => {
  if (error instanceof CourseCodeConflictError) {
    return true;
  }
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    /UNIQUE constraint failed: (?:index ['"]courses_school_code_unique['"]|courses\.code(?:, courses\.school_id)?|courses\.school_id, courses\.code)/i.test(
      error.message,
    ) ||
    (error.cause !== error && isCourseCodeConflict(error.cause))
  );
};
