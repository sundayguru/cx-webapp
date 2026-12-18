import type { Route } from './+types/catalog';
import { Link } from 'react-router';
import { getPublicCourseSummaries } from '~/db/public-courses.server';
import {
  discoveryMeta,
  isDiscoveryHost,
  plainSummary,
  publicCoursePath,
} from '~/utils/discovery';

const title = 'Course Catalogue: Study Guides & Practice Quizzes | CourseXQuiz';
const description =
  'Browse published courses by code and topic. Explore course previews for Nigerian university subjects, including courses aligned with NOUN curricula.';

export const loader = async ({ request }: Route.LoaderArgs) => ({
  indexable: isDiscoveryHost(request.url),
  courses: (await getPublicCourseSummaries()).map((course) => ({
    ...course,
    description: plainSummary(course.description, 250),
  })),
});

export const meta: Route.MetaFunction = ({ loaderData }) =>
  loaderData
    ? discoveryMeta({
        title,
        description,
        indexable: loaderData.indexable,
        path: '/catalog',
      })
    : [
        { title: 'Course catalogue | CourseXQuiz' },
        { name: 'robots', content: 'noindex' },
      ];

export default function Catalog({ loaderData }: Route.ComponentProps) {
  return (
    <main className='mx-auto min-h-screen max-w-6xl px-5 py-12'>
      <Link to='/' className='font-semibold text-[#5A5A40]'>
        CourseXQuiz
      </Link>
      <h1 className='mt-6 font-serif text-5xl text-[#1a1a1a]'>
        Course catalogue
      </h1>
      <p className='mt-3 max-w-3xl text-black/70'>
        Browse published study guides and practice quizzes. CourseXQuiz is an
        independent study aid, not affiliated with any university.
      </p>
      {loaderData.courses.length ? (
        <ul className='mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
          {loaderData.courses.map((course) => (
            <li
              key={course.code}
              className='rounded-2xl border border-black/10 bg-white p-5'
            >
              <p className='text-sm font-bold text-[#5A5A40]'>{course.code}</p>
              <h2 className='mt-2 text-lg font-semibold'>
                <Link
                  className='underline decoration-black/30 underline-offset-4'
                  to={publicCoursePath(course.code)}
                >
                  {course.title}
                </Link>
              </h2>
              <p className='mt-2 text-sm text-black/65'>{course.description}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className='mt-8'>No courses have been published yet.</p>
      )}
    </main>
  );
}
