const COURSE_SERVE_PREFIX = '/api/course/serve/';

/**
 * Extracts an R2 object key from an app-served media URL.
 */
export const getR2KeyFromServeUrl = (url?: string | null): string | null => {
  if (!url?.startsWith(COURSE_SERVE_PREFIX)) {
    return null;
  }

  return decodeURIComponent(url.slice(COURSE_SERVE_PREFIX.length));
};
