import { getUserFromRequest } from '~/utils/session.server';
import { getFromR2 } from '~/utils/r2.server';

export const loader = async ({
  request,
  params,
}: {
  request: Request;
  params: { '*': string };
}) => {
  const user = await getUserFromRequest(request);
  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  let key: string;
  try {
    key = decodeURIComponent(params['*']);
  } catch {
    return new Response('Invalid file key', { status: 400 });
  }
  const forbidden = () =>
    new Response('Forbidden', {
      status: 403,
      headers: { 'Cache-Control': 'private, no-store' },
    });

  // Course source PDFs use this namespace; unit media and covers do not.
  const sourceKey = key.startsWith('courses/') || /\.pdf$/i.test(key);
  if (sourceKey && user.isAdmin !== true) return forbidden();

  const r2Object = await getFromR2(key);

  if (!r2Object) {
    return new Response('File not found', { status: 404 });
  }

  const contentType = r2Object.httpMetadata?.contentType ?? 'application/pdf';
  const isMaterial =
    sourceKey ||
    contentType.split(';', 1)[0].trim().toLowerCase() === 'application/pdf';
  if (isMaterial && user.isAdmin !== true) {
    await r2Object.body.cancel();
    return forbidden();
  }

  const headers = new Headers();
  headers.set('Content-Type', contentType);
  headers.set(
    'Cache-Control',
    isMaterial ? 'private, no-store' : 'public, max-age=3600',
  );

  return new Response(r2Object.body, { headers });
};
