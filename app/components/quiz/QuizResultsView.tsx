import { motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { SelectQuiz } from '~/db/schemas/quizzes';
import {
  getQuizDisplayAnswer,
  getQuizRunStats,
  getQuizChoiceOptions,
  type QuizChoiceLimit,
  isQuizAnswerCorrect,
} from '~/utils/quiz-session';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

type QuizResultsViewProps = {
  quizzes: SelectQuiz[];
  userAnswers: (string | null)[];
  mode: 'learning' | 'exam';
  choiceLimit: QuizChoiceLimit;
  attemptSeed: string;
  onClose: () => void;
  onRetry: () => void;
  isStarting?: boolean;
  saveState?: 'saving' | 'saved' | 'failed';
  onSaveAgain?: () => void;
};

export const QuizResultsView = ({
  quizzes,
  userAnswers,
  mode,
  choiceLimit,
  attemptSeed,
  onClose,
  onRetry,
  isStarting = false,
  saveState = 'saved',
  onSaveAgain,
}: QuizResultsViewProps) => {
  const reducedMotion = useReducedMotion();
  const stats = getQuizRunStats(quizzes, userAnswers, quizzes.length);
  const resultRows = quizzes.map((quiz, index) => {
    const userAnswer = userAnswers[index];
    const isCorrect = isQuizAnswerCorrect(quiz, userAnswer);

    return {
      quiz,
      userAnswer,
      isCorrect,
    };
  });

  const correctAnswers = stats.correctCount;
  const score =
    quizzes.length > 0 ? (correctAnswers / quizzes.length) * 100 : 0;

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-[#162b22]/75 p-0 backdrop-blur-md md:p-4'>
      <motion.div
        role='dialog'
        aria-modal='true'
        aria-label='Quiz results'
        initial={reducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.25 }}
        className='flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl md:h-auto md:max-h-[90vh] md:rounded-[32px]'
      >
        <header className='shrink-0 bg-[#303f32] px-4 py-5 text-white sm:px-8 sm:py-6'>
          <div className='flex items-center gap-4'>
            <motion.div
              initial={reducedMotion ? false : { scale: 0.5, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{
                type: 'spring',
                stiffness: 200,
                damping: 14,
                duration: reducedMotion ? 0 : undefined,
              }}
              className='grid size-16 shrink-0 place-items-center rounded-3xl bg-[#e2f4be] text-[#303f32]'
            >
              <Trophy size={34} aria-hidden />
            </motion.div>
            <div>
              <p className='text-xs font-bold tracking-widest text-[#c5dcad] uppercase'>
                {mode === 'learning' ? 'Challenge complete' : 'Exam complete'}
              </p>
              <h2 className='mt-1 text-3xl font-extrabold tabular-nums'>
                {Math.round(score)}%{' '}
                <span className='text-lg font-medium text-[#e2f1d8]'>
                  accuracy
                </span>
              </h2>
              <p className='mt-1 text-sm text-[#e2f1d8]'>
                {correctAnswers} of {quizzes.length} correct
              </p>
            </div>
          </div>
          {mode === 'learning' && (
            <div className='mt-4 grid grid-cols-2 gap-3'>
              <div className='flex items-center gap-2 rounded-2xl bg-white/10 p-3'>
                <Sparkles size={22} aria-hidden className='text-[#e2f4be]' />
                <div>
                  <p className='text-xs text-[#e2f1d8]'>Session points</p>
                  <p className='text-xl font-extrabold'>{stats.points}</p>
                </div>
              </div>
              <div className='flex items-center gap-2 rounded-2xl bg-white/10 p-3'>
                <Flame size={22} aria-hidden className='text-[#ffca80]' />
                <div>
                  <p className='text-xs text-[#e2f1d8]'>Best streak</p>
                  <p className='text-xl font-extrabold'>{stats.bestStreak}</p>
                </div>
              </div>
            </div>
          )}
        </header>

        <div className='flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-8 md:py-6'>
          <h3 className='px-1 text-lg font-bold text-[#303f32]'>
            Review your answers
          </h3>
          {resultRows.map(({ quiz, userAnswer, isCorrect }, index) => {
            const options = getQuizChoiceOptions(
              quiz,
              mode,
              choiceLimit,
              attemptSeed,
            );

            return (
              <article
                key={quiz.id}
                className='rounded-[24px] border border-black/5 bg-white p-4 shadow-sm md:rounded-[28px] md:p-6'
              >
                <div className='mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4'>
                  <div>
                    <p className='text-xs font-bold tracking-wide text-black/35 uppercase'>
                      Question {index + 1}
                    </p>
                    <div className='mt-2 min-w-0 text-lg font-semibold break-words text-[#1a1a1a] [&_.katex-display]:overflow-x-auto [&_a]:underline [&_img]:max-h-64 [&_img]:max-w-full [&_img]:object-contain'>
                      <Markdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {quiz.question}
                      </Markdown>
                    </div>
                  </div>
                  <span
                    className={[
                      'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase',
                      isCorrect
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700',
                    ].join(' ')}
                  >
                    {isCorrect ? (
                      <CheckCircle size={14} />
                    ) : (
                      <XCircle size={14} />
                    )}
                    {isCorrect ? 'Correct' : 'Needs Review'}
                  </span>
                </div>

                {quiz.questionType === 'choice' && options.length > 0 ? (
                  <div className='space-y-2'>
                    {options.map((option, optionIndex) => {
                      const isCorrectOption =
                        option === getQuizDisplayAnswer(quiz);
                      const isSelected = userAnswer === option;

                      return (
                        <div
                          key={`${quiz.id}-${optionIndex}`}
                          className={[
                            'rounded-2xl border px-4 py-3 text-sm',
                            isCorrectOption
                              ? 'border-green-300 bg-green-50 text-green-900'
                              : isSelected
                                ? 'border-red-200 bg-red-50 text-red-900'
                                : 'border-black/10 bg-[#faf9f4] text-black/65',
                          ].join(' ')}
                        >
                          <Markdown
                            remarkPlugins={[remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                          >
                            {option}
                          </Markdown>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <div className='mt-5 grid gap-3 md:grid-cols-2'>
                  <div className='rounded-2xl border border-black/10 bg-[#faf9f4] p-4'>
                    <p className='text-xs font-bold tracking-wide text-black/35 uppercase'>
                      Your Answer
                    </p>
                    <div className='mt-2 text-sm leading-6 text-[#1a1a1a]'>
                      <Markdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {userAnswer?.trim()
                          ? userAnswer
                          : 'No answer submitted'}
                      </Markdown>
                    </div>
                  </div>
                  <div className='rounded-2xl border border-green-200 bg-green-50 p-4'>
                    <p className='text-xs font-bold tracking-wide text-green-700 uppercase'>
                      Correct Answer
                    </p>
                    <div className='mt-2 text-sm leading-6 text-green-950'>
                      <Markdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {getQuizDisplayAnswer(quiz)}
                      </Markdown>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className='border-t border-black/5 bg-white px-4 py-4 md:px-8 md:py-5'>
          <p
            role='status'
            className='mb-3 text-xs leading-relaxed text-black/60'
          >
            {saveState === 'saving'
              ? 'Saving your result…'
              : saveState === 'failed'
                ? 'Your result could not be saved. Save it again before starting a fresh session.'
                : 'Result saved. Start another session with the same mode and settings.'}
          </p>
          <div className='flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between'>
            <button
              onClick={onClose}
              disabled={isStarting || saveState === 'saving'}
              className='w-full rounded-2xl border border-black/10 px-5 py-3 text-sm font-medium text-black/60 transition-all hover:bg-black/5 disabled:opacity-50 sm:w-auto'
            >
              Close
            </button>
            {saveState === 'failed' && onSaveAgain && (
              <button
                type='button'
                onClick={onSaveAgain}
                className='rounded-2xl border border-[#303f32]/30 px-5 py-3 text-sm font-bold text-[#303f32]'
              >
                Save result again
              </button>
            )}
            <button
              type='button'
              onClick={onRetry}
              disabled={saveState !== 'saved' || isStarting}
              className='inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#303f32] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#425741] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto'
            >
              <RotateCcw size={16} />
              {isStarting ? 'Starting…' : 'Start another session'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
