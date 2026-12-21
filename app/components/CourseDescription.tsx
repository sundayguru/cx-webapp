import Markdown from 'react-markdown';

/** Course descriptions are authored in Markdown, never trusted HTML. */
export const CourseDescription = ({
  description,
  className = '',
}: {
  description: string;
  className?: string;
}) => (
  <div
    className={`course-description min-w-0 [overflow-wrap:anywhere] ${className}`}
  >
    <Markdown
      skipHtml
      components={{
        a: ({ href, children }) =>
          href ? (
            <a href={href} target='_blank' rel='noopener noreferrer'>
              {children}
            </a>
          ) : (
            <span>{children}</span>
          ),
        // Do not load arbitrary third-party images from public descriptions.
        img: ({ alt }) => <span>{alt}</span>,
      }}
    >
      {description}
    </Markdown>
  </div>
);
