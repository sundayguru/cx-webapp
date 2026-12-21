import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

type DeleteUserModalProps = {
  user: {
    firstName: string;
    lastName: string;
    email: string;
    ownedCourses: number;
  };
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (confirmation: string) => void;
};

export const DeleteUserModal = ({
  user,
  busy,
  error,
  onCancel,
  onConfirm,
}: DeleteUserModalProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby='delete-user-title'
      aria-describedby='delete-user-description'
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onCancel();
        }
      }}
      className='m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl bg-white p-6 text-[#1a1a1a] shadow-2xl backdrop:bg-black/60 sm:p-8'
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && confirmation === user.email) {
            onConfirm(confirmation);
          }
        }}
      >
        <div className='mb-4 flex items-center gap-3'>
          <div className='rounded-xl bg-red-100 p-3 text-red-700'>
            <AlertTriangle size={24} />
          </div>
          <h2 id='delete-user-title' className='font-serif text-2xl'>
            Permanently delete user?
          </h2>
        </div>
        <p className='font-semibold break-words'>
          {user.firstName} {user.lastName} ({user.email})
        </p>
        <div
          id='delete-user-description'
          className='mt-3 space-y-3 text-sm leading-6 text-black/65'
        >
          <p>
            This will permanently delete their account, profile, login sessions,
            enrollments, quiz history, bookmarks, chat history, notifications
            and community activity. It cannot be undone.
          </p>
          {user.ownedCourses > 0 && (
            <p className='rounded-xl bg-red-50 p-3 font-semibold text-red-800'>
              This user owns {user.ownedCourses} course
              {user.ownedCourses === 1 ? '' : 's'}. These courses, learning
              materials and other students&apos; progress in them will also be
              deleted.
            </p>
          )}
          <p>
            Shared schools and author listings are retained, but their creator
            reference is removed.
          </p>
        </div>
        <label
          className='mt-5 block text-sm font-medium'
          htmlFor='delete-user-email'
        >
          Type the user&apos;s email to confirm
        </label>
        <input
          id='delete-user-email'
          type='text'
          autoComplete='off'
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          disabled={busy}
          className='mt-2 w-full rounded-xl border border-black/15 px-3 py-3 outline-none focus:border-red-600'
        />
        {error && (
          <p role='alert' className='mt-3 text-sm text-red-700'>
            {error}
          </p>
        )}
        <div className='mt-6 flex flex-wrap justify-end gap-3'>
          <button
            type='button'
            disabled={busy}
            onClick={onCancel}
            className='rounded-xl border border-black/10 px-4 py-3 text-sm font-semibold disabled:opacity-50'
          >
            Cancel
          </button>
          <button
            type='submit'
            disabled={busy || confirmation !== user.email}
            className='rounded-xl bg-red-700 px-4 py-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50'
          >
            {busy ? 'Deleting…' : 'Delete permanently'}
          </button>
        </div>
      </form>
    </dialog>
  );
};
