// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { RouterContextProvider } from 'react-router';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { getUserFromRequest } from '~/utils/session.server';
import { canViewCourse } from '~/utils/course-visibility';
import { MAX_COURSE_IMPORT_BYTES } from '~/utils/course-import';
import { action, loader } from './create';

const runtime = vi.hoisted(() => ({ DB: undefined as unknown as D1Database }));
vi.mock('cloudflare:workers', () => ({ env: runtime }));
vi.mock('~/utils/session.server', () => ({ getUserFromRequest: vi.fn() }));

let mf: Miniflare;
const sql = (statement: string) => runtime.DB.prepare(statement).run();
const count = async (table: string) =>
  (
    await runtime.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
      n: number;
    }>()
  )?.n;

const viewer = (isAdmin: boolean) =>
  vi.mocked(getUserFromRequest).mockResolvedValue({
    id: 'import-admin',
    isAdmin,
  } as NonNullable<Awaited<ReturnType<typeof getUserFromRequest>>>);

const fixture = (code: string, units: number) => ({
  course: {
    title: 'Synthetic health education regression fixture',
    code,
    description: 'Disposable test course, not real study material.',
    schoolName: `Test school ${code}`,
    authorNames: [`Test author ${code}`],
  },
  modules: Array.from({ length: Math.ceil(units / 10) }, (_module, m) => ({
    title: `Module ${m + 1}`,
    units: Array.from({ length: Math.min(units - 10 * m, 10) }, (_unit, u) => ({
      title: `Lesson ${m * 10 + u + 1}`,
      content: '**Example** lesson.',
      audioScript: 'Example narration.\n\nSecond paragraph.',
      questions: Array.from({ length: 40 }, (_question, q) => ({
        question: `Question ${q + 1}`,
        questionType: 'openText',
        answer: 'Example answer',
      })),
    })),
  })),
});

const submit = (payload: string, origin = 'https://coursexquiz.test') => {
  const body = new FormData();
  body.set('intent', 'import-json');
  body.set('payload', payload);
  return action({
    request: new Request('https://coursexquiz.test/create', {
      method: 'POST',
      headers: { Origin: origin },
      body,
    }),
    params: {},
    context: new RouterContextProvider(),
    unstable_pattern: '/create',
  } as Parameters<typeof action>[0]);
};

const load = () =>
  loader({
    request: new Request('https://coursexquiz.test/create'),
    params: {},
    context: new RouterContextProvider(),
    unstable_pattern: '/create',
  } as Parameters<typeof loader>[0]);

beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2025-04-04',
    d1Databases: { DB: 'course-import-limit-tests' },
  });
  runtime.DB = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const migration of readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    for (const statement of readFileSync(`drizzle/${migration}`, 'utf8')
      .split('--> statement-breakpoint')
      .map((part) => part.trim())
      .filter(Boolean)) {
      await sql(statement);
    }
  }
  await sql(
    `INSERT INTO users (id,firstName,lastName,email,is_admin) VALUES ('import-admin','Import','Admin','import-admin@example.test',1)`,
  );
});

afterAll(async () => {
  await mf?.dispose();
});

beforeEach(() => viewer(true));

describe('admin JSON import through the create route and real D1', () => {
  it('imports all 1,640 questions, preserves unit content, and keeps the course private', async () => {
    const result = await submit(JSON.stringify(fixture('LARGE-1640', 41)));
    expect(result.data).toHaveProperty('courseId');
    const draft = await runtime.DB.prepare(
      `SELECT id, status, created_by AS createdBy FROM courses WHERE code = 'LARGE-1640'`,
    ).first<{ id: string; status: string; createdBy: string }>();
    expect(draft).toMatchObject({
      status: 'pending',
      createdBy: 'import-admin',
    });
    expect(canViewCourse(draft!, null)).toBe(false);
    expect(canViewCourse(draft!, { id: 'another-user', isAdmin: false })).toBe(
      false,
    );
    const lessons = await runtime.DB.prepare(
      `SELECT u.title, u.content, u.audio_script AS audioScript, count(q.id) AS questions FROM courses c JOIN modules m ON m.course_id=c.id JOIN units u ON u.module_id=m.id LEFT JOIN quizzes q ON q.unit_id=u.id WHERE c.code='LARGE-1640' GROUP BY u.id ORDER BY m."order",u."order"`,
    ).all<{
      title: string;
      content: string;
      audioScript: string;
      questions: number;
    }>();
    expect(lessons.results).toHaveLength(41);
    expect(lessons.results.reduce((n, unit) => n + unit.questions, 0)).toBe(
      1640,
    );
    for (let i = 0; i < lessons.results.length; i++) {
      expect(lessons.results[i]).toEqual({
        title: `Lesson ${i + 1}`,
        content: '**Example** lesson.',
        audioScript: 'Example narration.\n\nSecond paragraph.',
        questions: 40,
      });
    }
    const before = await Promise.all(
      ['courses', 'modules', 'units', 'quizzes', 'authors', 'schools'].map(
        count,
      ),
    );
    expect(
      (await submit(JSON.stringify(fixture('LARGE-1640', 41)))).init?.status,
    ).toBe(409);
    expect(
      await Promise.all(
        ['courses', 'modules', 'units', 'quizzes', 'authors', 'schools'].map(
          count,
        ),
      ),
    ).toEqual(before);
  });

  it('imports duplicate codes across schools, rejects same-school case/space variants, including with no school', async () => {
    const first = fixture('SCHOOL101', 1);
    first.course.schoolName = 'NOUN identity fixture';
    const second = fixture(' school 101 ', 1);
    second.course.schoolName = 'EBSU identity fixture';
    expect((await submit(JSON.stringify(first))).data).toHaveProperty(
      'courseId',
    );
    expect((await submit(JSON.stringify(second))).data).toHaveProperty(
      'courseId',
    );
    const before = await Promise.all(
      ['courses', 'modules', 'units', 'quizzes', 'schools', 'authors'].map(
        count,
      ),
    );
    const repeated = fixture('SCHOOL101', 1);
    repeated.course.schoolName = 'ebsu IDENTITY fixture';
    expect((await submit(JSON.stringify(repeated))).init?.status).toBe(409);
    expect(
      await Promise.all(
        ['courses', 'modules', 'units', 'quizzes', 'schools', 'authors'].map(
          count,
        ),
      ),
    ).toEqual(before);
    const unassigned = {
      ...second,
      course: { ...second.course, schoolName: undefined },
    };
    expect((await submit(JSON.stringify(unassigned))).data).toHaveProperty(
      'courseId',
    );
    expect((await submit(JSON.stringify(unassigned))).init?.status).toBe(409);
    expect(
      await runtime.DB.prepare(
        "SELECT count(*) AS n FROM courses WHERE code='SCHOOL101'",
      ).first(),
    ).toEqual({ n: 3 });
  });

  it('requires administrator permission in both the loader and the create action', async () => {
    const payload = JSON.stringify(fixture('UNAUTHORIZED', 41));
    const before = await count('courses');
    vi.mocked(getUserFromRequest).mockResolvedValue(null);
    expect(await load()).toEqual({ canImportJson: false });
    expect((await submit(payload)).init?.status).toBe(401);
    viewer(false);
    expect(await load()).toEqual({ canImportJson: false });
    expect((await submit(payload)).init?.status).toBe(403);
    viewer(true);
    expect(await load()).toEqual({ canImportJson: true });
    expect((await submit(payload, 'https://other.example')).init?.status).toBe(
      403,
    );
    expect(await count('courses')).toBe(before);
  });

  it('enforces the 2,000 question and 1 MiB UTF-8 limits before persisting records', async () => {
    const before = await count('courses');
    const overLimit = fixture('OVER-2000', 50);
    overLimit.modules[4].units[9].questions.push({
      question: 'Extra',
      questionType: 'openText',
      answer: 'Example',
    });
    const rejected = await submit(JSON.stringify(overLimit));
    expect(rejected.init?.status).toBe(400);
    expect(rejected.data).toMatchObject({
      error: expect.stringContaining('maximum 2000 questions per import'),
    });
    const overSize = fixture('OVER-BYTES', 1);
    overSize.course.description = 'é'.repeat(MAX_COURSE_IMPORT_BYTES / 2);
    const oversized = await submit(JSON.stringify(overSize));
    expect(oversized.init?.status).toBe(413);
    expect(oversized.data).toMatchObject({
      error: expect.stringContaining('1 MiB'),
    });
    expect(await count('courses')).toBe(before);
  });

  it('rolls back the entire import, including references, if the final question insert fails', async () => {
    const tables = [
      'courses',
      'modules',
      'units',
      'quizzes',
      'authors',
      'schools',
      'course_authors',
    ];
    const before = await Promise.all(tables.map(count));
    await sql(
      `CREATE TRIGGER reject_test_question BEFORE INSERT ON quizzes WHEN NEW.question='FORCED-LAST-QUESTION-FAILURE' BEGIN SELECT RAISE(ABORT,'forced rollback'); END;`,
    );
    const bad = fixture('ROLLBACK-1640', 41);
    bad.modules[4].units[0].questions[39].question =
      'FORCED-LAST-QUESTION-FAILURE';
    const result = await submit(JSON.stringify(bad));
    expect(result.init?.status).toBe(500);
    expect(result.data).toMatchObject({
      error: 'Import failed. No course records were saved.',
    });
    expect(await Promise.all(tables.map(count))).toEqual(before);
  });
});
