import type { Route } from './+types/courses';
import { Form, Link, useNavigation } from 'react-router';
import { getUserFromRequest } from '~/utils/session.server';
import { getCoursesWithPagination, getAllCourseMetadata } from '~/db/courses';
import { getRecentlyPublishedCourses } from '~/db/public-courses.server';
import { RecentlyPublishedCourses } from '~/components/RecentlyPublishedCourses';
import { CourseContributorBadge } from '~/components/CourseContributorBadge';
import { CourseMediaBadges } from '~/components/CourseMediaBadges';
import {
  groupCoursesByCategory,
  mediaFilterOptions,
  parseMediaFilter,
} from '~/utils/course-browse';
import {
  BookOpen,
  PlusCircle,
  Search,
  School,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const loader = async ({ request }: Route.LoaderArgs) => {
  const user = await getUserFromRequest(request);
  const url = new URL(request.url);
  const field = (name: string) =>
    (url.searchParams.get(name) ?? '').trim().slice(0, 100);
  const search = field('q');
  const level = field('level');
  const category = field('category');
  const schoolId = field('schoolId');
  const authorId = field('authorId');
  const status = user?.isAdmin ? field('status') : '';
  const media = parseMediaFilter(url.searchParams.get('media'));
  const mine = url.searchParams.get('mine') === 'true';
  const requestedPage = Number(url.searchParams.get('page'));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, 10000)
      : 1;
  const filters = {
    search,
    level,
    category,
    schoolId,
    authorId,
    status,
    media,
    createdBy: mine && user ? user.id : undefined,
    publishedOnly: !mine || !user,
  };
  const pageSize = 24;
  const showRecent =
    page === 1 &&
    !search &&
    !level &&
    !category &&
    !schoolId &&
    !authorId &&
    !status &&
    !media &&
    !mine;
  const [result, metadata, recent] = await Promise.all([
    getCoursesWithPagination(filters, user?.isAdmin, page, pageSize),
    getAllCourseMetadata(filters, user?.isAdmin),
    showRecent ? getRecentlyPublishedCourses() : [],
  ]);
  return {
    courses: result.courses,
    recent: recent.map(({ id, code, title, schoolName }) => ({
      code,
      title,
      schoolName,
      href: `/courses/${id}`,
    })),
    isAdmin: user?.isAdmin === true,
    filters: {
      search,
      level,
      category,
      schoolId,
      authorId,
      status,
      media,
      mine,
    },
    metadata,
    pagination: {
      page,
      pageSize,
      total: result.total,
      totalPages: result.totalPages,
    },
  };
};

const fieldClass =
  'h-12 w-full min-w-0 rounded-xl border border-[#17322b]/20 bg-white px-3 text-sm text-[#17322b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3a7053]';
const focusClass =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3a7053]';
const labelClass = 'grid min-w-0 gap-1.5 text-sm font-semibold text-[#17322b]';
const statusClass = (status: string) =>
  status === 'pending'
    ? 'bg-amber-100 text-amber-900'
    : status === 'processing'
      ? 'bg-blue-100 text-blue-900'
      : status === 'failed'
        ? 'bg-red-100 text-red-900'
        : 'bg-[#e6efe2] text-[#305540]';

export default function CoursesPage({ loaderData }: Route.ComponentProps) {
  const { courses, filters, metadata, isAdmin, pagination, recent } =
    loaderData;
  const navigation = useNavigation();
  const busy = navigation.state !== 'idle';
  const filtered = Object.values(filters).some(Boolean);
  const groups = groupCoursesByCategory(
    courses,
    ({ course }) => course.category,
  );
  const url = (override: Partial<{ category: string; page: number }> = {}) => {
    const values = {
      q: filters.search,
      level: filters.level,
      category: filters.category,
      schoolId: filters.schoolId,
      authorId: filters.authorId,
      status: filters.status,
      media: filters.media,
      mine: filters.mine ? 'true' : '',
      ...override,
    };
    const params = new URLSearchParams();
    Object.entries(values).forEach(([key, value]) => {
      if (value) {
        params.set(key, String(value));
      }
    });
    return `/courses${params.size ? `?${params}` : ''}`;
  };
  return (
    <div className='mx-auto max-w-7xl px-4 pb-12 sm:px-6'>
      <header className='flex flex-wrap items-end justify-between gap-4 rounded-[1.5rem] bg-[#17322b] p-6 text-white sm:p-9'>
        <div>
          <p className='text-xs font-bold tracking-widest text-[#c3e3bc] uppercase'>
            Your course library
          </p>
          <h1 className='mt-2 font-serif text-4xl sm:text-5xl'>
            Explore courses
          </h1>
          <p className='mt-3 max-w-lg text-sm leading-6 text-[#dceee0]'>
            Find a subject to study, listen to narrated lessons, or watch
            videos. Browse by institution and format.
          </p>
        </div>
        <Link
          to='/create'
          className={`inline-flex items-center gap-2 rounded-xl bg-[#e6efe2] px-4 py-3 text-sm font-bold text-[#17322b] hover:bg-white ${focusClass}`}
        >
          <PlusCircle size={18} aria-hidden /> New course
        </Link>
      </header>
      <Form
        method='get'
        role='search'
        aria-label='Find courses'
        key={JSON.stringify(filters)}
        className='mt-6 grid items-end gap-3 rounded-[1.25rem] border border-[#17322b]/15 bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-5 lg:grid-cols-3'
      >
        <label className={`${labelClass} lg:col-span-2`}>
          Search courses{' '}
          <span className='relative'>
            <Search
              size={17}
              className='pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#486153]'
              aria-hidden
            />
            <input
              name='q'
              type='search'
              defaultValue={filters.search}
              maxLength={100}
              placeholder='Course title or code'
              className={`${fieldClass} pl-9 font-normal`}
            />
          </span>
        </label>
        <label className={labelClass}>
          Learning format
          <select
            name='media'
            defaultValue={filters.media}
            className={`${fieldClass} font-normal`}
          >
            {mediaFilterOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Subject
          <select
            name='category'
            defaultValue={filters.category}
            className={`${fieldClass} font-normal`}
          >
            <option value=''>All subjects</option>
            {metadata.categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Institution
          <select
            name='schoolId'
            defaultValue={filters.schoolId}
            className={`${fieldClass} font-normal`}
          >
            <option value=''>All institutions</option>
            {metadata.schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Level
          <select
            name='level'
            defaultValue={filters.level}
            className={`${fieldClass} font-normal`}
          >
            <option value=''>All levels</option>
            {['Beginner', 'Intermediate', 'Advanced'].map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Author
          <select
            name='authorId'
            defaultValue={filters.authorId}
            className={`${fieldClass} font-normal`}
          >
            <option value=''>All authors</option>
            {metadata.authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {isAdmin && (
          <label className={labelClass}>
            Status
            <select
              name='status'
              defaultValue={filters.status}
              className={`${fieldClass} font-normal`}
            >
              <option value=''>All statuses</option>
              {['published', 'pending', 'processing', 'failed'].map(
                (status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ),
              )}
            </select>
          </label>
        )}
        <label className='flex h-12 items-center gap-2 text-sm font-semibold text-[#17322b]'>
          <input
            type='checkbox'
            name='mine'
            value='true'
            defaultChecked={filters.mine}
            className='size-5 accent-[#305540]'
          />{' '}
          My contributions only
        </label>
        <p className='text-xs leading-relaxed text-[#486153] sm:col-span-2'>
          Audio and video filters show courses with at least one lesson in the
          selected format. Both formats may be in different lessons.
        </p>
        <button
          type='submit'
          disabled={busy}
          className={`h-12 rounded-xl bg-[#17322b] px-4 text-sm font-bold text-white hover:bg-[#305540] disabled:opacity-60 ${focusClass}`}
        >
          {busy ? 'Finding courses…' : 'Find courses'}
        </button>
      </Form>
      <RecentlyPublishedCourses courses={recent} />
      <section className='mt-8' aria-labelledby='course-list-heading'>
        <div className='mb-4 flex flex-wrap items-end justify-between gap-3'>
          <div>
            <h2
              id='course-list-heading'
              className='font-serif text-3xl text-[#17322b]'
            >
              {filtered ? 'Search results' : 'All courses'}
            </h2>
            <p className='mt-1 text-sm text-[#486153]'>
              {pagination.total} {pagination.total === 1 ? 'course' : 'courses'}{' '}
              · grouped by subject, A–Z within each
            </p>
          </div>
          {filtered && (
            <Link
              to='/courses'
              className={`text-sm font-bold text-[#305540] underline underline-offset-4 ${focusClass}`}
            >
              Clear all filters
            </Link>
          )}
        </div>
        {!filters.category && metadata.categories.length > 1 && (
          <nav
            aria-label='Browse subjects'
            className='mb-6 flex flex-wrap gap-2'
          >
            {metadata.categories.map((category) => (
              <Link
                key={category}
                to={url({ category })}
                className={`rounded-full border border-[#17322b]/15 bg-white px-3 py-2 text-sm font-semibold text-[#305540] hover:border-[#55876d] ${focusClass}`}
              >
                {category}
              </Link>
            ))}
          </nav>
        )}
        {courses.length === 0 ? (
          <div className='rounded-2xl border border-dashed border-[#17322b]/25 bg-white px-5 py-12 text-center'>
            <div className='mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#e6efe2] text-[#305540]'>
              <Search aria-hidden size={24} />
            </div>
            <h3 className='font-serif text-2xl text-[#17322b]'>
              No matching courses
            </h3>
            <p className='mt-2 text-sm text-[#486153]'>
              Try a different search, subject or learning format.
            </p>
            <Link
              to='/courses'
              className={`mt-4 inline-block text-sm font-bold text-[#305540] underline ${focusClass}`}
            >
              View all courses
            </Link>
          </div>
        ) : (
          <div className='space-y-8'>
            {groups.map(({ name, courses: subjectCourses }, index) => (
              <section key={name} aria-labelledby={`subject-${index}`}>
                <h3
                  id={`subject-${index}`}
                  className='mb-4 font-serif text-2xl font-semibold text-[#17322b]'
                >
                  {name}
                </h3>
                <ul className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
                  {subjectCourses.map(
                    ({
                      course,
                      school,
                      author,
                      authors,
                      contributor,
                      hasAudio,
                      hasVideo,
                    }) => (
                      <li
                        key={course.id}
                        className='group flex min-w-0 flex-col overflow-hidden rounded-[1.25rem] border border-[#17322b]/15 bg-white transition-colors hover:border-[#55876d]'
                      >
                        <Link
                          to={`/courses/${course.id}`}
                          aria-label={`Open ${course.title}`}
                          className={`relative aspect-[16/9] overflow-hidden bg-[#e6efe2] ${focusClass}`}
                        >
                          {course.thumbnailKey ? (
                            <img
                              src={`/api/course/serve/${course.thumbnailKey}`}
                              alt=''
                              loading='lazy'
                              className='h-full w-full object-cover'
                            />
                          ) : (
                            <div className='grid h-full place-items-center text-[#55876d]'>
                              <BookOpen
                                aria-hidden
                                size={40}
                                strokeWidth={1.4}
                              />
                            </div>
                          )}
                          {course.status !== 'published' && (
                            <span
                              className={`absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-bold capitalize ${statusClass(course.status)}`}
                            >
                              {course.status}
                            </span>
                          )}
                        </Link>
                        <div className='flex flex-1 flex-col gap-3 p-4'>
                          <div className='flex flex-wrap items-center gap-2 text-xs font-semibold text-[#486153]'>
                            <span className='rounded bg-[#e6efe2] px-2 py-1 font-mono text-[#17322b]'>
                              {course.code}
                            </span>
                            {course.schoolLevel && (
                              <span>{course.schoolLevel}</span>
                            )}
                            <span>{course.level}</span>
                          </div>
                          {school && (
                            <span className='flex items-center gap-1.5 text-xs font-medium text-[#486153]'>
                              <School size={14} aria-hidden />
                              {school.name}
                            </span>
                          )}
                          <Link
                            to={`/courses/${course.id}`}
                            className={`rounded-sm font-serif text-xl leading-tight font-semibold [overflow-wrap:anywhere] text-[#17322b] group-hover:underline ${focusClass}`}
                          >
                            {course.title}
                          </Link>
                          <CourseMediaBadges
                            hasAudio={hasAudio}
                            hasVideo={hasVideo}
                          />
                          <div className='mt-auto space-y-2 border-t border-[#17322b]/10 pt-3 text-xs text-[#486153]'>
                            {(authors.length > 0 || author) && (
                              <p className='line-clamp-2'>
                                {(authors.length > 0
                                  ? authors
                                  : author
                                    ? [author]
                                    : []
                                )
                                  .map((a) => a.name)
                                  .join(', ')}
                              </p>
                            )}
                            <CourseContributorBadge
                              contributor={contributor}
                              variant='card'
                            />
                          </div>
                        </div>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            ))}
          </div>
        )}
        {pagination.totalPages > 1 && (
          <nav
            aria-label='Course pages'
            className='mt-8 flex flex-wrap items-center justify-between gap-3 text-sm text-[#486153]'
          >
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className='flex gap-2'>
              {pagination.page > 1 && (
                <Link
                  to={url({ page: pagination.page - 1 })}
                  className={`inline-flex items-center gap-1 rounded-xl border border-[#17322b]/20 bg-white px-4 py-3 font-semibold ${focusClass}`}
                >
                  <ChevronLeft size={17} aria-hidden /> Previous
                </Link>
              )}
              {pagination.page < pagination.totalPages && (
                <Link
                  to={url({ page: pagination.page + 1 })}
                  className={`inline-flex items-center gap-1 rounded-xl bg-[#17322b] px-4 py-3 font-semibold text-white ${focusClass}`}
                >
                  Next <ChevronRight size={17} aria-hidden />
                </Link>
              )}
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
