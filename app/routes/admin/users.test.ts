import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleDeleteUserAction } from './delete-user-action.server';
import type { DeleteUserResult } from '~/db/delete-user';
const deleteUserAndRecords =
  vi.fn<
    (
      actorId: string,
      targetId: string,
      confirmation: string,
      expectedCourses: number,
    ) => Promise<DeleteUserResult>
  >();
let actor: { id: string; isAdmin: boolean; isBanned?: boolean } | null;
const viewer = (isAdmin: boolean, isBanned = false) => {
  actor = { id: 'admin', isAdmin, isBanned };
};
const submit = (
  values: Record<string, string> = {},
  origin = 'https://coursexquiz.com',
) => {
  const body = new FormData();
  for (const [key, value] of Object.entries({
    intent: 'deleteUser',
    userId: 'target',
    confirmation: 'target@example.test',
    ownedCourses: '1',
    ...values,
  })) {
    body.set(key, value);
  }
  return handleDeleteUserAction(
    new Request('https://coursexquiz.com/admin/users', {
      method: 'POST',
      headers: { Origin: origin },
      body,
    }),
    actor,
    body,
    deleteUserAndRecords,
  );
};

describe('administrative account deletion action', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    viewer(true);
    vi.mocked(deleteUserAndRecords).mockResolvedValue({
      status: 'deleted',
      filesPending: false,
    });
  });
  it('requires an authenticated, non-banned administrator', async () => {
    actor = null;
    expect((await submit()).init?.status).toBe(401);
    viewer(false);
    expect((await submit()).init?.status).toBe(401);
    viewer(true, true);
    expect((await submit()).init?.status).toBe(401);
    expect(deleteUserAndRecords).not.toHaveBeenCalled();
  });
  it('blocks self-delete, missing confirmation, invalid count and cross-origin requests', async () => {
    expect((await submit({ userId: 'admin' })).init?.status).toBe(403);
    expect((await submit({ confirmation: '' })).init?.status).toBe(400);
    expect((await submit({ ownedCourses: '-1' })).init?.status).toBe(400);
    expect((await submit({}, 'https://other.example')).init?.status).toBe(403);
    expect(deleteUserAndRecords).not.toHaveBeenCalled();
  });
  it('deletes only the confirmed target and returns a success message', async () => {
    const response = await submit();
    expect(response.data).toMatchObject({
      success: true,
      deletedUserId: 'target',
      filesPending: false,
    });
    expect(deleteUserAndRecords).toHaveBeenCalledExactlyOnceWith(
      'admin',
      'target',
      'target@example.test',
      1,
    );
  });
  it('reports account scope changes rather than deleting silently', async () => {
    vi.mocked(deleteUserAndRecords).mockResolvedValue({
      status: 'scopeChanged',
    });
    expect((await submit()).init?.status).toBe(409);
  });
  it('returns an honest warning for incomplete storage cleanup', async () => {
    vi.mocked(deleteUserAndRecords).mockResolvedValue({
      status: 'deleted',
      filesPending: true,
    });
    expect((await submit()).data).toMatchObject({
      success: true,
      filesPending: true,
    });
  });
});
