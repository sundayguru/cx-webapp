import { parseCourseCode } from './course-code';
import { MAX_SCHOOL_LEVEL_LENGTH } from './school-level';

export const MAX_COURSE_IMPORT_BYTES = 1024 * 1024;
export const COURSE_IMPORT_LIMITS = {
  modules: 50,
  units: 250,
  // Accommodate complete 50-unit courses with 40 questions per unit.
  questions: 2000,
};

type ImportedQuestion =
  | { question: string; questionType: 'openText'; answer: string }
  | {
      question: string;
      questionType: 'choice';
      answer: string;
      options: string[];
    };

type ImportedUnit = {
  title: string;
  content?: string;
  summary?: string;
  rawText?: string;
  audioScript?: string;
  questions: ImportedQuestion[];
};

export type CourseImport = {
  course: {
    title: string;
    code: string;
    description: string;
    level?: string;
    schoolLevel?: string;
    category?: string;
    schoolName?: string;
    authorName?: string;
    authorNames?: string[];
    rawText?: string;
  };
  modules: {
    title: string;
    description?: string;
    rawText?: string;
    units: ImportedUnit[];
  }[];
};

export const COURSE_IMPORT_EXAMPLE = {
  course: {
    title: 'Computer Basics',
    code: 'COMP-101',
    description:
      'Learn how computers receive, process, and display information.',
    level: 'Beginner',
    schoolLevel: '100 Level',
    category: 'Computer Science',
    schoolName: 'Example University',
    authorNames: ['Ada Okafor', 'Samuel Adeyemi'],
  },
  modules: [
    {
      title: 'Getting Started',
      description: 'Meet the parts of a computer.',
      units: [
        {
          title: 'Input and Output',
          content: 'A **keyboard** sends input to a computer.',
          summary: 'Input goes in. Output comes out.',
          audioScript:
            'What happens when you press a key? You send input to the computer.\n\nNow look at your monitor. It shows you the result. That is output.',
          questions: [
            {
              question: 'Which device sends input?',
              questionType: 'choice',
              options: ['Keyboard', 'Monitor', 'Speaker'],
              answer: 'Keyboard',
            },
            {
              question: 'What does an output device do?',
              questionType: 'openText',
              answer: 'It presents information from the computer.',
            },
          ],
        },
      ],
    },
  ],
} satisfies CourseImport;

export class CourseImportError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const fail = (path: string, message: string): never => {
  throw new CourseImportError(`${path}: ${message}`);
};

const objectAt = (value: unknown, path: string, keys: string[]) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return fail(path, 'expected a JSON object.');
  }
  const fields = value as Record<string, unknown>;
  for (const key of Object.keys(fields)) {
    if (!keys.includes(key)) {
      // Don't echo arbitrary keys which might be large or sensitive.
      return fail(
        path,
        `contains an unsupported field. Supported fields: ${keys.join(', ')}.`,
      );
    }
  }
  return fields;
};

const stringAt = (value: unknown, path: string, max?: number): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    return fail(path, 'expected non-empty text.');
  }
  const cleaned = value.trim();
  if (max && cleaned.length > max) {
    return fail(path, `must be ${max} characters or fewer.`);
  }
  return cleaned;
};

const optionalText = (value: unknown, path: string, max?: number) =>
  value === undefined ? undefined : stringAt(value, path, max);

const arrayAt = (
  value: unknown,
  path: string,
  min: number,
  max: number,
): unknown[] => {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    return fail(path, `expected an array with ${min} to ${max} items.`);
  }
  return value;
};

const normalized = (text: string) => text.trim().toLowerCase();

const questionAt = (value: unknown, path: string): ImportedQuestion => {
  const q = objectAt(value, path, [
    'question',
    'questionType',
    'answer',
    'options',
  ]);
  const question = stringAt(q.question, `${path}.question`);
  const answer = stringAt(q.answer, `${path}.answer`);

  if (q.questionType === 'openText') {
    if (q.options !== undefined) {
      fail(`${path}.options`, 'omit options for an open-text question.');
    }
    return { question, questionType: 'openText', answer };
  }
  if (q.questionType !== 'choice') {
    return fail(`${path}.questionType`, 'use "choice" or "openText".');
  }
  const options = arrayAt(q.options, `${path}.options`, 2, 20).map(
    (option, i) => stringAt(option, `${path}.options[${i}]`),
  );
  const normalizedOptions = options.map(normalized);
  if (new Set(normalizedOptions).size !== options.length) {
    fail(`${path}.options`, 'each option must be different.');
  }
  const correctIndex = normalizedOptions.indexOf(normalized(answer));
  if (correctIndex === -1) {
    fail(`${path}.answer`, 'must match the text of one option.');
  }
  return {
    question,
    questionType: 'choice',
    answer: options[correctIndex],
    options,
  };
};

export const parseCourseImport = (raw: string): CourseImport => {
  if (new TextEncoder().encode(raw).byteLength > MAX_COURSE_IMPORT_BYTES) {
    throw new CourseImportError(
      'The JSON payload must be 1 MiB or smaller.',
      413,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    throw new CourseImportError(
      'Invalid JSON. Check your quotes, commas, and brackets.',
    );
  }

  const root = objectAt(parsed, 'Payload', ['course', 'modules']);
  const course = objectAt(root.course, 'course', [
    'title',
    'code',
    'description',
    'level',
    'schoolLevel',
    'category',
    'schoolName',
    'authorName',
    'authorNames',
    'rawText',
  ]);
  if (course.authorName !== undefined && course.authorNames !== undefined) {
    fail('course', 'use either authorName or authorNames, not both.');
  }
  let code: string;
  try {
    code = parseCourseCode(stringAt(course.code, 'course.code', 50));
  } catch (error) {
    return fail(
      'course.code',
      error instanceof Error ? error.message : 'invalid course code.',
    );
  }
  let unitCount = 0;
  let questionCount = 0;

  return {
    course: {
      title: stringAt(course.title, 'course.title', 255),
      code,
      description: stringAt(course.description, 'course.description'),
      level: optionalText(course.level, 'course.level', 50),
      schoolLevel: optionalText(
        course.schoolLevel,
        'course.schoolLevel',
        MAX_SCHOOL_LEVEL_LENGTH,
      ),
      category: optionalText(course.category, 'course.category', 100),
      schoolName: optionalText(course.schoolName, 'course.schoolName', 255),
      authorName: optionalText(course.authorName, 'course.authorName', 255),
      authorNames:
        course.authorNames === undefined
          ? undefined
          : arrayAt(course.authorNames, 'course.authorNames', 0, 50).map(
              (name, i) => stringAt(name, `course.authorNames[${i}]`, 255),
            ),
      rawText: optionalText(course.rawText, 'course.rawText'),
    },
    modules: arrayAt(
      root.modules,
      'modules',
      1,
      COURSE_IMPORT_LIMITS.modules,
    ).map((value, moduleIndex) => {
      const path = `modules[${moduleIndex}]`;
      const module = objectAt(value, path, [
        'title',
        'description',
        'rawText',
        'units',
      ]);
      const unitItems = arrayAt(
        module.units,
        `${path}.units`,
        1,
        COURSE_IMPORT_LIMITS.units,
      );
      unitCount += unitItems.length;
      if (unitCount > COURSE_IMPORT_LIMITS.units) {
        fail(
          'modules',
          `maximum ${COURSE_IMPORT_LIMITS.units} units per import.`,
        );
      }
      return {
        title: stringAt(module.title, `${path}.title`, 255),
        description: optionalText(module.description, `${path}.description`),
        rawText: optionalText(module.rawText, `${path}.rawText`),
        units: unitItems.map((item, unitIndex) => {
          const unitPath = `${path}.units[${unitIndex}]`;
          const unit = objectAt(item, unitPath, [
            'title',
            'content',
            'summary',
            'rawText',
            'audioScript',
            'questions',
          ]);
          const questionItems = arrayAt(
            unit.questions,
            `${unitPath}.questions`,
            0,
            COURSE_IMPORT_LIMITS.questions,
          );
          questionCount += questionItems.length;
          if (questionCount > COURSE_IMPORT_LIMITS.questions) {
            fail(
              'modules',
              `maximum ${COURSE_IMPORT_LIMITS.questions} questions per import.`,
            );
          }
          return {
            title: stringAt(unit.title, `${unitPath}.title`, 255),
            content: optionalText(unit.content, `${unitPath}.content`),
            summary: optionalText(unit.summary, `${unitPath}.summary`),
            rawText: optionalText(unit.rawText, `${unitPath}.rawText`),
            audioScript: optionalText(
              unit.audioScript,
              `${unitPath}.audioScript`,
            ),
            questions: questionItems.map((q, i) =>
              questionAt(q, `${unitPath}.questions[${i}]`),
            ),
          };
        }),
      };
    }),
  };
};
