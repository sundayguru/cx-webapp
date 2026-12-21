import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DeleteUserModal } from './DeleteUserModal';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
const user = {
  firstName: 'Target',
  lastName: 'User',
  email: 'target@example.test',
  ownedCourses: 3,
};

describe('DeleteUserModal', () => {
  it('explains the irreversible impact, and requires the exact account email', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <DeleteUserModal
        user={user}
        busy={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText(/This user owns 3 courses/)).toBeTruthy();
    const confirm = screen.getByRole('button', {
      name: 'Delete permanently',
    }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(
      screen.getByLabelText("Type the user's email to confirm"),
      { target: { value: 'incorrect' } },
    );
    expect(confirm.disabled).toBe(true);
    fireEvent.change(
      screen.getByLabelText("Type the user's email to confirm"),
      { target: { value: user.email } },
    );
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(user.email);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
  it('disables destructive and cancel controls while deleting', () => {
    render(
      <DeleteUserModal
        user={user}
        busy
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(
      (screen.getByRole('button', { name: 'Deleting…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
