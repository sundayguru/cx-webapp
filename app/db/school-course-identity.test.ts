// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { getCourseByCode, createCourse, updateCourse } from './courses';
import {
  getPublicCourseSummaries,
  getRecentlyPublishedCourses,
  getPublicCourseSummary,
} from './public-courses.server';
import { NO_SCHOOL_SLUG, publicCoursePath } from '~/utils/discovery';
import { matchRoutes } from 'react-router';
import {
  COURSE_CODE_CONFLICT,
  isCourseCodeConflict,
} from '~/utils/course-code';
import { createSchool } from './schools';

const runtime = vi.hoisted(() => ({ DB: undefined as unknown as D1Database }));
vi.mock('cloudflare:workers', () => ({ env: runtime }));
let mf: Miniflare;
const sql = (statement: string) => runtime.DB.prepare(statement).run();
const migrate = async (filename: string) => {
  for (const s of readFileSync(`drizzle/${filename}`, 'utf8')
    .split('--> statement-breakpoint')
    .map((x) => x.trim())
    .filter(Boolean)) {
    await sql(s);
  }
};
const insert = (
  id: string,
  code: string,
  school: string | null,
  status = 'published',
) =>
  runtime.DB.prepare(
    "INSERT INTO courses (id,title,code,description,created_by,school_id,status) VALUES (?,?,?,'Fixture','owner',?,?)",
  )
    .bind(id, id, code, school, status)
    .run();

beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2025-04-04',
    d1Databases: { DB: 'school-course-identity' },
  });
  runtime.DB = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const f of readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql') && !name.startsWith('0006'))
    .sort()) {
    await migrate(f);
  }
  await sql(
    "INSERT INTO users (id,firstName,lastName,email,is_admin) VALUES ('owner','Owner','Test','owner@example.test',1)",
  );
  await sql(
    "INSERT INTO schools (id,name,slug) VALUES ('noun','NOUN','noun'),('ebsu','Ebonyi State University','ebonyi-state-university'),('third','Third school','third')",
  );
  await insert('legacy', 'GST103', 'noun');
  await insert('draft', 'HIDDEN101', 'noun', 'pending');
  await insert('orphan', 'ORPHAN', null);
  await sql(
    "INSERT INTO modules (id,course_id,title) VALUES ('mod','legacy','Module')",
  );
  await sql(
    "INSERT INTO units (id,module_id,title,audio_script) VALUES ('unit','mod','Unit','Script')",
  );
  await sql(
    "INSERT INTO quizzes (id,unit_id,question,question_type,answer) VALUES ('quiz','unit','Q','openText','A')",
  );
  await migrate('0006_school_scoped_course_code.sql');
});
afterAll(async () => {
  await mf?.dispose();
});

describe('school-specific course identity on real D1-compatible SQLite', () => {
  it('migrates existing aliases and keeps original hierarchy and contents', async () => {
    const row = await runtime.DB.prepare(
      "SELECT c.id,u.audio_script,q.answer FROM courses c JOIN modules m ON m.course_id=c.id JOIN units u ON u.module_id=m.id JOIN quizzes q ON q.unit_id=u.id WHERE c.id='legacy'",
    ).first();
    expect(row).toEqual({ id: 'legacy', audio_script: 'Script', answer: 'A' });
    expect(
      await runtime.DB.prepare(
        'SELECT COUNT(*) AS n FROM course_legacy_codes',
      ).first(),
    ).toEqual({ n: 3 });
    expect(
      await runtime.DB.prepare('PRAGMA foreign_key_check').all(),
    ).toMatchObject({ results: [] });
  });
  it('allows the same canonical code at another school, rejects same-school formatted duplicates', async () => {
    await insert('new-ebsu', 'GST103', 'ebsu');
    await expect(insert('bad', ' gst 103 ', 'ebsu')).rejects.toThrow(
      'courses_school_code_unique',
    );
    await expect(insert('bad-null', 'orphan', null)).rejects.toThrow(
      'courses_school_code_unique',
    );
    expect((await getCourseByCode(' gst 103 ', 'noun'))?.id).toBe('legacy');
    expect((await getCourseByCode('GST103', 'ebsu'))?.id).toBe('new-ebsu');
    expect(await getCourseByCode('GST103', 'third')).toBeNull();
  });
  it('does not retarget the original public link, gives each school a distinct canonical URL and excludes pending courses', async () => {
    expect((await getPublicCourseSummary('GST103'))?.id).toBe('legacy');
    expect((await getPublicCourseSummary('gst 103'))?.id).toBe('legacy');
    expect((await getPublicCourseSummary('GST103', 'noun'))?.id).toBe('legacy');
    expect(
      (await getPublicCourseSummary('GST103', 'ebonyi-state-university'))?.id,
    ).toBe('new-ebsu');
    expect(await getPublicCourseSummary('HIDDEN101', 'noun')).toBeNull();
    await insert('public-hidden-same-code', 'HIDDEN101', 'ebsu');
    expect(await getPublicCourseSummary('HIDDEN101')).toBeNull();
    expect(
      await getPublicCourseSummary('HIDDEN101', 'ebonyi-state-university'),
    ).toMatchObject({ id: 'public-hidden-same-code' });
    expect((await getPublicCourseSummary('ORPHAN', NO_SCHOOL_SLUG))?.id).toBe(
      'orphan',
    );
    expect(publicCoursePath('gst 103', 'ebonyi-state-university')).toBe(
      '/catalog/ebonyi-state-university/GST103',
    );
    expect(publicCoursePath('ORPHAN', null)).toBe(
      '/catalog/~unassigned/ORPHAN',
    );
    expect(
      (await getPublicCourseSummaries())
        .filter((c) => c.code === 'GST103')
        .map((c) => c.schoolSlug),
    ).toEqual(expect.arrayContaining(['noun', 'ebonyi-state-university']));
    expect(
      (await getRecentlyPublishedCourses()).some(
        (c) => c.code === 'GST103' && c.schoolName,
      ),
    ).toBe(true);
    const routes = [{ path: 'catalog/:schoolSlug?/:code' }];
    expect(matchRoutes(routes, '/catalog/GST103')?.[0].params).toEqual({
      code: 'GST103',
    });
    expect(
      matchRoutes(routes, '/catalog/ebonyi-state-university/GST103')?.[0]
        .params,
    ).toEqual({ schoolSlug: 'ebonyi-state-university', code: 'GST103' });
  });
  it('rejects ambiguous new legacy-style paths and reserves deleted historical codes', async () => {
    await insert('unique-code', 'NEW101', 'noun');
    expect((await getPublicCourseSummary('NEW101'))?.id).toBe('unique-code');
    await insert('ambig', 'NEW101', 'ebsu');
    expect(await getPublicCourseSummary('NEW101')).toBeNull();
    await sql("DELETE FROM courses WHERE id='draft'");
    expect(
      await runtime.DB.prepare(
        "SELECT course_id FROM course_legacy_codes WHERE code='HIDDEN101'",
      ).first(),
    ).toEqual({ course_id: null });
    expect(await getPublicCourseSummary('HIDDEN101')).toBeNull();
  });
  it('normalizes manual creation, prevents edit collisions and preserves source rows', async () => {
    const c = await createCourse({
      title: 'School test',
      code: ' csc 101 ',
      description: 'Fixture',
      createdBy: 'owner',
      schoolId: 'noun',
    });
    expect(c?.code).toBe('CSC101');
    await expect(
      createCourse({
        title: 'Duplicate',
        code: 'CSC101',
        description: 'Fixture',
        createdBy: 'owner',
        schoolId: 'noun',
      }),
    ).rejects.toThrow(COURSE_CODE_CONFLICT);
    const cross = await createCourse({
      title: 'School test',
      code: 'csc101',
      description: 'Fixture',
      createdBy: 'owner',
      schoolId: 'ebsu',
    });
    expect(cross?.id).not.toBe(c?.id);
    await expect(updateCourse(cross!.id, { schoolId: 'noun' })).rejects.toThrow(
      COURSE_CODE_CONFLICT,
    );
    expect((await getCourseByCode('CSC101', 'ebsu'))?.id).toBe(cross!.id);
    expect(
      await createSchool(' ebonyi STATE university ', 'owner'),
    ).toMatchObject({ id: 'ebsu' });
    expect(
      isCourseCodeConflict(new Error('FOREIGN KEY constraint failed')),
    ).toBe(false);
  });
  it('keeps school deletion atomic when null-scope course codes would conflict', async () => {
    await insert('school-duplicate', 'ORPHAN', 'third');
    await expect(sql("DELETE FROM schools WHERE id='third'")).rejects.toThrow(
      'courses_school_code_unique',
    );
    expect((await getCourseByCode('ORPHAN', 'third'))?.id).toBe(
      'school-duplicate',
    );
    expect((await getCourseByCode('ORPHAN', null))?.id).toBe('orphan');
    expect(
      await runtime.DB.prepare('PRAGMA foreign_key_check').all(),
    ).toMatchObject({ results: [] });
  });
});
