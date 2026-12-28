import { BookOpen, Clock, Gamepad2, GraduationCap, Play } from 'lucide-react';
import type { QuizChoiceLimit } from '~/utils/quiz-session';

type QuizSetupProps = {
  mode: 'learning' | 'exam';
  choiceLimit: QuizChoiceLimit;
  timerEnabled: boolean;
  isStarting: boolean;
  onModeChange: (mode: 'learning' | 'exam') => void;
  onChoiceLimitChange: (limit: QuizChoiceLimit) => void;
  onTimerChange: (enabled: boolean) => void;
  onStart: () => void;
};

export const QuizSetup = ({
  mode,
  choiceLimit,
  timerEnabled,
  isStarting,
  onModeChange,
  onChoiceLimitChange,
  onTimerChange,
  onStart,
}: QuizSetupProps) => (
  <section className='mb-6 overflow-hidden rounded-3xl border border-[#d9ded0] bg-[#f7f9f2]'>
    <div className='flex items-center gap-3 bg-[#303f32] px-4 py-4 text-white sm:px-6'>
      <div className='grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15'>
        <Gamepad2 aria-hidden size={24} />
      </div>
      <div>
        <p className='text-xs font-bold tracking-widest text-[#cedfb9] uppercase'>
          Practice arena
        </p>
        <h3 className='text-xl font-bold'>Ready for a challenge?</h3>
      </div>
    </div>
    <div className='space-y-5 p-4 sm:p-6'>
      <fieldset disabled={isStarting}>
        <legend className='mb-2 text-sm font-bold text-[#303f32]'>
          Choose your mode
        </legend>
        <div className='grid grid-cols-2 gap-2 sm:gap-3'>
          {(
            [
              {
                value: 'learning',
                label: 'Learning',
                detail: 'Practice with instant feedback',
                Icon: BookOpen,
              },
              {
                value: 'exam',
                label: 'Exam',
                detail: 'Test yourself without hints',
                Icon: GraduationCap,
              },
            ] as const
          ).map(({ value, label, detail, Icon }) => (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-2 rounded-2xl border-2 p-3 transition-colors focus-within:ring-2 focus-within:ring-[#5A5A40] sm:gap-3 sm:p-4 ${mode === value ? 'border-[#5A5A40] bg-white' : 'border-transparent bg-white/65 hover:border-[#c5cbbd]'}`}
            >
              <input
                type='radio'
                name='quiz-mode'
                className='mt-1 accent-[#5A5A40]'
                checked={mode === value}
                onChange={() => onModeChange(value)}
              />
              <Icon
                size={20}
                aria-hidden
                className='mt-0.5 hidden shrink-0 text-[#5A5A40] sm:block'
              />
              <span>
                <span className='block text-sm font-bold text-[#303f32] sm:text-base'>
                  {label}
                </span>
                <span className='mt-1 block text-xs text-[#5e655a]'>
                  {detail}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'learning' && (
        <fieldset disabled={isStarting}>
          <legend className='mb-2 text-sm font-bold text-[#303f32]'>
            Answer choices
          </legend>
          <div className='grid grid-cols-2 gap-3'>
            {(
              [
                {
                  value: 'all',
                  label: 'All choices',
                  detail: 'Original options',
                },
                {
                  value: 'two',
                  label: 'Two choices',
                  detail: '1 correct + 1 incorrect',
                },
              ] as const
            ).map(({ value, label, detail }) => (
              <label
                key={value}
                className={`flex cursor-pointer items-start gap-2 rounded-2xl border-2 p-3 transition-colors focus-within:ring-2 focus-within:ring-[#5A5A40] ${choiceLimit === value ? 'border-[#5A5A40] bg-white' : 'border-transparent bg-white/65 hover:border-[#c5cbbd]'}`}
              >
                <input
                  type='radio'
                  name='quiz-choice-limit'
                  className='mt-1 accent-[#5A5A40]'
                  checked={choiceLimit === value}
                  onChange={() => onChoiceLimitChange(value)}
                />
                <span>
                  <span className='block text-sm font-bold text-[#303f32]'>
                    {label}
                  </span>
                  <span className='mt-1 block text-xs text-[#5e655a]'>
                    {detail}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className='mt-2 text-xs text-[#5e655a]'>
            Applies to multiple-choice questions only.
          </p>
        </fieldset>
      )}
      <p className='text-xs text-[#5e655a]'>
        Open-text questions use a tappable word bank when possible, with the
        option to type.
      </p>
      <div className='flex flex-col gap-3 border-t border-[#d9ded0] pt-4 sm:flex-row sm:items-center sm:justify-between'>
        <label className='flex cursor-pointer items-center gap-2 text-sm font-medium text-[#303f32]'>
          <input
            type='checkbox'
            checked={timerEnabled}
            disabled={isStarting}
            onChange={(event) => onTimerChange(event.target.checked)}
            className='size-4 accent-[#5A5A40]'
          />
          <Clock size={17} aria-hidden />
          <span>
            30-second timer{' '}
            <span className='font-normal text-[#5e655a]'>(optional)</span>
          </span>
        </label>
        <button
          type='button'
          onClick={onStart}
          disabled={isStarting}
          className='inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#303f32] px-6 py-3 font-bold text-white shadow-[0_4px_0_#1c2a20] transition-colors hover:bg-[#425741] disabled:opacity-50'
        >
          <Play size={18} aria-hidden fill='currentColor' />
          {isStarting ? 'Preparing quiz…' : 'Start quiz'}
        </button>
      </div>
    </div>
  </section>
);
