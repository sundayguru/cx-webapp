import { eq, sql } from 'drizzle-orm';
import { getDb } from './connection';
import { modules, units } from './schemas';
import type { MediaFilter } from '~/utils/course-browse';

// Aggregate once by course, not a query per card. A recorded URL must be
// nonblank; external video links and uploaded media both count as available.
export const courseMedia = (db = getDb()) =>
  db
    .select({
      courseId: modules.courseId,
      hasAudio:
        sql<number>`max(case when trim(coalesce(${units.audioUrl}, '')) <> '' then 1 else 0 end)`.as(
          'has_audio',
        ),
      hasVideo:
        sql<number>`max(case when trim(coalesce(${units.videoUrl}, '')) <> '' then 1 else 0 end)`.as(
          'has_video',
        ),
    })
    .from(modules)
    .innerJoin(units, eq(units.moduleId, modules.id))
    .groupBy(modules.courseId)
    .as('course_media');

export const mediaColumns = (media: ReturnType<typeof courseMedia>) => ({
  hasAudio: sql<boolean>`coalesce(${media.hasAudio}, 0) = 1`.mapWith(Boolean),
  hasVideo: sql<boolean>`coalesce(${media.hasVideo}, 0) = 1`.mapWith(Boolean),
});

export const mediaCondition = (
  media: ReturnType<typeof mediaColumns>,
  filter: MediaFilter,
) =>
  filter === 'audio'
    ? media.hasAudio
    : filter === 'video'
      ? media.hasVideo
      : filter === 'both'
        ? sql`${media.hasAudio} and ${media.hasVideo}`
        : undefined;
