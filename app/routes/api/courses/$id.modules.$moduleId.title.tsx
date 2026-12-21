import { type ActionFunctionArgs, data } from 'react-router';
import { updateModuleTitle } from '~/db/courses';
import { getUserFromRequest } from '~/utils/session.server';
import { logError } from '~/utils/logger';

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const user = await getUserFromRequest(request);
  if (!user) {
    return data({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.isAdmin !== true) {
    return data(
      { error: 'Only administrators can edit module titles' },
      { status: 403 },
    );
  }
  if (request.method !== 'POST') {
    return data({ error: 'Method not allowed' }, { status: 405 });
  }

  const { id, moduleId } = params;
  if (!id || !moduleId) {
    return data(
      { error: 'Course and module IDs are required' },
      { status: 400 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const value = formData?.get('title');
  const title = typeof value === 'string' ? value.trim() : '';

  if (!title || title.length > 255) {
    return data(
      { error: 'Enter a module title between 1 and 255 characters' },
      { status: 400 },
    );
  }

  try {
    const updated = await updateModuleTitle(id, moduleId, title);
    if (!updated) {
      return data(
        { error: 'Module not found in this course' },
        { status: 404 },
      );
    }

    return data({ success: true, title: updated.title });
  } catch (error) {
    logError(error, 'Error updating module title');
    return data(
      { error: 'Failed to update module title. Please try again.' },
      { status: 500 },
    );
  }
};
