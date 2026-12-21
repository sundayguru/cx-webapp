import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  createMemoryRouter,
  RouterProvider,
  useLoaderData,
} from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastContext } from '~/utils/useToast';
import { CourseContent } from './CourseContent';
import type { CourseContentProps } from './types';

afterEach(cleanup);

const setup = (isInstructor: boolean, fail = false) => {
  let title = 'Original module';
  const unit = {
    id: 'existing-unit',
    title: 'Untouched unit',
  } as CourseContentProps['modules'][number]['units'][number];
  const submit = vi.fn(async ({ request }: { request: Request }) => {
    const formData = await request.formData();
    if (fail) {
      return { error: 'Could not save this title' };
    }
    title = String(formData.get('title')).trim();
    return { success: true, title };
  });

  const showToast = vi.fn();
  const Curriculum = () => {
    const currentTitle = useLoaderData() as string;
    return (
      <CourseContent
        courseId='course'
        modules={[
          {
            id: 'module',
            courseId: 'course',
            title: currentTitle,
            rawText: null,
            description: null,
            order: 0,
            createdAt: '',
            updatedAt: '',
            units: [unit],
          },
        ]}
        isInstructor={isInstructor}
        isEnrolled
        communityUsers={[]}
        isSplittingModuleRawText={false}
        onSplitModuleRawText={vi.fn()}
        onOpenModuleRawTextModal={vi.fn()}
        onOpenUnitRawTextModal={vi.fn()}
        onRequestDeleteModule={vi.fn()}
        onRequestDeleteUnit={vi.fn()}
        quizCount={1}
      />
    );
  };

  const router = createMemoryRouter(
    [
      { path: '/courses/course', loader: () => title, Component: Curriculum },
      { path: '/api/courses/course/modules/module/title', action: submit },
    ],
    { initialEntries: ['/courses/course'] },
  );

  render(
    <ToastContext.Provider value={{ showToast, dismissToast: vi.fn() }}>
      <RouterProvider router={router} />
    </ToastContext.Provider>,
  );

  return { submit, showToast };
};

const openEditor = async () => {
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Module actions: Original module',
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit Title' }));
  return screen.getByRole('textbox', { name: 'Module title' });
};

describe('module title editor in the curriculum', () => {
  it('only exposes edit title to an administrator', async () => {
    setup(false);
    await screen.findByRole('heading', { name: 'Original module' });
    expect(
      screen.queryByRole('button', { name: 'Module actions: Original module' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Title' })).toBeNull();
  });

  it('pre-fills the title and saves it without changing units', async () => {
    const { submit, showToast } = setup(true);
    const input = await openEditor();
    expect(input).toHaveValue('Original module');
    fireEvent.change(input, { target: { value: 'New module name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save title' }));
    await screen.findByRole('heading', { name: 'New module name' });
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: 'Module title' }),
      ).toBeNull(),
    );
    expect(submit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Untouched unit')).toBeTruthy();
    expect(showToast).toHaveBeenCalledWith({
      tone: 'success',
      message: 'Module title updated',
    });
  });

  it('leaves the title unchanged when cancelled and refuses a blank title', async () => {
    const { submit } = setup(true);
    const input = await openEditor();
    fireEvent.change(input, { target: { value: '  ' } });
    expect(screen.getByRole('button', { name: 'Save title' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('heading', { name: 'Original module' }),
    ).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  });

  it('keeps the editor and unsaved input visible when saving fails', async () => {
    setup(true, true);
    const input = await openEditor();
    fireEvent.change(input, { target: { value: 'New module name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save title' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save this title',
    );
    expect(input).toHaveValue('New module name');
  });
});
