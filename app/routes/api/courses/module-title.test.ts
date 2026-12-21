import { RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateModuleTitle } from '~/db/courses';
import { getUserFromRequest } from '~/utils/session.server';
import { action } from './$id.modules.$moduleId.title';

vi.mock('~/db/courses', () => ({ updateModuleTitle: vi.fn() }));
vi.mock('~/utils/session.server', () => ({ getUserFromRequest: vi.fn() }));
vi.mock('~/utils/logger', () => ({ logError: vi.fn() }));

const viewer = (isAdmin: boolean) =>
  vi.mocked(getUserFromRequest).mockResolvedValue({
    id: 'course-owner',
    isAdmin,
  } as NonNullable<Awaited<ReturnType<typeof getUserFromRequest>>>);

const submit = (
  title: string | null,
  params = { id: 'course-1', moduleId: 'module-1' },
) => {
  const form = new FormData();
  if (title !== null) {
    form.set('title', title);
  }

  return action({
    request: new Request(
      'https://example.com/api/courses/course-1/modules/module-1/title',
      {
        method: 'POST',
        body: form,
      },
    ),
    params,
    context: new RouterContextProvider(),
    unstable_pattern: '/api/courses/:id/modules/:moduleId/title',
  } as Parameters<typeof action>[0]);
};

describe('administrator module title editing', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    viewer(true);
    vi.mocked(updateModuleTitle).mockResolvedValue({
      id: 'module-1',
      title: 'Updated module',
    });
  });

  it('updates the title, trimmed and scoped to the requested course and module', async () => {
    const result = await submit('  Updated module  ');
    expect(result.data).toEqual({ success: true, title: 'Updated module' });
    expect(updateModuleTitle).toHaveBeenCalledExactlyOnceWith(
      'course-1',
      'module-1',
      'Updated module',
    );
  });

  it('rejects unauthenticated callers', async () => {
    vi.mocked(getUserFromRequest).mockResolvedValue(null);
    const result = await submit('New title');
    expect(result.init?.status).toBe(401);
    expect(updateModuleTitle).not.toHaveBeenCalled();
  });

  it('prevents a non-admin course owner from editing the title', async () => {
    viewer(false);
    const result = await submit('New title');
    expect(result.init?.status).toBe(403);
    expect(updateModuleTitle).not.toHaveBeenCalled();
  });

  it.each([null, '', '   ', 'x'.repeat(256)])(
    'rejects missing, blank or overlong titles',
    async (title) => {
      const result = await submit(title);
      expect(result.init?.status).toBe(400);
      expect(updateModuleTitle).not.toHaveBeenCalled();
    },
  );

  it('returns 404 for a module outside the specified course', async () => {
    vi.mocked(updateModuleTitle).mockResolvedValue(null);
    const result = await submit('New title', {
      id: 'other-course',
      moduleId: 'module-1',
    });
    expect(result.init?.status).toBe(404);
    expect(updateModuleTitle).toHaveBeenCalledExactlyOnceWith(
      'other-course',
      'module-1',
      'New title',
    );
  });

  it('returns a useful error when persistence fails', async () => {
    vi.mocked(updateModuleTitle).mockRejectedValue(
      new Error('database unavailable'),
    );
    const result = await submit('New title');
    expect(result.init?.status).toBe(500);
    expect(result.data).toHaveProperty('error');
  });
});
