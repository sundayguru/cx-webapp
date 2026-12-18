import type { Route } from './+types/create';
import { data, useFetcher, useLoaderData } from 'react-router';
import { parseSchoolLevel } from '~/utils/school-level';
import { getUserFromRequest } from '~/utils/session.server';
import { createCourse, getCourseByCode, setCourseAuthors } from '~/db/courses';
import { importCourse } from '~/db/course-import.server';
import { CourseImportError, parseCourseImport } from '~/utils/course-import';
import { createSchool } from '~/db/schools';
import { createAuthor } from '~/db/authors';
import { uploadToR2, generateContentKey } from '~/utils/r2.server';
import {
  CourseCreationForm,
  type CourseFormAuthor,
  type CourseFormData,
} from '~/components/CourseCreationForm';
import { motion } from 'motion/react';
import { PlusCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CourseJsonImportForm } from '~/components/CourseJsonImportForm';
import { v4 as uuidv4 } from 'uuid';

export const loader = async ({ request }: Route.LoaderArgs) => ({
  canImportJson: (await getUserFromRequest(request))?.isAdmin === true,
});

export const action = async ({ request }: Route.ActionArgs) => {
  const user = await getUserFromRequest(request);
  if (!user) {
    return data({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    if (formData.get('intent') === 'import-json') {
      if (!user.isAdmin) {
        return data(
          { error: 'Only admins can import courses from JSON.' },
          { status: 403 },
        );
      }

      const origin = request.headers.get('Origin');
      if (origin && origin !== new URL(request.url).origin) {
        return data(
          { error: 'Import from the CourseXQuiz create page.' },
          { status: 403 },
        );
      }

      const rawPayload = formData.get('payload');
      if (
        typeof rawPayload !== 'string' ||
        formData.getAll('payload').length !== 1
      ) {
        return data(
          { error: 'Provide one course JSON payload.' },
          { status: 400 },
        );
      }

      try {
        const courseId = await importCourse(
          parseCourseImport(rawPayload),
          user.id,
        );
        return data({ courseId });
      } catch (error) {
        if (error instanceof CourseImportError) {
          return data({ error: error.message }, { status: error.status });
        }
        // The database constraint also covers two concurrent imports of the same code.
        const cause = error instanceof Error ? error.cause : undefined;
        if (
          [error, cause].some(
            (value) =>
              value instanceof Error &&
              value.message.includes('UNIQUE constraint failed: courses.code'),
          )
        ) {
          return data(
            { error: 'A course with this code already exists.' },
            { status: 409 },
          );
        }
        console.error('Course JSON import failed:', error);
        return data(
          { error: 'Import failed. No course records were saved.' },
          { status: 500 },
        );
      }
    }

    const courseDataStr = formData.get('courseData');
    if (!courseDataStr) {
      return data({ error: 'Missing course data' }, { status: 400 });
    }

    const courseData = JSON.parse(courseDataStr as string) as CourseFormData;
    let schoolLevel: ReturnType<typeof parseSchoolLevel>;
    try {
      schoolLevel = parseSchoolLevel(courseData.schoolLevel);
    } catch (error) {
      return data({ error: (error as Error).message }, { status: 400 });
    }
    const file = formData.get('file') as File | null;
    const thumbnail = formData.get('thumbnail') as File | null;

    if (
      !courseData.title ||
      !courseData.code ||
      !courseData.description ||
      !courseData.schoolId ||
      courseData.authors.length === 0
    ) {
      return data({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!file || file.type !== 'application/pdf') {
      return data({ error: 'A valid PDF file is required' }, { status: 400 });
    }

    // Check if course code already exists
    const existingCourse = await getCourseByCode(courseData.code);
    if (existingCourse) {
      return data(
        { error: 'A course with this code already exists' },
        { status: 400 },
      );
    }

    // Handle school creation if needed
    let finalSchoolId = courseData.schoolId;
    if (courseData.isNewSchool) {
      const newSchool = await createSchool(courseData.schoolId, user.id);
      if (!newSchool) {
        return data({ error: 'Failed to create new school' }, { status: 500 });
      }
      finalSchoolId = newSchool.id;
    }

    const resolvedAuthors: CourseFormAuthor[] = [];
    for (const author of courseData.authors) {
      if (author.isNew) {
        const newAuthor = await createAuthor(author.name, user.id);
        if (!newAuthor) {
          return data(
            { error: 'Failed to create new author' },
            { status: 500 },
          );
        }
        resolvedAuthors.push({
          id: newAuthor.id,
          name: newAuthor.name,
        });
      } else {
        resolvedAuthors.push(author);
      }
    }

    const finalAuthorIds = resolvedAuthors.map((author) => author.id);
    const primaryAuthorId = finalAuthorIds[0];

    // Upload content to R2
    const uploadId = uuidv4();
    const contentKey = generateContentKey(uploadId, file.name);
    const fileBuffer = await file.arrayBuffer();
    const uploadResult = await uploadToR2(contentKey, fileBuffer, file.type);

    if (!uploadResult) {
      return data(
        { error: 'Failed to upload course content' },
        { status: 500 },
      );
    }

    // Upload thumbnail if provided
    let finalThumbnailKey = null;
    if (thumbnail && thumbnail.size > 0) {
      const thumbKey = `thumbnails/${uploadId}-${thumbnail.name}`;
      const thumbBuffer = await thumbnail.arrayBuffer();
      const thumbResult = await uploadToR2(
        thumbKey,
        thumbBuffer,
        thumbnail.type,
      );
      if (thumbResult) {
        finalThumbnailKey = thumbResult.key;
      }
    }

    const course = await createCourse({
      title: courseData.title,
      code: courseData.code,
      description: courseData.description,
      schoolId: finalSchoolId,
      authorId: primaryAuthorId,
      thumbnailKey: finalThumbnailKey,
      level: courseData.level || 'Beginner',
      schoolLevel,
      category: courseData.category || 'General',
      status: 'pending',
      createdBy: user.id,
      contentKey: uploadResult.key,
      contentType: file.type,
      contentSize: uploadResult.size,
    });

    if (!course) {
      return data(
        { error: 'Failed to create course in database' },
        { status: 500 },
      );
    }

    const authorsAssigned = await setCourseAuthors(course.id, finalAuthorIds);
    if (!authorsAssigned) {
      return data(
        { error: 'Failed to assign course authors' },
        { status: 500 },
      );
    }

    return data({ courseId: course.id });
  } catch (dbError: unknown) {
    console.error('Fatal error in course creation action:', dbError);
    const message =
      dbError instanceof Error ? dbError.message : 'Unknown database error';
    return data(
      { error: `Failed to save course: ${message}` },
      { status: 500 },
    );
  }
};

export default function CreateCoursePage() {
  const { canImportJson } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const [method, setMethod] = useState<'pdf' | 'json'>('pdf');
  const [submittedMethod, setSubmittedMethod] = useState<'pdf' | 'json'>('pdf');
  const isSubmitting = fetcher.state !== 'idle';
  const submitError =
    submittedMethod === method && fetcher.data && 'error' in fetcher.data
      ? fetcher.data.error
      : null;

  useEffect(() => {
    if (fetcher.data && 'courseId' in fetcher.data) {
      window.location.href = `/courses/${fetcher.data.courseId}`;
    }
  }, [fetcher.data]);

  const handleSubmit = async (
    formDataBase: CourseFormData,
    file?: File,
    thumbnail?: File,
  ) => {
    if (!file) {
      return;
    }

    const form = new FormData();
    form.append('courseData', JSON.stringify(formDataBase));
    form.append('file', file);
    if (thumbnail) {
      form.append('thumbnail', thumbnail);
    }

    setSubmittedMethod('pdf');
    fetcher.submit(form, { method: 'POST', encType: 'multipart/form-data' });
  };

  const handleJsonSubmit = (payload: string) => {
    if (!canImportJson || isSubmitting) {
      return;
    }
    const form = new FormData();
    form.set('intent', 'import-json');
    form.set('payload', payload);
    setSubmittedMethod('json');
    fetcher.submit(form, {
      method: 'POST',
      encType: 'application/x-www-form-urlencoded',
    });
  };

  return (
    <div className='mx-auto max-w-4xl px-4'>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className='rounded-[48px] border border-black/5 bg-white p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)] md:p-16'
      >
        <div className='mb-12 flex flex-col gap-8 md:flex-row md:items-center'>
          <div className='flex h-20 w-20 items-center justify-center rounded-[28px] bg-[#5A5A40] shadow-xl shadow-[#5A5A40]/30'>
            <PlusCircle className='text-white' size={36} />
          </div>
          <div>
            <h1 className='mb-2 font-serif text-5xl text-[#1a1a1a]'>
              Submit New Course
            </h1>
            <p className='font-serif text-lg text-black/40 italic'>
              Contribute to the collective academic knowledge base.
            </p>
          </div>
        </div>

        {canImportJson && (
          <fieldset
            disabled={isSubmitting}
            className='mb-8 flex flex-wrap gap-2'
          >
            <legend className='mb-2 text-sm font-semibold text-black/70'>
              Creation method
            </legend>
            {(['pdf', 'json'] as const).map((value) => (
              <button
                key={value}
                type='button'
                aria-pressed={method === value}
                onClick={() => setMethod(value)}
                className={`rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-60 ${
                  method === value
                    ? 'border-[#5A5A40] bg-[#5A5A40] text-white'
                    : 'border-black/15 bg-white text-[#343427]'
                }`}
              >
                {value === 'pdf' ? 'Upload PDF' : 'Import JSON'}
              </button>
            ))}
          </fieldset>
        )}

        {submitError && (
          <motion.div
            role='alert'
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className='mb-8 rounded-2xl border border-red-200 bg-red-50 p-6 shadow-sm'
          >
            <p className='flex items-center gap-2 text-sm font-bold text-red-600'>
              <X size={18} />
              {submitError}
            </p>
          </motion.div>
        )}

        {canImportJson && method === 'json' ? (
          <CourseJsonImportForm
            onSubmit={handleJsonSubmit}
            isSubmitting={isSubmitting}
          />
        ) : (
          <CourseCreationForm
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
            submitError={submitError}
          />
        )}
      </motion.div>
    </div>
  );
}
