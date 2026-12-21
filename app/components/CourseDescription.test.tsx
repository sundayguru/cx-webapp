import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CourseDescription } from './CourseDescription';
import { plainCourseDescription } from '~/utils/discovery';

describe('course description Markdown', () => {
  it('renders labeled links and ordinary Markdown without showing URL syntax', () => {
    const html = renderToStaticMarkup(
      <CourseDescription
        description={
          '## Overview\n\nLearn **key concepts**.\n\n- First topic\n- Second topic\n\n[Course website](https://example.com/course?lang=en)'
        }
      />,
    );
    expect(html).toContain('<h2>Overview</h2>');
    expect(html).toContain('<strong>key concepts</strong>');
    expect(html).toContain('<li>First topic</li>');
    expect(html).toContain('href="https://example.com/course?lang=en"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('>Course website</a>');
    expect(html).not.toContain('[Course website]');
  });

  it('does not execute HTML or permit unsafe link destinations', () => {
    const html = renderToStaticMarkup(
      <CourseDescription
        description={
          '[Unsafe](javascript:alert%281%29)\n\n[Data](data:text/html,test)\n\n<img src="x" onerror="alert(1)">\n\n![Image](https://example.com/pixel.png)'
        }
      />,
    );
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('pixel.png');
  });

  it('keeps existing plain descriptions readable', () => {
    const html = renderToStaticMarkup(
      <CourseDescription description='An introduction to computing.' />,
    );
    expect(html).toContain('<p>An introduction to computing.</p>');
  });

  it('renders clean catalogue and SEO summaries using the link label', () => {
    expect(
      plainCourseDescription(
        '**Learn computing**\n\n[Course website](https://example.com/course)',
        160,
      ),
    ).toBe('Learn computing Course website');
    expect(plainCourseDescription('An ordinary plain description.', 160)).toBe(
      'An ordinary plain description.',
    );
  });
});
