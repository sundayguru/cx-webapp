import { useEffect, useRef, useState } from 'react';
import { useFetcher } from 'react-router';
import { useToast } from '~/utils/useToast';
import type { action } from '~/routes/api/courses/$id.modules.$moduleId.title';

type ModuleTitleEditorProps = {
  courseId: string;
  moduleId: string;
  title: string;
  onClose: () => void;
};

export const ModuleTitleEditor = ({
  courseId,
  moduleId,
  title,
  onClose,
}: ModuleTitleEditorProps) => {
  const fetcher = useFetcher<typeof action>();
  const [value, setValue] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);
  const handled = useRef(false);
  const { showToast } = useToast();
  const isSaving = fetcher.state !== 'idle';
  const error =
    fetcher.data && 'error' in fetcher.data ? fetcher.data.error : null;

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    if (
      fetcher.state === 'idle' &&
      fetcher.data &&
      'success' in fetcher.data &&
      fetcher.data.success &&
      !handled.current
    ) {
      handled.current = true;
      showToast({ tone: 'success', message: 'Module title updated' });
      onClose();
    }
  }, [fetcher.state, fetcher.data, showToast, onClose]);

  return (
    <fetcher.Form
      method='post'
      action={`/api/courses/${courseId}/modules/${moduleId}/title`}
      className='mt-2 space-y-3'
    >
      <label
        htmlFor={`module-title-${moduleId}`}
        className='block text-xs font-semibold text-black/60'
      >
        Module title
      </label>
      <input
        ref={inputRef}
        id={`module-title-${moduleId}`}
        name='title'
        value={value}
        onChange={(event) => setValue(event.target.value)}
        required
        maxLength={255}
        disabled={isSaving}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `module-title-error-${moduleId}` : undefined}
        className='w-full min-w-0 rounded-xl border border-black/15 bg-white px-3 py-2.5 text-base font-medium text-[#1a1a1a] outline-none focus:border-[#5A5A40] focus:ring-2 focus:ring-[#5A5A40]/20 disabled:opacity-70'
      />
      {error && (
        <p
          id={`module-title-error-${moduleId}`}
          role='alert'
          className='text-sm text-red-600'
        >
          {error}
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        <button
          type='submit'
          disabled={isSaving || !value.trim() || value.trim() === title}
          className='min-h-11 rounded-xl bg-[#5A5A40] px-4 py-2 text-sm font-bold text-white hover:bg-[#4a4a35] disabled:opacity-50'
        >
          {isSaving ? 'Saving…' : 'Save title'}
        </button>
        <button
          type='button'
          onClick={onClose}
          disabled={isSaving}
          className='min-h-11 rounded-xl border border-black/10 px-4 py-2 text-sm font-medium text-black/70 hover:bg-black/5 disabled:opacity-50'
        >
          Cancel
        </button>
      </div>
    </fetcher.Form>
  );
};
