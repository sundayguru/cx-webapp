// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { getCoursesWithPagination, getAllCourseMetadata } from './courses';
import {
  getPublicCourseSummaries,
  getRecentlyPublishedCourses,
} from './public-courses.server';
import {
  createQuizSession,
  getQuizSessionById,
  updateQuizSession,
} from './quizzes';
import {
  groupCoursesByCategory,
  matchesMedia,
  parseMediaFilter,
} from '~/utils/course-browse';

const runtime = vi.hoisted(() => ({ DB: undefined as unknown as D1Database }));
vi.mock('cloudflare:workers', () => ({ env: runtime }));
let mf: Miniflare;
const sql = (statement: string) => runtime.DB.prepare(statement).run();
beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2025-04-04',
    d1Databases: { DB: 'course-browse' },
  });
  runtime.DB = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const file of readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    for (const statement of readFileSync(`drizzle/${file}`, 'utf8')
      .split('--> statement-breakpoint')
      .map((value) => value.trim())
      .filter(Boolean)) {
      await sql(statement);
    }
  }
  await sql(
    "INSERT INTO users (id,firstName,lastName,email,is_admin) VALUES ('owner','Owner','Test','owner@example.test',1),('learner','Learner','Test','learner@example.test',0)",
  );
  await sql(
    "INSERT INTO schools (id,name,slug) VALUES ('visible','Visible school','visible'),('private','Private school','private')",
  );
  await sql(
    "INSERT INTO authors (id,name,slug) VALUES ('author','Visible author','visible-author'),('hidden-author','Private author','private-author')",
  );
  await sql(
    "INSERT INTO courses (id,title,code,description,category,status,created_by,school_id,author_id,published_at) VALUES ('video','Biology','B101','Fixture','Science','published','owner','visible','author','2026-01-03'),('audio','Algebra','A101','Fixture','Science','published','owner','visible','author','2026-01-01'),('both','Calculus','C101','Fixture','Mathematics','published','owner','visible','author','2026-01-02'),('text','Writing','W101','Fixture','Humanities','published','owner','visible',NULL,'2026-01-04'),('draft','PRIVATE','D101','Fixture','Hidden subject','pending','owner','private','hidden-author',NULL),('mine','My draft','M101','Fixture','My subject','pending','learner',NULL,NULL,NULL)",
  );
  await sql(
    "INSERT INTO modules (id,course_id,title) VALUES ('ma','audio','Audio'),('mv','video','Video'),('mb','both','Mixed'),('mt','text','Text'),('md','draft','Draft')",
  );
  await sql(
    "INSERT INTO units (id,module_id,title,audio_url,video_url) VALUES ('a','ma','A','audio.mp3',NULL),('v','mv','V',NULL,'https://video.example/clip'),('b1','mb','B1','audio.wav',NULL),('b2','mb','B2',NULL,'video.mp4'),('t','mt','T','   ',''),('d','md','D','secret.mp3','secret.mp4')",
  );
});
afterAll(async () => {
  await mf?.dispose();
});

it('public media availability includes real URLs, ignores blank strings, and excludes draft courses', async () => {
  const rows = await getPublicCourseSummaries();
  expect(
    rows.map(({ id, hasAudio, hasVideo }) => [id, hasAudio, hasVideo]),
  ).toEqual([
    ['audio', true, false],
    ['video', false, true],
    ['both', true, true],
    ['text', false, false],
  ]);
  expect(
    rows.filter((row) => matchesMedia(row, 'both')).map((row) => row.id),
  ).toEqual(['both']);
  expect(
    rows.filter((row) => matchesMedia(row, 'audio')).map((row) => row.id),
  ).toEqual(['audio', 'both']);
  expect(
    rows.filter((row) => matchesMedia(row, 'video')).map((row) => row.id),
  ).toEqual(['video', 'both']);
  expect(parseMediaFilter('malicious')).toBe('');
  expect(
    groupCoursesByCategory(rows, (row) => row.category).map((group) => [
      group.name,
      group.courses.map((row) => row.id),
    ]),
  ).toEqual([
    ['Humanities', ['text']],
    ['Mathematics', ['both']],
    ['Science', ['audio', 'video']],
  ]);
  expect((await getRecentlyPublishedCourses()).map((row) => row.id)).toEqual([
    'text',
    'video',
    'both',
    'audio',
  ]);
});
it('protected media filter and pagination preserve viewer scope, accurate totals and sort order', async () => {
  const all = await getCoursesWithPagination(
    { publishedOnly: true },
    false,
    1,
    2,
  );
  expect(all.total).toBe(4);
  expect(all.totalPages).toBe(2);
  expect(all.courses.map((row) => row.course.id)).toEqual(['text', 'both']);
  const second = await getCoursesWithPagination(
    { publishedOnly: true },
    false,
    2,
    2,
  );
  expect(second.courses.map((row) => row.course.id)).toEqual([
    'audio',
    'video',
  ]);
  const both = await getCoursesWithPagination({
    publishedOnly: true,
    media: 'both',
  });
  expect(both.total).toBe(1);
  expect(
    both.courses.map(({ course, hasAudio, hasVideo }) => [
      course.id,
      hasAudio,
      hasVideo,
    ]),
  ).toEqual([['both', true, true]]);
  expect(
    (
      await getCoursesWithPagination(
        { publishedOnly: true, media: 'both' },
        true,
      )
    ).courses.map((row) => row.course.id),
  ).toEqual(['draft', 'both']);
  expect(
    (
      await getCoursesWithPagination({
        createdBy: 'learner',
        publishedOnly: false,
      })
    ).courses.map((row) => row.course.id),
  ).toEqual(['mine']);
  const metadata = await getAllCourseMetadata({ publishedOnly: true });
  expect(metadata.categories).not.toContain('Hidden subject');
  expect(metadata.schools.map((row) => row.id)).toEqual(['visible']);
  expect(metadata.authors.map((row) => row.id)).toEqual(['author']);
  expect(
    (await getAllCourseMetadata({ createdBy: 'learner' })).categories,
  ).toEqual(['My subject']);
  expect((await getAllCourseMetadata({}, true)).categories).toContain(
    'Hidden subject',
  );
});
it('a newly started quiz has a distinct server id and cannot overwrite completed results', async () => {
  const old = await createQuizSession(
    'audio',
    'a',
    'learner',
    'learning',
    true,
    1,
  );
  expect(old?.id).toBeTruthy();
  expect(await updateQuizSession(old!.id, 1, 25, '["right"]', true)).toBe(true);
  const original = await getQuizSessionById(old!.id);
  expect(original?.completedAt).toBeTruthy();
  const fresh = await createQuizSession(
    'audio',
    'a',
    'learner',
    'learning',
    true,
    1,
  );
  expect(fresh?.id).not.toBe(old?.id);
  expect(
    await updateQuizSession(old!.id, 0, 9, '["late autosave"]', false),
  ).toBe(true);
  expect(await updateQuizSession(fresh!.id, 0, 8, '["new answer"]', true)).toBe(
    true,
  );
  expect(await getQuizSessionById(old!.id)).toEqual(original);
  expect(await getQuizSessionById(fresh!.id)).toMatchObject({
    mode: 'learning',
    timerEnabled: 1,
    correctAnswers: 0,
    answers: '["new answer"]',
  });
});
