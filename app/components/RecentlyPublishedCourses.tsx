import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

type RecentlyPublishedCoursesProps = {
  courses: ReadonlyArray<{
    code: string;
    title: string;
    href: string;
    schoolName?: string | null;
  }>;
};

export const RecentlyPublishedCourses = ({
  courses,
}: RecentlyPublishedCoursesProps) =>
  courses.length > 0 ? (
    <section
      className='mt-8 rounded-[1.25rem] border border-[#17322b]/15 bg-[#e6efe2] p-5 text-[#17322b] sm:p-6'
      aria-labelledby='recently-published-heading'
    >
      <h2
        id='recently-published-heading'
        className='mb-4 font-serif text-2xl tracking-tight sm:text-3xl'
      >
        Recently published
      </h2>
      <ul className='grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'>
        {courses.map(({ code, title, href, schoolName }) => (
          <li key={href} className='min-w-0'>
            <Link
              to={href}
              className='group flex h-full items-start justify-between gap-2 rounded-xl border border-[#17322b]/15 bg-white p-3 hover:border-[#55876d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3a7053]'
            >
              <span className='grid min-w-0 gap-1 [overflow-wrap:anywhere]'>
                <span className='font-mono text-xs font-semibold text-[#486153]'>
                  {code}
                </span>
                {schoolName && (
                  <span className='text-xs text-[#486153]'>{schoolName}</span>
                )}
                <span className='text-sm leading-snug font-semibold group-hover:underline'>
                  {title}
                </span>
              </span>
              <ArrowUpRight size={16} className='shrink-0' aria-hidden='true' />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
