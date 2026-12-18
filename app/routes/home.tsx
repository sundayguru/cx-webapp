import type { Route } from './+types/home';
import { discoveryMeta, isDiscoveryHost, SITE_ORIGIN } from '~/utils/discovery';
import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  GraduationCap,
  Headphones,
  LineChart,
} from 'lucide-react';
import { Link } from 'react-router';
import { useUser } from '~/utils/useUser';
import { PublicStudyHeader } from '~/components/PublicStudyHeader';

export const loader = ({ request }: Route.LoaderArgs) => ({
  indexable: isDiscoveryHost(request.url),
});

export const meta: Route.MetaFunction = ({ loaderData }) =>
  discoveryMeta({
    title:
      'CourseXQuiz | University Study Guides & Practice Quizzes for Nigeria',
    description:
      'Study with bite-sized university lessons, practice quizzes and progress tracking. Browse courses aligned with the Nigerian university curriculum, including NOUN.',
    path: '/',
    indexable: loaderData?.indexable ?? false,
  });

const websiteData = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'CourseXQuiz',
  url: SITE_ORIGIN,
  inLanguage: 'en',
});

const studySteps = [
  {
    title: 'Find your course',
    detail:
      'Browse university subjects by title or course code and review the course overview.',
    icon: BookOpen,
  },
  {
    title: 'Study one unit at a time',
    detail:
      'Read structured notes or use the audio and video provided with a lesson.',
    icon: Headphones,
  },
  {
    title: 'Practice and review',
    detail:
      'Take practice quizzes in learning or exam mode and track your progress.',
    icon: ClipboardCheck,
  },
];

const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3a7359]';

export default function LandingPage() {
  const { user } = useUser();
  const accountPath = user?.id ? '/dashboard' : '/auth/register';
  const accountLabel = user?.id ? 'Go to dashboard' : 'Create an account';

  return (
    <div className='min-h-screen bg-[#f7f4e9] text-[#17322b]'>
      <script type='application/ld+json'>{websiteData}</script>
      <PublicStudyHeader activePage='home' />
      <main>
        <section
          aria-labelledby='home-title'
          className='mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-18 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:px-12 lg:py-24'
        >
          <div className='min-w-0'>
            <p className='mb-5 inline-flex items-center gap-2 rounded-full border border-[#c7d9c8] bg-[#e6f0df] px-3 py-1.5 text-xs font-semibold tracking-wide text-[#34513f]'>
              <GraduationCap size={16} aria-hidden='true' />
              Independent university study
            </p>
            <h1
              id='home-title'
              className='max-w-3xl font-serif text-[clamp(2.6rem,6.1vw,5.3rem)] leading-[0.99] tracking-[-0.045em]'
            >
              University study guides{' '}
              <span className='text-[#3e694f] italic'>
                and practice quizzes
              </span>
            </h1>
            <p className='mt-6 max-w-xl text-base leading-7 text-[#3d5448] sm:text-lg sm:leading-8'>
              Study Nigerian university subjects with structured lessons,
              practice quizzes and progress tracking. Find topics aligned with
              the National Open University of Nigeria (NOUN) curriculum.
            </p>
            <div className='mt-7 flex flex-wrap items-center gap-3'>
              <Link
                to='/catalog'
                className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#17322b] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#244d40] ${focus}`}
              >
                Browse courses <ArrowRight size={17} aria-hidden='true' />
              </Link>
              <Link
                to={accountPath}
                className={`inline-flex min-h-12 items-center justify-center rounded-xl border border-[#9aaf9f] bg-white/55 px-5 py-3 font-semibold transition-colors hover:bg-white ${focus}`}
              >
                {accountLabel}
              </Link>
            </div>
            {!user?.id && (
              <p className='mt-4 text-sm text-[#4c5f54]'>
                Already studying with us?{' '}
                <Link
                  to='/auth/login'
                  className={`rounded-sm font-semibold text-[#17322b] underline underline-offset-4 ${focus}`}
                >
                  Sign in
                </Link>
              </p>
            )}
          </div>

          <div
            aria-hidden='true'
            className='relative isolate min-w-0 overflow-hidden rounded-[2rem] bg-[#17322b] p-5 text-[#e2f2dd] shadow-xl shadow-[#17322b]/15 sm:p-8 lg:p-10'
          >
            <div className='pointer-events-none absolute -top-32 -right-32 -z-10 h-96 w-96 rounded-full border border-[#d7f0d7]/20' />
            <div className='pointer-events-none absolute -top-36 -right-16 -z-10 h-96 w-96 rounded-full border border-[#d7f0d7]/15' />
            <div className='mb-5 flex items-center justify-between gap-3 text-xs font-semibold tracking-[0.16em] text-[#b8d7ba] uppercase'>
              <span>The study path</span>
              <ArrowDownRight size={23} />
            </div>
            <div className='rounded-2xl bg-[#f9f7ee] p-5 text-[#17322b] sm:p-6'>
              <div className='flex items-center gap-3'>
                <span className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#dbead6]'>
                  <BookOpen size={22} />
                </span>
                <div>
                  <p className='text-xs font-semibold tracking-widest text-[#496352] uppercase'>
                    Lesson
                  </p>
                  <p className='font-serif text-xl leading-tight'>
                    Learn the concept
                  </p>
                </div>
              </div>
              <div className='mt-5 grid gap-2.5'>
                <div className='h-1.5 w-11/12 rounded-full bg-[#c4d6c6]' />
                <div className='h-1.5 w-4/5 rounded-full bg-[#c4d6c6]' />
                <div className='h-1.5 w-2/3 rounded-full bg-[#c4d6c6]' />
              </div>
            </div>
            <div className='mt-3 grid gap-3 sm:grid-cols-2'>
              <div className='flex items-center gap-2.5 rounded-2xl border border-[#cfe7ce]/25 bg-[#294b3c] px-4 py-4 text-sm font-medium'>
                <Check size={18} className='shrink-0 text-[#b8deb3]' /> Take a
                quiz
              </div>
              <div className='flex items-center gap-2.5 rounded-2xl border border-[#cfe7ce]/25 bg-[#294b3c] px-4 py-4 text-sm font-medium'>
                <LineChart size={18} className='shrink-0 text-[#b8deb3]' />{' '}
                Review progress
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby='home-study'
          className='border-y border-[#dbe4d7] bg-[#fffdf7]'
        >
          <div className='mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-12'>
            <p className='mb-3 text-xs font-semibold tracking-[0.17em] text-[#456953] uppercase'>
              How it works
            </p>
            <h2
              id='home-study'
              className='font-serif text-3xl leading-tight tracking-tight sm:text-5xl'
            >
              From a lesson to a practice quiz
            </h2>
            <ol className='mt-7 grid gap-4 md:grid-cols-3'>
              {studySteps.map(({ title, detail, icon: Icon }, index) => (
                <li
                  key={title}
                  className='rounded-2xl border border-[#dbe4d7] bg-white p-5 sm:p-6'
                >
                  <div className='mb-4 flex items-center justify-between gap-2'>
                    <span className='flex size-11 items-center justify-center rounded-xl bg-[#e6f0df]'>
                      <Icon size={20} aria-hidden='true' />
                    </span>
                    <span
                      className='text-sm font-semibold text-[#557460]'
                      aria-hidden='true'
                    >
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className='font-serif text-2xl leading-tight'>{title}</h3>
                  <p className='mt-2 text-sm leading-6 text-[#465e50]'>
                    {detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          aria-labelledby='home-next'
          className='mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-12'
        >
          <div className='flex flex-col gap-5 rounded-3xl bg-[#e4efdf] p-6 sm:p-8 md:flex-row md:items-center md:justify-between lg:p-10'>
            <div>
              <h2
                id='home-next'
                className='font-serif text-3xl leading-tight tracking-tight sm:text-4xl'
              >
                Find your next study topic
              </h2>
              <p className='mt-2 max-w-xl text-[#425e4c]'>
                Explore the public catalogue before signing in. CourseXQuiz is
                independent and is not affiliated with NOUN.
              </p>
            </div>
            <Link
              to='/catalog'
              className={`inline-flex min-h-12 w-fit shrink-0 items-center gap-2 rounded-xl bg-[#17322b] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#244d40] ${focus}`}
            >
              Explore the catalogue <ArrowRight size={17} aria-hidden='true' />
            </Link>
          </div>
        </section>
      </main>

      <footer className='border-t border-[#d2dfd1]'>
        <div className='mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12'>
          <p className='text-[#4c5f54]'>
            © {new Date().getFullYear()} CourseXQuiz.
          </p>
          <nav
            aria-label='Footer'
            className='flex flex-wrap gap-x-5 gap-y-2 font-semibold'
          >
            <Link
              to='/catalog'
              className={`rounded-sm hover:underline ${focus}`}
            >
              Course catalogue
            </Link>
            <Link
              to='/privacy'
              className={`rounded-sm hover:underline ${focus}`}
            >
              Privacy
            </Link>
            <Link to='/terms' className={`rounded-sm hover:underline ${focus}`}>
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
