// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COURSE_IMPORT_EXAMPLE } from '~/utils/course-import';
import { CourseJsonImportForm } from './CourseJsonImportForm';

afterEach(cleanup);

describe('Course JSON import', () => {
  it('shows valid example JSON and submits the pasted document unchanged', () => {
    const onSubmit = vi.fn();
    render(<CourseJsonImportForm onSubmit={onSubmit} isSubmitting={false} />);
    const example = (
      screen.getByLabelText('Example course JSON') as HTMLTextAreaElement
    ).value;
    expect(JSON.parse(example)).toEqual(COURSE_IMPORT_EXAMPLE);
    expect(JSON.parse(example).course).toMatchObject({
      schoolName: expect.any(String),
      authorNames: [expect.any(String), expect.any(String)],
    });
    screen.getByText('authorName', { selector: 'code' });
    screen.getByText('audioScript', { selector: 'code' });
    screen.getByText(/1 MiB and 1,600 quiz questions per course/);
    expect(JSON.parse(example).modules[0].units[0].audioScript).toContain(
      'That is output.',
    );
    fireEvent.change(screen.getByLabelText('Course JSON'), {
      target: { value: example },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import course' }));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(example);
  });

  it('rejects malformed JSON without submitting and disables submission while pending', () => {
    const onSubmit = vi.fn();
    const { rerender } = render(
      <CourseJsonImportForm onSubmit={onSubmit} isSubmitting={false} />,
    );
    fireEvent.change(screen.getByLabelText('Course JSON'), {
      target: { value: '{' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import course' }));
    expect(screen.getByRole('alert').textContent).toMatch(/not valid JSON/);
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(<CourseJsonImportForm onSubmit={onSubmit} isSubmitting />);
    expect(
      screen
        .getByRole('button', { name: /importing course/i })
        .closest('fieldset')?.disabled,
    ).toBe(true);
  });

  it('loads a chosen file into the editable document before submission', async () => {
    const onSubmit = vi.fn();
    render(<CourseJsonImportForm onSubmit={onSubmit} isSubmitting={false} />);
    const content = JSON.stringify(COURSE_IMPORT_EXAMPLE);
    const file = new File([content], 'example.json', {
      type: 'application/json',
    });
    Object.defineProperty(file, 'text', {
      value: vi.fn().mockResolvedValue(content),
    });

    fireEvent.change(screen.getByLabelText('Choose a JSON file (optional)'), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(
        (screen.getByLabelText('Course JSON') as HTMLTextAreaElement).value,
      ).toBe(content);
    });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Import course' }));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(content);
  });
});
