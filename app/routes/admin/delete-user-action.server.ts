import { data } from 'react-router';
import type { DeleteUserResult } from '~/db/delete-user';

type AdminActor = { id: string; isAdmin: boolean; isBanned?: boolean };
type DeleteRecords = (
  actorId: string,
  targetId: string,
  confirmation: string,
  expectedCourses: number,
) => Promise<DeleteUserResult>;

export const handleDeleteUserAction = async (
  request: Request,
  user: AdminActor | null,
  formData: FormData,
  deleteRecords: DeleteRecords,
) => {
  if (!user || !user.isAdmin || user.isBanned) {
    return data({ error: 'Unauthorized' }, { status: 401 });
  }
  if (request.method !== 'POST') {
    return data({ error: 'Method not allowed' }, { status: 405 });
  }
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) {
    return data({ error: 'Invalid request origin' }, { status: 403 });
  }
  const targetUserId = formData.get('userId');
  if (typeof targetUserId !== 'string' || !targetUserId) {
    return data({ error: 'User ID is required' }, { status: 400 });
  }
  if (targetUserId === user.id) {
    return data(
      { error: 'You cannot delete your own account.' },
      { status: 403 },
    );
  }
  const confirmation = formData.get('confirmation');
  const rawCount = formData.get('ownedCourses');
  const expectedCourses =
    typeof rawCount === 'string' && /^\d+$/.test(rawCount)
      ? Number(rawCount)
      : -1;
  if (
    typeof confirmation !== 'string' ||
    !confirmation ||
    !Number.isSafeInteger(expectedCourses) ||
    expectedCourses < 0
  ) {
    return data(
      {
        error: 'Confirm the account email and course count before deleting.',
      },
      { status: 400 },
    );
  }
  try {
    const result = await deleteRecords(
      user.id,
      targetUserId,
      confirmation,
      expectedCourses,
    );
    if (result.status === 'notFound') {
      return data({ error: 'This account no longer exists.' }, { status: 404 });
    }
    if (result.status === 'self') {
      return data(
        { error: 'You cannot delete your own account.' },
        { status: 403 },
      );
    }
    if (result.status === 'confirmationMismatch') {
      return data(
        { error: 'The confirmation email does not match this account.' },
        { status: 400 },
      );
    }
    if (result.status !== 'deleted') {
      return data(
        {
          error:
            'The account details changed. Refresh the list and review the warning again.',
        },
        { status: 409 },
      );
    }
    return data({
      success: true,
      deletedUserId: targetUserId,
      filesPending: result.filesPending,
      message: result.filesPending
        ? 'Account deleted, but some stored files could not be removed. Contact support for cleanup.'
        : 'User and associated records permanently deleted.',
    });
  } catch (error) {
    console.error('Unable to delete account', error);
    return data(
      { error: 'Unable to delete the account. Please try again.' },
      { status: 500 },
    );
  }
};
