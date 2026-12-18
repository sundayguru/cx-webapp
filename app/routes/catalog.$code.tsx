import type { Route } from './+types/catalog.$code';
import { data, Link } from 'react-router';
import { getPublicCourseSummary } from '~/db/public-courses.server';
import {
  discoveryMeta,
  isDiscoveryHost,
  plainSummary,
  publicCoursePath,
} from '~/utils/discovery';
import { useUser } from '~/utils/useUser';

export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const code = params.code;
  const course =
    code && code.length <= 50 ? await getPublicCourseSummary(code) : null;
  if (!course) {
    throw data(null, { status: 404 });
  }
  const { id, ...summary } = course;

  return {
    indexable: isDiscoveryHost(request.url),
    course: { ...summary, description: plainSummary(summary.description, 650) },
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
    title: `${course.code}: ${plainSummary(course.title, 64)} | CourseXQuiz`,
    description:
      plainSummary(course.description, 160) ||
      `Preview ${course.code} on CourseXQuiz and sign in to study.`,
    path: publicCoursePath(course.code),
    indexable,
  });
};

export default function CoursePreview({ loaderData }: Route.ComponentProps) {
  const { course, studyPath } = loaderData;
  const { user } = useUser();

  return (
    <main className='mx-auto min-h-screen max-w-3xl px-5 py-12'>
      <Link to='/catalog' className='font-semibold text-[#5A5A40]'>
        Back to course catalogue
      </Link>
      <article className='mt-6 rounded-2xl border border-black/10 bg-white p-6 sm:p-10'>
        <p className='font-semibold text-[#5A5A40]'>
          {[course.code, course.category, course.schoolLevel]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <h1 className='mt-3 font-serif text-5xl text-[#1a1a1a]'>
          {course.title}
        </h1>
        <p className='mt-5 text-lg leading-relaxed text-black/70'>
          {course.description}
        </p>
        <p className='mt-5 text-sm text-black/60'>
          This is a course preview. Sign in to view the lessons and available
          quizzes.
        </p>
        <Link
          to={studyPath}
          className='mt-6 inline-block rounded-xl bg-[#5A5A40] px-5 py-3 font-semibold text-white'
        >
          {user?.id ? 'Open course' : 'Sign in to study'}
        </Link>
      </article>
    </main>
  );
}
