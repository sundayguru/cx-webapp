import { BookOpen } from 'lucide-react';
import { Link } from 'react-router';
import { useUser } from '~/utils/useUser';

const focusClass =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3a7053]';

export function PublicStudyHeader({
  activePage,
}: {
  activePage?: 'home' | 'catalog';
}) {
  const { user } = useUser();

  return (
    <header className='border-b border-[#17322b]/10 bg-[#f7f4e9] text-[#17322b]'>
      <div className='mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4 sm:px-8 lg:px-12'>
        <Link
          to='/'
          aria-current={activePage === 'home' ? 'page' : undefined}
          className={`inline-flex items-center gap-2.5 rounded-lg text-lg font-bold ${focusClass}`}
        >
          <span className='grid size-9 place-items-center rounded-lg bg-[#17322b] text-[#e4f3df]'>
            <BookOpen size={18} aria-hidden='true' />
          </span>
          CourseXQuiz
        </Link>
        <nav
          aria-label='Public navigation'
          className='flex items-center gap-4 text-sm sm:gap-6'
        >
          <Link
            to='/catalog'
            aria-current={activePage === 'catalog' ? 'page' : undefined}
            className={`rounded-sm font-semibold decoration-[#3a7053] decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline ${focusClass}`}
          >
            Catalogue
          </Link>
          <Link
            to={user?.id ? '/dashboard' : '/auth/login'}
            className={`rounded-lg border border-[#17322b]/20 px-3 py-2 font-semibold transition-colors hover:bg-[#e4f3df] sm:px-4 ${focusClass}`}
          >
            {user?.id ? 'Dashboard' : 'Sign in'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
