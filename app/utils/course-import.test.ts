import { describe, expect, it } from 'vitest';
import {
  COURSE_IMPORT_EXAMPLE,
  COURSE_IMPORT_LIMITS,
  MAX_COURSE_IMPORT_BYTES,
  parseCourseImport,
} from './course-import';

const parse = (input: unknown) => parseCourseImport(JSON.stringify(input));

describe('course JSON import', () => {
  it('accepts the visible example and both question types', () => {
    const imported = parse(COURSE_IMPORT_EXAMPLE);
    expect(imported.course).toMatchObject(COURSE_IMPORT_EXAMPLE.course);
    expect(imported.modules[0].units[0].questions).toEqual(
      COURSE_IMPORT_EXAMPLE.modules[0].units[0].questions,
    );
  });

  it('preserves order and supports unlabeled drafts without an image', () => {
    const payload = structuredClone(COURSE_IMPORT_EXAMPLE);
    const { schoolName, authorNames, ...course } = payload.course;
    expect(schoolName).toBeTruthy();
    expect(authorNames).toHaveLength(2);
    expect(parse({ ...payload, course }).course).toMatchObject({
      schoolName: undefined,
      authorNames: undefined,
    });
    payload.modules.push({ ...payload.modules[0], title: 'Second module' });
    payload.modules[1].units.push({
      ...payload.modules[1].units[0],
      title: 'Second unit',
    });
    expect(parse(payload).modules.map((m) => m.title)).toEqual([
      'Getting Started',
      'Second module',
    ]);
    expect(parse(payload).modules[1].units.map((u) => u.title)).toEqual([
      'Input and Output',
      'Second unit',
    ]);
  });

  it('preserves narration paragraphs and allows units without a script', () => {
    const payload = structuredClone(COURSE_IMPORT_EXAMPLE);
    const script = 'First paragraph.\n\nSecond paragraph.';
    payload.modules[0].units[0].audioScript = script;
    expect(parse(payload).modules[0].units[0].audioScript).toBe(script);
    const { audioScript, ...unit } = payload.modules[0].units[0];
    expect(audioScript).toBe(script);
    expect(
      parse({ ...payload, modules: [{ ...payload.modules[0], units: [unit] }] })
        .modules[0].units[0].audioScript,
    ).toBeUndefined();
  });

  it('rejects invalid JSON and extra fields that could set lifecycle or image', () => {
    expect(() => parseCourseImport('{oops')).toThrow('Invalid JSON');
    for (const extra of [
      { status: 'published' },
      { thumbnailKey: 'not-allowed' },
      { createdBy: 'other' },
    ]) {
      expect(() =>
        parse({
          ...COURSE_IMPORT_EXAMPLE,
          course: { ...COURSE_IMPORT_EXAMPLE.course, ...extra },
        }),
      ).toThrow('course: contains an unsupported field');
    }
  });

  it('accepts a single author name or multiple author names, but not both', () => {
    const { authorNames, ...course } = COURSE_IMPORT_EXAMPLE.course;
    expect(authorNames).toHaveLength(2);
    expect(
      parse({
        ...COURSE_IMPORT_EXAMPLE,
        course: {
          ...course,
          schoolName: ' Example University ',
          authorName: ' Ada Okafor ',
        },
      }).course,
    ).toMatchObject({
      schoolName: 'Example University',
      authorName: 'Ada Okafor',
    });
    expect(() =>
      parse({
        ...COURSE_IMPORT_EXAMPLE,
        course: { ...course, authorNames, authorName: 'Ada Okafor' },
      }),
    ).toThrow('not both');
    expect(() =>
      parse({
        ...COURSE_IMPORT_EXAMPLE,
        course: { ...course, authorNames: ['  '] },
      }),
    ).toThrow('course.authorNames[0]');
  });

  it('keeps the optional school level separate from difficulty', () => {
    const { schoolLevel, ...course } = COURSE_IMPORT_EXAMPLE.course;
    expect(schoolLevel).toBe('100 Level');
    expect(
      parse({ ...COURSE_IMPORT_EXAMPLE, course }).course.schoolLevel,
    ).toBeUndefined();
    expect(
      parse({
        ...COURSE_IMPORT_EXAMPLE,
        course: { ...course, schoolLevel: ' 200 Level ' },
      }).course,
    ).toMatchObject({ schoolLevel: '200 Level', level: 'Beginner' });
    expect(() =>
      parse({
        ...COURSE_IMPORT_EXAMPLE,
        course: { ...course, schoolLevel: 'x'.repeat(51) },
      }),
    ).toThrow('course.schoolLevel');
  });

  it('reports the path of a bad question answer', () => {
    const payload = structuredClone(COURSE_IMPORT_EXAMPLE);
    payload.modules[0].units[0].questions[0].answer = 'Mouse';
    expect(() => parse(payload)).toThrow(
      'modules[0].units[0].questions[0].answer',
    );
  });

  it('rejects missing unit arrays and duplicate choices', () => {
    expect(() =>
      parse({ ...COURSE_IMPORT_EXAMPLE, modules: [{ title: 'Empty' }] }),
    ).toThrow('modules[0].units');
    const payload = structuredClone(COURSE_IMPORT_EXAMPLE);
    payload.modules[0].units[0].questions[0].options = [
      'Keyboard',
      '  KEYBOARD',
    ];
    expect(() => parse(payload)).toThrow('each option must be different');
  });

  const largeCourse = (unitCount: number) => ({
    ...COURSE_IMPORT_EXAMPLE,
    modules: Array.from(
      { length: Math.ceil(unitCount / 10) },
      (_module, moduleIndex) => ({
        title: `Module ${moduleIndex + 1}`,
        units: Array.from(
          { length: Math.min(10, unitCount - moduleIndex * 10) },
          (_unit, unitIndex) => ({
            title: `Unit ${unitIndex + 1}`,
            questions: Array.from(
              { length: 40 },
              (_question, questionIndex) => ({
                question: `Practice question ${questionIndex + 1}`,
                questionType: 'openText',
                answer: 'Practice answer',
              }),
            ),
          }),
        ),
      }),
    ),
  });

  it.each([28, 37, 40, 41, 50])(
    'imports all questions in %i units',
    (unitCount) => {
      const units = parse(largeCourse(unitCount)).modules.flatMap(
        ({ units: moduleUnits }) => moduleUnits,
      );
      expect(units).toHaveLength(unitCount);
      expect(units.every(({ questions }) => questions.length === 40)).toBe(
        true,
      );
      expect(units.flatMap(({ questions }) => questions)).toHaveLength(
        unitCount * 40,
      );
    },
  );

  it('rejects one question above the course-wide limit across modules', () => {
    const payload = largeCourse(50);
    payload.modules[4].units[9].questions.push({
      question: 'One extra question',
      questionType: 'openText',
      answer: 'Practice answer',
    });
    expect(() => parse(payload)).toThrow(
      `maximum ${COURSE_IMPORT_LIMITS.questions} questions per import`,
    );
  });

  it('limits payload size in UTF-8 bytes', () => {
    expect(() =>
      parseCourseImport('é'.repeat(MAX_COURSE_IMPORT_BYTES / 2 + 1)),
    ).toThrow('1 MiB');
  });
});
