import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SelectCourse } from '~/db/schemas/courses';
import { getUserFromRequest } from '~/utils/session.server';
import { getCourseById } from '~/db/courses';
import { getEnrollmentCount, isUserEnrolled } from '~/db/enrollments';
import { getAllCommunityPostsForCourse } from '~/db/community';
import { loader } from '../$id';
import { CourseOverview } from './CourseOverview';

vi.mock('~/utils/session.server', () => ({ getUserFromRequest: vi.fn() }));
vi.mock('~/db/courses', () => ({ getCourseById: vi.fn() }));
vi.mock('~/db/enrollments', () => ({
  getEnrollmentCount: vi.fn(),
  isUserEnrolled: vi.fn(),
}));
vi.mock('~/db/quizzes', () => ({
  getCourseProgressStats: vi.fn(),
  getQuizCountByUnitIds: vi.fn().mockResolvedValue(0),
}));
vi.mock('~/db/community', () => ({
  getAllCommunityPostsForCourse: vi.fn(),
}));

const course: SelectCourse = {
  id: 'course',
  title: 'Example course',
  code: 'EX101',
  category: 'Computing',
  description: 'Example description',
  level: 'Beginner',
  schoolLevel: null,
  status: 'published',
  createdBy: 'creator',
  schoolId: null,
  authorId: null,
  thumbnailKey: null,
  contentKey: null,
  contentType: null,
  contentSize: null,
  rawText: null,
  publishedAt: null,
  createdAt: '',
  updatedAt: '',
};

const contributor = {
  id: 'creator',
  firstName: 'Course',
  lastName: 'Creator',
  avatarUrl: null,
  isPrivate: false,
};

const args = {
  request: new Request('https://example.com/courses/course'),
  params: { id: 'course' },
  context: new RouterContextProvider(),
  unstable_pattern: '/courses/:id',
} as Parameters<typeof loader>[0];

const setViewer = (id: string, isAdmin: boolean) =>
  vi.mocked(getUserFromRequest).mockResolvedValue({
    id,
    isAdmin,
  } as NonNullable<Awaited<ReturnType<typeof getUserFromRequest>>>);

const renderOverview = (
  learnerCount?: number,
  description = course.description,
) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <CourseOverview
        course={{ ...course, description }}
        contributor={contributor}
        school={null}
        author={null}
        authors={[]}
        isCourseCreator={false}
        modulesCount={1}
        isDraft={false}
        onOpenPlaylist={vi.fn()}
        learnerCount={learnerCount}
      />
    </MemoryRouter>,
  );

describe('course enrollment count privacy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUserFromRequest).mockResolvedValue(null);
    vi.mocked(getCourseById).mockResolvedValue({
      course,
      contributor,
      school: null,
      author: null,
      authors: [],
      modules: [],
    });
    vi.mocked(isUserEnrolled).mockResolvedValue(false);
    vi.mocked(getAllCommunityPostsForCourse).mockResolvedValue(null);
    vi.mocked(getEnrollmentCount).mockResolvedValue(42);
  });

  it('does not fetch or serialize the count for a visitor', async () => {
    expect(JSON.parse(JSON.stringify(await loader(args)))).not.toHaveProperty(
      'enrollmentCount',
    );
    expect(getEnrollmentCount).not.toHaveBeenCalled();
  });

  it.each(['member', 'creator'])(
    'does not fetch or serialize the count for non-admin %s',
    async (id) => {
      setViewer(id, false);
      expect(JSON.parse(JSON.stringify(await loader(args)))).not.toHaveProperty(
        'enrollmentCount',
      );
      expect(getEnrollmentCount).not.toHaveBeenCalled();
    },
  );

  it('returns the actual count for administrators, including zero', async () => {
    setViewer('admin', true);
    expect(await loader(args)).toHaveProperty('enrollmentCount', 42);
    expect(getEnrollmentCount).toHaveBeenCalledWith('course');
    vi.mocked(getEnrollmentCount).mockResolvedValue(0);
    expect(await loader(args)).toHaveProperty('enrollmentCount', 0);
  });

  it('renders clickable link labels in the actual course overview', () => {
    const html = renderOverview(
      undefined,
      '[Course website](https://example.com/course)',
    );
    expect(html).toContain('href="https://example.com/course"');
    expect(html).toContain('>Course website</a>');
    expect(html).not.toContain('[Course website]');
  });

  it('hides the entire learners card if no count was provided', () => {
    const html = renderOverview();
    expect(html).not.toContain('Learners');
    expect(html).not.toContain('Student');
    expect(html).toContain('Difficulty');
    expect(html).toContain('Modules');
  });

  it.each([0, 1, 42])('renders a supplied count of %i', (count) => {
    const html = renderOverview(count);
    expect(html).toContain('Learners');
    expect(html).toContain(`${count} Student`);
  });
});
