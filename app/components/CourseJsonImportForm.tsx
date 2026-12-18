import { useRef, useState, type FormEvent } from 'react';
import {
  COURSE_IMPORT_EXAMPLE,
  COURSE_IMPORT_LIMITS,
  MAX_COURSE_IMPORT_BYTES,
} from '~/utils/course-import';

const example = JSON.stringify(COURSE_IMPORT_EXAMPLE, null, 2);
const maxMiB = MAX_COURSE_IMPORT_BYTES / (1024 * 1024);
const sizeError = `The JSON must be no larger than ${maxMiB} MiB.`;

export const CourseJsonImportForm = ({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (payload: string) => void;
  isSubmitting: boolean;
}) => {
  const [payload, setPayload] = useState('');
  const [error, setError] = useState('');
  const [fileStatus, setFileStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [isReading, setIsReading] = useState(false);
  const exampleRef = useRef<HTMLTextAreaElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || isReading) {
      return;
    }
    if (!payload.trim()) {
      setError('Paste course JSON or choose a .json file.');
      return;
    }
    if (
      new TextEncoder().encode(payload).byteLength > MAX_COURSE_IMPORT_BYTES
    ) {
      setError(sizeError);
      return;
    }
    try {
      JSON.parse(payload);
    } catch {
      setError(
        'This is not valid JSON. Check for missing quotes, brackets, or commas.',
      );
      return;
    }
    setError('');
    onSubmit(payload);
  };

  const loadFile = async (file?: File) => {
    if (!file) {
      return;
    }
    setError('');
    setFileStatus('');
    if (!/\.json$/i.test(file.name)) {
      setError('Choose a file ending in .json.');
      return;
    }
    if (file.size > MAX_COURSE_IMPORT_BYTES) {
      setError(sizeError);
      return;
    }
    setIsReading(true);
    try {
      setPayload((await file.text()).replace(/^\uFEFF/, ''));
      setFileStatus(`Loaded ${file.name} into the editor.`);
    } catch {
      setError('Could not read the file. Try pasting the JSON instead.');
    } finally {
      setIsReading(false);
    }
  };

  const copyExample = async () => {
    try {
      await navigator.clipboard.writeText(example);
      setCopyStatus('Example copied.');
    } catch {
      exampleRef.current?.focus();
      exampleRef.current?.select();
      setCopyStatus(
        'Example selected. Copy it using your keyboard or device controls.',
      );
    }
  };

  return (
    <form
      onSubmit={submit}
      className='space-y-6'
      aria-busy={isSubmitting || isReading}
    >
      <div>
        <h2 className='font-serif text-2xl text-[#1a1a1a]'>
          Import a course from JSON
        </h2>
        <p className='mt-2 text-sm text-black/65'>
          Create a pending course with its modules, units, and quiz questions.
          Modules and units keep their order in your JSON. This method does not
          upload a cover or PDF.
        </p>
      </div>
      <fieldset
        disabled={isSubmitting || isReading}
        className='min-w-0 space-y-4'
      >
        <div>
          <label
            htmlFor='course-json-file'
            className='mb-2 block text-sm font-semibold'
          >
            Choose a JSON file (optional)
          </label>
          <input
            id='course-json-file'
            type='file'
            accept='.json,application/json'
            className='block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-[#5A5A40]/10 file:px-3 file:py-2 file:font-semibold'
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = '';
              void loadFile(file);
            }}
          />
          <p role='status' className='mt-1 text-sm text-black/65'>
            {isReading ? 'Reading file…' : fileStatus}
          </p>
        </div>
        <div>
          <label
            htmlFor='course-json-payload'
            className='mb-2 block text-sm font-semibold'
          >
            Course JSON
          </label>
          <p id='course-json-hint' className='mb-2 text-sm text-black/65'>
            Paste JSON here or edit the contents of your file. Maximum {maxMiB}{' '}
            MiB and {COURSE_IMPORT_LIMITS.questions.toLocaleString('en-US')}{' '}
            quiz questions per course.
          </p>
          <textarea
            id='course-json-payload'
            rows={12}
            spellCheck={false}
            aria-describedby={
              error ? 'course-json-hint course-json-error' : 'course-json-hint'
            }
            aria-invalid={Boolean(error)}
            value={payload}
            onChange={(event) => {
              setPayload(event.target.value);
              setError('');
              setFileStatus('');
            }}
            placeholder='{ "course": { ... }, "modules": [ ... ] }'
            className='block w-full rounded-2xl border border-black/15 bg-slate-50 p-4 font-mono text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-[#5A5A40]'
          />
          {error && (
            <p
              id='course-json-error'
              role='alert'
              className='mt-2 text-sm text-red-700'
            >
              {error}
            </p>
          )}
        </div>
        <button
          type='submit'
          className='rounded-xl bg-[#5A5A40] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60'
        >
          {isSubmitting ? 'Importing course…' : 'Import course'}
        </button>
      </fieldset>
      <section
        aria-labelledby='course-json-example-title'
        className='min-w-0 rounded-2xl border border-black/10 bg-slate-50 p-4 md:p-5'
      >
        <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
          <h3 id='course-json-example-title' className='text-sm font-bold'>
            Example JSON
          </h3>
          <button
            type='button'
            onClick={() => void copyExample()}
            className='rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm font-semibold'
          >
            Copy example
          </button>
        </div>
        <p className='mb-3 text-sm text-black/65'>
          Use <code>schoolName</code> for the school and{' '}
          <code>authorNames</code> for a list of authors. For one author, you
          can use <code>authorName</code> instead. The importer links existing
          records by name and creates any that are missing. These fields are
          optional.
        </p>
        <p className='mb-3 text-sm text-black/65'>
          Add optional <code>audioScript</code> text to each unit to save its
          narration for audio or video production. Importing does not generate
          media.
        </p>
        <textarea
          ref={exampleRef}
          aria-label='Example course JSON'
          readOnly
          spellCheck={false}
          rows={14}
          value={example}
          className='block w-full resize-y rounded-xl border border-slate-700 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100'
        />
        <p role='status' className='mt-1 text-sm text-black/65'>
          {copyStatus}
        </p>
      </section>
    </form>
  );
};
