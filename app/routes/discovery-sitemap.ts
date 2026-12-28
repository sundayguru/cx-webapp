import type { Route } from './+types/discovery-sitemap';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '~/db/connection';
import { courses, schools } from '~/db/schemas';
import {
  escapeXml,
  isDiscoveryHost,
  publicCoursePath,
  SITE_ORIGIN,
} from '~/utils/discovery';

export const loader = async ({ request }: Route.LoaderArgs) => {
  if (!isDiscoveryHost(request.url)) {
    return new Response(null, {
      status: 404,
      headers: { 'X-Robots-Tag': 'noindex' },
    });
  }
  const published = await getDb()
    .select({ code: courses.code, schoolSlug: schools.slug })
    .from(courses)
    .leftJoin(schools, eq(courses.schoolId, schools.id))
    .where(eq(courses.status, 'published'))
    .orderBy(asc(courses.code), asc(courses.id))
    .limit(49998);
  const paths = [
    '/',
    '/catalog',
    ...published.map(({ code, schoolSlug }) =>
      publicCoursePath(code, schoolSlug),
    ),
  ];
  const xml = paths
    .map(
      (path) => `  <url><loc>${escapeXml(`${SITE_ORIGIN}${path}`)}</loc></url>`,
    )
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`,
    {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    },
  );
};
