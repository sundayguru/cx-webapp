import type { Route } from './+types/catalog.$code';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { data, Link } from 'react-router';
import { CourseDescription } from '~/components/CourseDescription';
import { PublicStudyHeader } from '~/components/PublicStudyHeader';
import { getPublicCourseSummary } from '~/db/public-courses.server';
import {
  discoveryMeta,
  isDiscoveryHost,
  plainSummary,
  plainCourseDescription,
  publicCoursePath,
} from '~/utils/discovery';
import { useUser } from '~/utils/useUser';

export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const code = params.code;
  const course =
    code &&
    code.length <= 50 &&
    (!params.schoolSlug || params.schoolSlug.length <= 255)
      ? await getPublicCourseSummary(code, params.schoolSlug)
      : null;
  if (!course) {
    throw data(null, { status: 404 });
  }
  const { id, ...summary } = course;

  return {
    indexable: isDiscoveryHost(request.url),
    course: summary,
    studyPath: `/courses/${encodeURIComponent(id)}`,
  };
};

export const meta: Route.MetaFunction = ({ loaderData }) => {
  if (!loaderData) {
    return [
      { title: 'Course not found | CourseXQuiz' },
      { name: 'robots', content: 'noindex' },
    ];
  }
  const { course, indexable } = loaderData;

  return discoveryMeta({
    title: `${course.code}: ${plainSummary(course.title, 64)}${course.schoolName ? ` (${plainSummary(course.schoolName, 70)})` : ''} | CourseXQuiz`,
    description:
      plainCourseDescription(course.description, 160) ||
      `Preview ${course.code} on CourseXQuiz and sign in to study.`,
    path: publicCoursePath(course.code, course.schoolSlug),
    indexable,
  });
};

export default function CoursePreview({ loaderData }: Route.ComponentProps) {
  const { course, studyPath } = loaderData;
  const { user } = useUser();

  return (
    <div className='min-h-screen bg-[#f7f4e9] text-[#17322b]'>
      <PublicStudyHeader />
      <main className='mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12 lg:px-12'>
        <Link
          to='/catalog'
          className='inline-flex items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3a7053]'
        >
          <ArrowLeft size={17} aria-hidden='true' />
          Back to course catalogue
        </Link>
        <article className='mt-5 grid overflow-hidden rounded-[1.75rem] border border-[#17322b]/15 bg-[#fffdf7] shadow-sm lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]'>
          <div className='min-w-0 p-6 sm:p-10 lg:p-12'>
            <p className='mb-4 text-xs font-bold tracking-[0.18em] text-[#416551] uppercase'>
              Course preview
            </p>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='rounded-md bg-[#dceee0] px-2.5 py-1 font-mono text-xs font-semibold tracking-wide'>
                {course.code}
              </span>
              {[course.category, course.schoolLevel]
                .filter(Boolean)
                .map((tag) => (
                  <span
                    key={tag}
                    className='rounded-md border border-[#17322b]/15 px-2.5 py-1 text-xs font-medium text-[#486153]'
                  >
                    {tag}
                  </span>
                ))}
            </div>
            {course.schoolName && (
              <p className='mt-3 text-sm font-semibold text-[#416551]'>
                {course.schoolName}
              </p>
            )}
            <h1 className='mt-4 font-serif text-4xl leading-tight tracking-tight text-balance [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl'>
              {course.title}
            </h1>
            {course.description && (
              <CourseDescription
                description={course.description}
                className='mt-5 max-w-2xl text-base leading-relaxed text-[#486153] sm:text-lg'
              />
            )}
          </div>
          <aside className='flex flex-col justify-center border-t border-[#17322b]/15 bg-[#e6f0e2] p-6 sm:p-10 lg:border-t-0 lg:border-l lg:p-12'>
            <span className='mb-5 grid size-12 place-items-center rounded-xl bg-[#17322b] text-[#dceee0]'>
              <BookOpen size={22} aria-hidden='true' />
            </span>
            <h2 className='font-serif text-3xl tracking-tight'>
              Study this course
            </h2>
            <p className='mt-2 text-sm leading-6 text-[#486153]'>
              {user?.id
                ? 'Open the course to view its lessons and available practice quizzes.'
                : 'Sign in to view the lessons and available practice quizzes.'}
            </p>
            <Link
              to={studyPath}
              className='mt-5 inline-flex w-fit items-center gap-2 rounded-xl bg-[#17322b] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#315847] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3a7053]'
            >
              {user?.id ? 'Open course' : 'Sign in to study'}
              <ArrowRight size={17} aria-hidden='true' />
            </Link>
          </aside>
        </article>
      </main>
    </div>
  );
}
