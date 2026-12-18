import type { SelectCourse } from '~/db/schemas/courses';
import type { User } from '~/types';

export const canViewCourse = (
  course: Pick<SelectCourse, 'status' | 'createdBy'>,
  user: Pick<User, 'id' | 'isAdmin'> | null,
) =>
  course.status === 'published' ||
  (user !== null && (user.isAdmin || user.id === course.createdBy));
