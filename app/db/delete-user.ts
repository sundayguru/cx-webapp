import { and, eq, inArray, ne, or, sql } from 'drizzle-orm';
import type { getDb } from './connection';
import {
  chatMessages,
  communityPosts,
  courses,
  modules,
  profile,
  units,
  users,
  verificationTokens,
} from './schemas';
import { getR2KeyFromServeUrl } from '~/utils/r2-key';

export type DeleteUserResult =
  | { status: 'deleted'; filesPending: boolean }
  | { status: 'notFound' | 'self' | 'confirmationMismatch' | 'scopeChanged' };

// Collect current object keys before the atomic database deletion. Past avatar
// uploads are also under a user-specific prefix; never delete external URLs.
const listAvatarKeys = async (
  bucket: R2Bucket,
  userId: string,
): Promise<string[]> => {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({
      prefix: `avatars/${userId}/`,
      cursor,
    });
    keys.push(...page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return keys;
};

export const deleteUserAndRecords = async (
  db: ReturnType<typeof getDb>,
  bucket: R2Bucket,
  actorId: string,
  targetId: string,
  confirmation: string,
  expectedCourses: number,
): Promise<DeleteUserResult> => {
  if (actorId === targetId) {
    return { status: 'self' };
  }
  const [target] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, targetId))
    .limit(1);
  if (!target) {
    return { status: 'notFound' };
  }
  if (confirmation !== target.email) {
    return { status: 'confirmationMismatch' };
  }

  const ownedCourses = await db
    .select({
      id: courses.id,
      contentKey: courses.contentKey,
      thumbnailKey: courses.thumbnailKey,
    })
    .from(courses)
    .where(eq(courses.createdBy, targetId));
  if (ownedCourses.length !== expectedCourses) {
    return { status: 'scopeChanged' };
  }

  const ownedUnits = await db
    .select({ audioUrl: units.audioUrl, videoUrl: units.videoUrl })
    .from(units)
    .innerJoin(modules, eq(units.moduleId, modules.id))
    .innerJoin(courses, eq(modules.courseId, courses.id))
    .where(eq(courses.createdBy, targetId));
  const mediaKeys = new Set(
    [
      ...(await listAvatarKeys(bucket, targetId)),
      ...ownedCourses.flatMap((course) => [
        course.contentKey,
        course.thumbnailKey,
      ]),
      ...ownedUnits.flatMap((unit) => [
        getR2KeyFromServeUrl(unit.audioUrl),
        getR2KeyFromServeUrl(unit.videoUrl),
      ]),
    ].filter((key): key is string => Boolean(key)),
  );

  // D1 batch is atomic. The guard prevents a concurrent email or course count
  // change from deleting more than the administrator was shown in the modal.
  const targetGuard = sql`EXISTS (SELECT 1 FROM users WHERE id = ${targetId} AND email = ${confirmation}) AND (SELECT COUNT(*) FROM courses WHERE created_by = ${targetId}) = ${expectedCourses}`;
  const targetPosts = db
    .select({ id: communityPosts.id })
    .from(communityPosts)
    .where(eq(communityPosts.userId, targetId));
  const result = await db.batch([
    db
      .update(communityPosts)
      .set({ parentId: null })
      .where(
        and(
          ne(communityPosts.userId, targetId),
          inArray(communityPosts.parentId, targetPosts),
          targetGuard,
        ),
      ),
    db
      .delete(chatMessages)
      .where(and(eq(chatMessages.userId, targetId), targetGuard)),
    db
      .delete(verificationTokens)
      .where(
        and(
          or(
            eq(verificationTokens.identifier, target.email),
            eq(verificationTokens.identifier, targetId),
          ),
          targetGuard,
        ),
      ),
    db.delete(profile).where(and(eq(profile.userId, targetId), targetGuard)),
    // Foreign keys cascade accounts, sessions, resets, enrollments, quizzes,
    // bookmarks, notifications, community posts/reactions and owned courses.
    // Shared schools and authors keep their records with created_by set null.
    db
      .delete(users)
      .where(and(eq(users.id, targetId), targetGuard))
      .returning({ id: users.id }),
  ]);
  if (result[4].length !== 1) {
    return { status: 'scopeChanged' };
  }

  // R2 is separate from D1: clean up only after the account deletion commits.
  // Don't falsely report complete file cleanup if the storage API fails.
  let filesPending = false;
  const keys = [...mediaKeys];
  for (let offset = 0; offset < keys.length; offset += 1000) {
    const batch = keys.slice(offset, offset + 1000);
    try {
      await bucket.delete(batch);
    } catch (error) {
      filesPending = true;
      console.error('User deletion storage cleanup failed', {
        targetId,
        keys: batch,
        error,
      });
    }
  }
  return { status: 'deleted', filesPending };
};
