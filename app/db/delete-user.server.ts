import { env } from 'cloudflare:workers';
import { getDb } from './connection';
import { deleteUserAndRecords as removeRecords } from './delete-user';

export const deleteUserAndRecords = (
  actorId: string,
  targetId: string,
  confirmation: string,
  expectedCourses: number,
) =>
  removeRecords(
    getDb(),
    env.COURSE_CONTENT,
    actorId,
    targetId,
    confirmation,
    expectedCourses,
  );
