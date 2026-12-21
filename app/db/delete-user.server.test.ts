// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { drizzle } from 'drizzle-orm/d1';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as schema from './schemas';
import { deleteUserAndRecords } from './delete-user';

const runtime = {
  DB: undefined as unknown as D1Database,
  COURSE_CONTENT: undefined as unknown as R2Bucket,
};
const remove = (
  actorId: string,
  targetId: string,
  confirmation: string,
  expectedCourses: number,
) =>
  deleteUserAndRecords(
    drizzle(runtime.DB, { schema }),
    runtime.COURSE_CONTENT,
    actorId,
    targetId,
    confirmation,
    expectedCourses,
  );
let mf: Miniflare;
const sql = (statement: string) => runtime.DB.prepare(statement).run();
const count = async (table: string, condition: string) =>
  (
    await runtime.DB.prepare(
      `SELECT COUNT(*) AS n FROM ${table} WHERE ${condition}`,
    ).first<{ n: number }>()
  )?.n;

beforeEach(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2025-04-04',
    d1Databases: { DB: 'account-deletion-tests' },
    r2Buckets: { COURSE_CONTENT: 'account-deletion-tests' },
  });
  runtime.DB = (await mf.getD1Database('DB')) as unknown as D1Database;
  runtime.COURSE_CONTENT = (await mf.getR2Bucket(
    'COURSE_CONTENT',
  )) as unknown as R2Bucket;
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
    `INSERT INTO users (id,firstName,lastName,email,is_admin) VALUES ('admin','Admin','One','admin@example.test',1),('target','Target','User','target@example.test',0),('other','Other','User','other@example.test',0)`,
  );
  await sql(
    `INSERT INTO profile (id,user_id,bio,avatar_url) VALUES ('p-target','target','bio','/api/course/serve/avatars/target/a.png'),('p-other','other','other',NULL)`,
  );
  await sql(
    `INSERT INTO schools (id,name,slug,created_by) VALUES ('school','School','school','target')`,
  );
  await sql(
    `INSERT INTO authors (id,name,slug,created_by) VALUES ('author','Author','author','target')`,
  );
  await sql(
    `INSERT INTO courses(id,title,code,description,created_by,school_id,author_id,content_key,thumbnail_key) VALUES ('owned','Owned','OWN','desc','target','school','author','courses/owned/source.pdf','thumbnails/owned.png'),('shared','Shared','SHR','desc','other','school','author',NULL,NULL)`,
  );
  await sql(
    `INSERT INTO modules(id,course_id,title) VALUES ('m-own','owned','Own'),('m-shared','shared','Shared')`,
  );
  await sql(
    `INSERT INTO units(id,module_id,title,audio_url) VALUES ('u-own','m-own','Own','/api/course/serve/units/u-own/audio/a.mp3'),('u-shared','m-shared','Shared',NULL)`,
  );
  await sql(
    `INSERT INTO quizzes(id,unit_id,question,question_type,answer) VALUES ('q-own','u-own','q','open','a'),('q-shared','u-shared','q','open','a')`,
  );
  await sql(
    `INSERT INTO accounts(user_id,type,provider,provider_account_id) VALUES ('target','oauth','google','target-google')`,
  );
  await sql(
    `INSERT INTO sessions(session_token,user_id,expires) VALUES ('target-session','target','2099'),('other-session','other','2099')`,
  );
  await sql(
    `INSERT INTO password_reset_tokens(user_id,token,expires) VALUES ('target','reset','2099')`,
  );
  await sql(
    `INSERT INTO verification_tokens(identifier,token,expires) VALUES ('target@example.test','verify','2099'),('other@example.test','keep','2099')`,
  );
  await sql(
    `INSERT INTO enrollments(id,course_id,user_id) VALUES ('e-target','shared','target'),('e-other','owned','other'),('e-keep','shared','other')`,
  );
  await sql(
    `INSERT INTO quiz_sessions(id,unit_id,user_id,mode,total_questions) VALUES ('qs-target','u-shared','target','practice',1),('qs-other','u-shared','other','practice',1)`,
  );
  await sql(
    `INSERT INTO bookmarks(id,user_id,unit_id) VALUES ('b-target','target','u-shared'),('b-other','other','u-shared')`,
  );
  await sql(
    `INSERT INTO notifications(id,user_id,title,message) VALUES ('n-target','target','Notice','message'),('n-other','other','Notice','message')`,
  );
  await sql(
    `INSERT INTO chat_messages(id,unit_id,user_id,role,content) VALUES ('chat-target','u-shared','target','user','question'),('chat-other','u-shared','other','user','question')`,
  );
  await sql(
    `INSERT INTO community_posts(id,course_id,user_id,parent_id,content) VALUES ('post-target','shared','target',NULL,'question'),('post-other','shared','other','post-target','reply')`,
  );
  await sql(
    `INSERT INTO community_reactions(id,post_id,user_id,emoji) VALUES ('react-target','post-other','target','x'),('react-other','post-target','other','x')`,
  );
  for (const key of [
    'avatars/target/a.png',
    'avatars/target/old.png',
    'avatars/other/a.png',
    'courses/owned/source.pdf',
    'thumbnails/owned.png',
    'units/u-own/audio/a.mp3',
  ]) {
    await runtime.COURSE_CONTENT.put(key, 'test');
  }
});
afterEach(async () => {
  await mf.dispose();
});

describe('permanent account removal with real D1 and R2', () => {
  it('removes user and owned records atomically while preserving unrelated users and shared definitions', async () => {
    expect(await remove('admin', 'target', 'target@example.test', 1)).toEqual({
      status: 'deleted',
      filesPending: false,
    });
    expect(await count('users', "id='target'")).toBe(0);
    for (const table of [
      'profile',
      'accounts',
      'sessions',
      'password_reset_tokens',
      'enrollments',
      'quiz_sessions',
      'bookmarks',
      'notifications',
      'chat_messages',
      'community_posts',
      'community_reactions',
    ]) {
      expect(await count(table, "user_id='target'")).toBe(0);
    }
    expect(
      await count('verification_tokens', "identifier='target@example.test'"),
    ).toBe(0);
    expect(await count('schools', "id='school' AND created_by IS NULL")).toBe(
      1,
    );
    expect(await count('authors', "id='author' AND created_by IS NULL")).toBe(
      1,
    );
    expect(await count('courses', "id='owned'")).toBe(0);
    expect(await count('units', "id='u-own'")).toBe(0);
    expect(await count('quizzes', "id='q-own'")).toBe(0);
    expect(await count('enrollments', "id='e-other'")).toBe(0);
    expect(await count('enrollments', "id='e-keep'")).toBe(1);
    expect(
      await count('community_posts', "id='post-other' AND parent_id IS NULL"),
    ).toBe(1);
    expect(await count('users', "id IN ('admin','other')")).toBe(2);
    expect(await count('chat_messages', "id='chat-other'")).toBe(1);
    expect(
      await count('verification_tokens', "identifier='other@example.test'"),
    ).toBe(1);
    expect(
      (await runtime.COURSE_CONTENT.list()).objects.map((object) => object.key),
    ).toEqual(['avatars/other/a.png']);
  });
  it('blocks self-delete, missing user, incorrect confirmation, and stale course count without changing data', async () => {
    expect(await remove('target', 'target', 'target@example.test', 1)).toEqual({
      status: 'self',
    });
    expect(await remove('admin', 'missing', 'missing@example.test', 0)).toEqual(
      { status: 'notFound' },
    );
    expect(await remove('admin', 'target', 'wrong@example.test', 1)).toEqual({
      status: 'confirmationMismatch',
    });
    expect(await remove('admin', 'target', 'target@example.test', 0)).toEqual({
      status: 'scopeChanged',
    });
    expect(await count('users', "id='target'")).toBe(1);
    expect(await count('profile', "user_id='target'")).toBe(1);
    expect((await runtime.COURSE_CONTENT.list()).objects).toHaveLength(6);
  });
});
