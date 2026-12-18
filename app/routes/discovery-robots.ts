import type { Route } from './+types/discovery-robots';
import { isDiscoveryHost, SITE_ORIGIN } from '~/utils/discovery';

export const loader = ({ request }: Route.LoaderArgs) => {
  const robots = isDiscoveryHost(request.url)
    ? [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin/',
        'Disallow: /api/',
        'Disallow: /auth/',
        'Disallow: /courses',
        'Disallow: /create',
        'Disallow: /dashboard',
        'Disallow: /notifications',
        'Disallow: /profile',
        'Disallow: /settings',
        '',
        `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
      ].join('\n')
    : 'User-agent: *\nDisallow: /';
  return new Response(`${robots}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
