export const SITE_ORIGIN = 'https://coursexquiz.com';

export const isDiscoveryHost = (requestUrl: string) => {
  const { hostname } = new URL(requestUrl);
  return hostname === 'coursexquiz.com' || hostname === 'www.coursexquiz.com';
};

export const publicCoursePath = (code: string) =>
  `/catalog/${encodeURIComponent(code)}`;

export const plainSummary = (value: string, limit: number) => {
  const text = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= limit) {
    return text;
  }
  const cut = text.slice(0, limit - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut}…`;
};

// Keep search snippets and metadata plain; preserve the visible link label.
export const plainCourseDescription = (value: string, limit: number) =>
  plainSummary(
    value
      .replace(/!?\[([^\]]*)\]\([^\n]*?\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/gi, '')
      .replace(/^\s{0,3}(?:#{1,6}\s+|[-+]\s+|\d+\.\s+|>\s*)/gm, '')
      .replace(/(\*\*|__|\*|_|`)(.*?)\1/g, '$2'),
    limit,
  );

export const discoveryMeta = ({
  title,
  description,
  path,
  indexable = true,
}: {
  title: string;
  description: string;
  path: string;
  indexable?: boolean;
}) => {
  const url = `${SITE_ORIGIN}${path}`;
  return [
    { title },
    { name: 'description', content: description },
    {
      name: 'robots',
      content: indexable ? 'index, follow' : 'noindex, nofollow',
    },
    { tagName: 'link' as const, rel: 'canonical', href: url },
    { property: 'og:site_name', content: 'CourseXQuiz' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { name: 'twitter:card', content: 'summary' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ];
};

export const escapeXml = (text: string) =>
  text.replace(/[<>&"']/g, (char) => {
    const replacements: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      '"': '&quot;',
      "'": '&apos;',
    };
    return replacements[char];
  });
