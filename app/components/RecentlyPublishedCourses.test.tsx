import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RecentlyPublishedCourses } from './RecentlyPublishedCourses';

const renderRecent = (
  courses: Parameters<typeof RecentlyPublishedCourses>[0]['courses'],
) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <RecentlyPublishedCourses courses={courses} />
    </MemoryRouter>,
  );

describe('RecentlyPublishedCourses', () => {
  it('omits the section when there are no recent courses', () => {
    expect(renderRecent([])).toBe('');
  });

  it('preserves date order and uses the route-specific course link', () => {
    const html = renderRecent([
      { code: 'NEW102', title: 'Zoology', href: '/catalog/NEW102' },
      { code: 'NEW101', title: 'Algebra', href: '/courses/algebra' },
    ]);

    expect(html).toContain('Recently published');
    expect(html).toContain('href="/catalog/NEW102"');
    expect(html).toContain('href="/courses/algebra"');
    expect(html.indexOf('Zoology')).toBeLessThan(html.indexOf('Algebra'));
  });
});
