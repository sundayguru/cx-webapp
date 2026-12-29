export const mediaFilterOptions = [
  { value: '', label: 'All formats' },
  { value: 'audio', label: 'Has audio' },
  { value: 'video', label: 'Has video' },
  { value: 'both', label: 'Has audio and video' },
] as const;

export type MediaFilter = (typeof mediaFilterOptions)[number]['value'];
export type MediaAvailability = { hasAudio: boolean; hasVideo: boolean };

export const parseMediaFilter = (value: string | null): MediaFilter =>
  value === 'audio' || value === 'video' || value === 'both' ? value : '';

export const matchesMedia = (media: MediaAvailability, filter: MediaFilter) =>
  filter === 'audio'
    ? media.hasAudio
    : filter === 'video'
      ? media.hasVideo
      : filter === 'both'
        ? media.hasAudio && media.hasVideo
        : true;

export const categoryName = (value: string | null | undefined) =>
  value?.trim() || 'General';

// The caller orders courses A–Z. Grouping preserves that order within each
// subject while allowing fast navigation between consistently named subjects.
export const groupCoursesByCategory = <T>(
  courses: readonly T[],
  getCategory: (course: T) => string | null | undefined,
) => {
  const groups = new Map<string, T[]>();
  courses.forEach((course) => {
    const name = categoryName(getCategory(course));
    const list = groups.get(name) ?? [];
    list.push(course);
    groups.set(name, list);
  });
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .map(([name, items]) => ({ name, courses: items }));
};
