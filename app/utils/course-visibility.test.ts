import { describe, expect, it } from 'vitest';
import { canViewCourse } from './course-visibility';

describe('pending course visibility', () => {
  const draft = { status: 'pending', createdBy: 'creator' };
  const creator = { id: 'creator', isAdmin: false };
  const member = { id: 'member', isAdmin: false };
  const admin = { id: 'admin', isAdmin: true };

  it('lets creators and admins review a draft', () => {
    expect(canViewCourse(draft, creator)).toBe(true);
    expect(canViewCourse(draft, admin)).toBe(true);
  });

  it('hides drafts from other members and visitors', () => {
    expect(canViewCourse(draft, member)).toBe(false);
    expect(canViewCourse(draft, null)).toBe(false);
  });

  it('does not restrict published courses', () => {
    expect(canViewCourse({ ...draft, status: 'published' }, member)).toBe(true);
  });
});
