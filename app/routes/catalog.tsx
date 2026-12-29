import type { Route } from './+types/catalog';
import { ArrowDownRight, ArrowRight, BookOpen, Search } from 'lucide-react';
import { Link } from 'react-router';
import {
  getPublicCourseSummaries,
  getRecentlyPublishedCourses,
} from '~/db/public-courses.server';
import {
  discoveryMeta,
  isDiscoveryHost,
  plainCourseDescription,
  publicCoursePath,
} from '~/utils/discovery';
import { PublicStudyHeader } from '~/components/PublicStudyHeader';
import { RecentlyPublishedCourses } from '~/components/RecentlyPublishedCourses';
import { CourseMediaBadges } from '~/components/CourseMediaBadges';
import {
  categoryName,
  groupCoursesByCategory,
  matchesMedia,
  mediaFilterOptions,
  parseMediaFilter,
} from '~/utils/course-browse';

const title = 'Course Catalogue: Study Guides & Practice Quizzes | CourseXQuiz';
const description =
  'Browse available university study guides and practice quizzes. Find courses by title or code, filter by school, subject and level, and preview before signing up.';

const normalise = (value: string) =>
  value.trim().replace(/\s+/g, ' ').toLowerCase();
const compactCode = (value: string) => value.replace(/[\s-]/g, '');

const optionsFor = (values: (string | null)[]) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))].sort(
    (left, right) => left.localeCompare(right, 'en', { numeric: true }),
  );

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { searchParams } = new URL(request.url);
  const publishedCourses = (await getPublicCourseSummaries()).map((course) => ({
    ...course,
    category: categoryName(course.category),
    schoolLevel: course.schoolLevel?.trim() || null,
    description: plainCourseDescription(course.description, 195),
  }));
  const categories = optionsFor(
    publishedCourses.map(({ category }) => category),
  );
  const schoolOptions = new Map<string, string>();
  for (const { schoolSlug, schoolName } of publishedCourses) {
    if (schoolSlug && schoolName) {
      schoolOptions.set(schoolSlug, schoolName);
    }
  }
  const schools = Array.from(schoolOptions, ([slug, name]) => ({
    slug,
    name,
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const schoolParam = searchParams.get('school') ?? '';
  const school = schools.some(({ slug }) => slug === schoolParam)
    ? schoolParam
    : '';
  const levels = optionsFor(
    publishedCourses.map(({ schoolLevel }) => schoolLevel),
  );
  const query = (searchParams.get('q') ?? '').trim().slice(0, 100);
  const categoryParam = searchParams.get('category') ?? '';
  const levelParam = searchParams.get('level') ?? '';
  const category = categories.includes(categoryParam) ? categoryParam : '';
  const level = levels.includes(levelParam) ? levelParam : '';
  const search = normalise(query);
  const media = parseMediaFilter(searchParams.get('media'));

  const courses = publishedCourses.filter((course) => {
    if (!matchesMedia(course, media)) {
      return false;
    }
    if (school && course.schoolSlug !== school) {
      return false;
    }
    if (category && course.category !== category) {
      return false;
    }
    if (level && course.schoolLevel !== level) {
      return false;
    }
    if (!search) {
      return true;
    }
    const searchable = normalise(
      [
        course.code,
        course.title,
        course.schoolName,
        course.category,
        course.description,
      ]
        .filter(Boolean)
        .join(' '),
    );
    return (
      search.split(' ').every((word) => searchable.includes(word)) ||
      (compactCode(search).length > 0 &&
        compactCode(normalise(course.code)).includes(compactCode(search)))
    );
  });

  const recent =
    query || category || level || school || media
      ? []
      : await getRecentlyPublishedCourses();

  return {
    recent: recent.map((course) => ({
      code: course.code,
      title: course.title,
      schoolName: course.schoolName,
      href: publicCoursePath(course.code, course.schoolSlug),
    })),
    indexable: isDiscoveryHost(request.url),
    hasFilterParams: ['q', 'category', 'level', 'school', 'media'].some((key) =>
      searchParams.has(key),
    ),
    total: publishedCourses.length,
    courses,
    categories,
    levels,
    schools,
    filters: { query, category, level, school, media },
  };
};

export const meta: Route.MetaFunction = ({ loaderData }) => {
  if (!loaderData) {
    return [
      { title: 'Course catalogue | CourseXQuiz' },
      { name: 'robots', content: 'noindex' },
    ];
  }
  const descriptors = discoveryMeta({
    title,
    description,
    indexable: loaderData.indexable,
    path: '/catalog',
  });
  return loaderData.indexable && loaderData.hasFilterParams
    ? descriptors.map((tag) =>
        'name' in tag && tag.name === 'robots'
          ? { name: 'robots', content: 'noindex, follow' }
          : tag,
      )
    : descriptors;
};

const focusStyle =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3a7053]';
const fieldStyle =
  'h-12 w-full min-w-0 rounded-xl border border-[#17322b]/20 bg-white px-3 text-sm text-[#17322b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3a7053]';

export default function Catalog({ loaderData }: Route.ComponentProps) {
  const { total, courses, categories, levels, schools, filters, recent } =
    loaderData;
  const isFiltered = Boolean(
    filters.query ||
    filters.category ||
    filters.level ||
    filters.school ||
    filters.media,
  );

  const groups = groupCoursesByCategory(courses, (course) => course.category);
  return (
    <main className='min-h-screen bg-[#f7f4e9] text-[#17322b]'>
      <PublicStudyHeader activePage='catalog' />

      <section
        className='mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-10 lg:px-12'
        aria-labelledby='catalog-heading'
      >
        <div className='relative isolate overflow-hidden rounded-[1.75rem] bg-[#17322b] px-6 py-10 text-[#f7f4e9] sm:px-10 sm:py-14 lg:px-14'>
          <div className='relative z-10 max-w-2xl'>
            <p className='mb-3 text-xs font-bold tracking-[0.2em] text-[#c3e3bc] uppercase'>
              Course library
            </p>
            <h1
              id='catalog-heading'
              className='font-serif text-4xl leading-none tracking-tight text-balance sm:text-6xl'
            >
              Course catalogue
            </h1>
            <p className='mt-5 max-w-lg text-base leading-relaxed text-[#dceee0] sm:text-lg'>
              Explore the university courses available now. Search by title or
              course code, then read the course overview before signing up.
            </p>
          </div>
          <div
            aria-hidden='true'
            className='pointer-events-none absolute inset-y-0 right-0 hidden w-[34%] bg-[repeating-linear-gradient(90deg,transparent,transparent_39px,#dceee01a_40px),repeating-linear-gradient(0deg,transparent,transparent_39px,#dceee01a_40px)] md:block'
          >
            <div className='absolute top-1/2 right-[18%] grid size-32 -translate-y-1/2 rotate-12 place-items-center rounded-[28px] border border-[#b8daba]/40 bg-[#2b5141] text-[#c3e3bc] shadow-[10px_12px_0_#17322b,10px_12px_0_1px_#88a590] lg:size-44'>
              <BookOpen size={55} strokeWidth={1.3} />
              <ArrowDownRight
                className='absolute right-4 bottom-4 size-5'
                strokeWidth={1.5}
              />
            </div>
          </div>
        </div>

        <div className='mt-7'>
          {total > 0 && (
            <form
              action='/catalog'
              method='get'
              role='search'
              aria-label='Find published courses'
              className='grid items-end gap-3 rounded-[1.25rem] border border-[#17322b]/15 bg-[#fffdf7] p-4 shadow-sm sm:grid-cols-2 sm:p-5 xl:grid-cols-3'
            >
              <label className='grid min-w-0 gap-1.5 text-sm font-semibold sm:col-span-2 xl:col-span-1'>
                Search courses
                <span className='relative'>
                  <Search
                    aria-hidden='true'
                    size={17}
                    className='pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#416551]'
                  />
                  <input
                    name='q'
                    type='search'
                    defaultValue={filters.query}
                    maxLength={100}
                    placeholder='Course title or code, e.g. GST103'
                    className={`${fieldStyle} pl-9 font-normal`}
                  />
                </span>
              </label>
              <label className='grid min-w-0 gap-1.5 text-sm font-semibold'>
                Subject
                <select
                  name='category'
                  defaultValue={filters.category}
                  className={`${fieldStyle} font-normal`}
                >
                  <option value=''>All subjects</option>
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className='grid min-w-0 gap-1.5 text-sm font-semibold'>
                School level
                <select
                  name='level'
                  defaultValue={filters.level}
                  className={`${fieldStyle} font-normal`}
                >
                  <option value=''>All levels</option>
                  {levels.map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </label>
              <label className='grid min-w-0 gap-1.5 text-sm font-semibold'>
                School
                <select
                  name='school'
                  defaultValue={filters.school}
                  className={`${fieldStyle} font-normal`}
                >
                  <option value=''>All schools</option>
                  {schools.map(({ slug, name }) => (
                    <option key={slug} value={slug}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className='grid min-w-0 gap-1.5 text-sm font-semibold'>
                Learning format
                <select
                  name='media'
                  defaultValue={filters.media}
                  className={`${fieldStyle} font-normal`}
                >
                  {mediaFilterOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type='submit'
                className={`h-12 rounded-xl bg-[#17322b] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#315847] sm:col-span-2 xl:col-span-1 ${focusStyle}`}
              >
                Find courses
              </button>
            </form>
          )}
        </div>

        <p className='mt-3 text-xs leading-relaxed text-[#486153]'>
          Audio and video filters show courses with at least one lesson in the
          selected format. “Has audio and video” means each format is available
          somewhere in the course.
        </p>
        <RecentlyPublishedCourses courses={recent} />

        <section
          id='course-results'
          aria-labelledby='results-heading'
          className='mt-9'
        >
          <div className='mb-5 flex flex-wrap items-end justify-between gap-3'>
            <div>
              <h2
                id='results-heading'
                className='font-serif text-2xl tracking-tight sm:text-3xl'
              >
                {isFiltered ? 'Search results' : 'Published courses'}
              </h2>
              {total > 0 && (
                <p className='mt-1 text-sm text-[#486153]'>
                  {isFiltered
                    ? `${courses.length} of ${total} courses`
                    : `${total} ${total === 1 ? 'course' : 'courses'} available · grouped by subject, A–Z within each`}
                </p>
              )}
            </div>
            {isFiltered && (
              <Link
                to='/catalog'
                reloadDocument
                className={`rounded-sm text-sm font-semibold underline underline-offset-4 hover:text-[#3a7053] ${focusStyle}`}
              >
                Clear filters
              </Link>
            )}
          </div>

          {courses.length ? (
            <div className='space-y-8'>
              {groups.length > 1 && (
                <nav
                  aria-label='Browse subjects'
                  className='flex flex-wrap gap-2'
                >
                  {groups.map(({ name, courses: subjectCourses }, index) => (
                    <a
                      key={name}
                      href={`#course-subject-${index}`}
                      className={`rounded-full border border-[#17322b]/15 bg-white px-3 py-2 text-sm font-semibold text-[#305540] hover:border-[#55876d] ${focusStyle}`}
                    >
                      {name}{' '}
                      <span className='font-normal'>
                        ({subjectCourses.length})
                      </span>
                    </a>
                  ))}
                </nav>
              )}
              {groups.map(({ name, courses: subjectCourses }, index) => (
                <section
                  key={name}
                  id={`course-subject-${index}`}
                  aria-labelledby={`course-subject-heading-${index}`}
                  className='scroll-mt-24'
                >
                  <div className='mb-4 flex flex-wrap items-baseline gap-2'>
                    <h3
                      id={`course-subject-heading-${index}`}
                      className='font-serif text-2xl font-semibold'
                    >
                      {name}
                    </h3>
                    <span className='text-sm text-[#486153]'>
                      {subjectCourses.length}{' '}
                      {subjectCourses.length === 1 ? 'course' : 'courses'}
                    </span>
                  </div>
                  <ul className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
                    {subjectCourses.map((course) => (
                      <li key={course.id} className='min-w-0'>
                        <Link
                          to={publicCoursePath(course.code, course.schoolSlug)}
                          className={`group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[#17322b]/15 bg-[#fffdf7] p-5 text-[#17322b] transition-colors hover:border-[#55876d] hover:bg-white sm:p-6 ${focusStyle}`}
                        >
                          <div className='flex flex-wrap items-center gap-2'>
                            <span className='rounded-md bg-[#dceee0] px-2.5 py-1 font-mono text-xs font-semibold tracking-wide'>
                              {course.code}
                            </span>
                            {course.schoolLevel && (
                              <span className='rounded-md border border-[#17322b]/15 px-2.5 py-1 text-xs font-medium text-[#486153]'>
                                {course.schoolLevel}
                              </span>
                            )}
                          </div>
                          {course.schoolName && (
                            <p className='mt-3 text-xs font-semibold text-[#416551]'>
                              {course.schoolName}
                            </p>
                          )}
                          <h4 className='mt-4 font-serif text-[1.55rem] leading-tight font-semibold [overflow-wrap:anywhere]'>
                            {course.title}
                          </h4>
                          {course.description && (
                            <p className='mt-2 text-sm leading-6 text-[#486153]'>
                              {course.description}
                            </p>
                          )}
                          <div className='mt-4'>
                            <CourseMediaBadges
                              hasAudio={course.hasAudio}
                              hasVideo={course.hasVideo}
                            />
                          </div>
                          <div className='mt-auto flex flex-wrap items-center justify-between gap-2 pt-5'>
                            {course.category && (
                              <span className='text-xs font-medium text-[#486153]'>
                                {course.category}
                              </span>
                            )}
                            <span className='ml-auto inline-flex items-center gap-1.5 text-sm font-semibold group-hover:underline'>
                              Preview{' '}
                              <ArrowRight size={16} aria-hidden='true' />
                            </span>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div className='rounded-[1.25rem] border border-dashed border-[#17322b]/25 bg-[#fffdf7] px-5 py-10 text-center'>
              <div className='mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#dceee0]'>
                {total ? (
                  <Search size={20} aria-hidden='true' />
                ) : (
                  <BookOpen size={20} aria-hidden='true' />
                )}
              </div>
              <h3 className='font-serif text-2xl'>
                {total ? 'No matching courses' : 'No courses published yet'}
              </h3>
              <p className='mx-auto mt-2 max-w-md text-sm leading-6 text-[#486153]'>
                {total
                  ? 'Try a different title or course code, or broaden your subject, level or learning-format filters.'
                  : 'Published course previews will appear here when they are available.'}
              </p>
              {total > 0 && (
                <Link
                  to='/catalog'
                  reloadDocument
                  className={`mt-4 inline-block rounded-sm text-sm font-semibold underline underline-offset-4 ${focusStyle}`}
                >
                  Browse all courses
                </Link>
              )}
            </div>
          )}
        </section>

        <footer className='mt-12 border-t border-[#17322b]/15 py-5 text-sm leading-6 text-[#486153]'>
          CourseXQuiz is an independent study aid, not affiliated with any
          university.
        </footer>
      </section>
    </main>
  );
}
