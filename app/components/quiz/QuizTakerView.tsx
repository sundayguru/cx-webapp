import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle,
  ChevronRight,
  Clock,
  Flame,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { SelectQuiz } from '~/db/schemas/quizzes';
import {
  getQuizChoiceOptions,
  getQuizDisplayAnswer,
  getQuizRunStats,
  isQuizAnswerCorrect,
  type QuizChoiceLimit,
} from '~/utils/quiz-session';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import * as analytics from '~/utils/analytics';
import { getQuizWordBank } from '~/utils/quiz-word-bank';
import { QuizWordBank } from './QuizWordBank';

type QuizTakerViewProps = {
  quizzes: SelectQuiz[];
  relatedQuizzes?: SelectQuiz[];
  mode: 'learning' | 'exam';
  choiceLimit: QuizChoiceLimit;
  attemptSeed: string;
  timerEnabled: boolean;
  currentIndex: number;
  userAnswers: (string | null)[];
  onAnswer: (answer: string) => void;
  onNext: () => void;
  onFinish: () => void;
  onClose: () => void;
};

const QUESTION_TIMER_SECONDS = 30;

export const QuizTakerView = ({
  quizzes,
  relatedQuizzes = quizzes,
  mode,
  choiceLimit,
  attemptSeed,
  timerEnabled,
  currentIndex,
  userAnswers,
  onAnswer,
  onNext,
  onFinish,
  onClose,
}: QuizTakerViewProps) => {
  const [checkedAnswer, setCheckedAnswer] = useState(false);
  const [useKeyboard, setUseKeyboard] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(QUESTION_TIMER_SECONDS);
  const [showAnswerWarning, setShowAnswerWarning] = useState(false);
  const [showExitWarning, setShowExitWarning] = useState(false);
  const didAdvance = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const exitRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const currentQuiz = quizzes[currentIndex];
  const currentAnswer = userAnswers[currentIndex] ?? '';
  const isLastQuestion = currentIndex === quizzes.length - 1;
  const isLearningMode = mode === 'learning';
  const isRevealed =
    isLearningMode && (checkedAnswer || (timerEnabled && timeRemaining === 0));
  const hasAnswer = currentAnswer.trim().length > 0;
  const isCorrect = Boolean(
    currentQuiz && isQuizAnswerCorrect(currentQuiz, currentAnswer),
  );
  const options = useMemo(
    () =>
      currentQuiz
        ? getQuizChoiceOptions(currentQuiz, mode, choiceLimit, attemptSeed)
        : [],
    [currentQuiz, mode, choiceLimit, attemptSeed],
  );
  const wordBank = useMemo(
    () =>
      currentQuiz
        ? getQuizWordBank(currentQuiz, relatedQuizzes, attemptSeed)
        : null,
    [currentQuiz, relatedQuizzes, attemptSeed],
  );
  const showWordBank = Boolean(wordBank && !useKeyboard);
  const stats = getQuizRunStats(
    quizzes,
    userAnswers,
    currentIndex + (isRevealed ? 1 : 0),
  );
  const completed = currentIndex + (isRevealed ? 1 : 0);
  const progress = quizzes.length ? (completed / quizzes.length) * 100 : 0;

  useEffect(() => {
    if (
      !timerEnabled ||
      timeRemaining <= 0 ||
      isRevealed ||
      (showExitWarning && isLearningMode)
    ) {
      return;
    }
    const timeoutId = window.setTimeout(
      () => setTimeRemaining((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearTimeout(timeoutId);
  }, [
    timeRemaining,
    timerEnabled,
    isRevealed,
    showExitWarning,
    isLearningMode,
  ]);

  useEffect(() => {
    if (currentIndex === 0) {
      analytics.trackQuizStart(
        quizzes[0]?.question?.substring(0, 50) || 'Unknown Quiz',
      );
    }
  }, [currentIndex, quizzes]);

  useEffect(() => {
    if (
      !timerEnabled ||
      timeRemaining > 0 ||
      isLearningMode ||
      didAdvance.current
    ) {
      return;
    }
    didAdvance.current = true;
    if (isLastQuestion) {
      onFinish();
    } else {
      onNext();
    }
  }, [
    isLastQuestion,
    isLearningMode,
    onFinish,
    onNext,
    timeRemaining,
    timerEnabled,
    showExitWarning,
  ]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  useEffect(() => {
    if (showExitWarning) {
      exitRef.current?.querySelector('button')?.focus();
    }
  }, [showExitWarning]);
  useEffect(() => {
    if (isRevealed) {
      feedbackRef.current?.scrollIntoView?.({
        block: 'nearest',
        behavior: reducedMotion ? 'instant' : 'smooth',
      });
    }
  }, [isRevealed, reducedMotion]);

  if (!currentQuiz) {
    return null;
  }

  const handlePrimaryAction = () => {
    if (didAdvance.current) {
      return;
    }
    if (!isRevealed && !hasAnswer) {
      setShowAnswerWarning(true);
      return;
    }
    if (isLearningMode && !isRevealed) {
      setCheckedAnswer(true);
      setShowAnswerWarning(false);
      return;
    }
    didAdvance.current = true;
    if (isLastQuestion) {
      analytics.trackQuizFinish(
        quizzes[0]?.question?.substring(0, 50) || 'Unknown Quiz',
        Math.round(
          (getQuizRunStats(quizzes, userAnswers, quizzes.length).correctCount /
            quizzes.length) *
            100,
        ),
      );
      onFinish();
    } else {
      onNext();
    }
  };

  const primaryLabel =
    isLearningMode && !isRevealed
      ? 'Check answer'
      : isLastQuestion
        ? 'See results'
        : 'Next question';

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-[#162b22]/75 p-0 backdrop-blur-md md:p-4'>
      <motion.div
        ref={dialogRef}
        role='dialog'
        aria-modal='true'
        aria-label={isLearningMode ? 'Learning quiz' : 'Exam quiz'}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            setShowExitWarning((value) => !value);
          }
          if (event.key !== 'Tab') {
            return;
          }
          const scope = showExitWarning ? exitRef.current : dialogRef.current;
          const focusables = Array.from(
            scope?.querySelectorAll<HTMLElement>(
              'button:not([disabled]), textarea:not([disabled]), a[href], input:not([disabled])',
            ) ?? [],
          );
          const first = focusables[0];
          const last = focusables.at(-1);
          if (!first || !last) {
            return;
          }
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              !focusables.includes(document.activeElement as HTMLElement))
          ) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        className='relative flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-[#f7f9f2] shadow-2xl md:h-[min(90dvh,850px)] md:rounded-[32px]'
      >
        <header className='shrink-0 bg-[#303f32] px-4 py-4 text-white sm:px-7 sm:py-5'>
          <div className='flex items-start justify-between gap-3'>
            <div className='min-w-0'>
              <p className='text-[11px] font-bold tracking-[0.18em] text-[#c5dcad] uppercase'>
                {isLearningMode ? 'Learning challenge' : 'Exam mode'}
              </p>
              <h2
                ref={headingRef}
                tabIndex={-1}
                className='mt-1 text-xl font-bold sm:text-2xl'
              >
                Question {currentIndex + 1}{' '}
                <span className='font-medium text-[#c5d2c3]'>
                  / {quizzes.length}
                </span>
              </h2>
            </div>
            <div className='flex shrink-0 items-center gap-2'>
              {timerEnabled && (
                <span
                  aria-label={`${timeRemaining} seconds remaining`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-bold tabular-nums ${timeRemaining <= 5 && !isRevealed ? 'bg-[#ffdfb6] text-[#6a3000]' : 'bg-white/15 text-white'}`}
                >
                  <Clock size={15} aria-hidden />
                  {timeRemaining}s
                </span>
              )}
              <button
                type='button'
                aria-label='Exit quiz'
                onClick={() => setShowExitWarning(true)}
                className='grid size-10 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white'
              >
                <X size={20} aria-hidden />
              </button>
            </div>
          </div>
          <div className='mt-3 flex items-center gap-3'>
            <div
              role='progressbar'
              aria-label='Quiz progress'
              aria-valuemin={0}
              aria-valuemax={quizzes.length}
              aria-valuenow={completed}
              className='h-3 flex-1 overflow-hidden rounded-full bg-white/15'
            >
              <motion.div
                initial={false}
                animate={{ width: `${progress}%` }}
                transition={{ duration: reducedMotion ? 0 : 0.35 }}
                className='h-full rounded-full bg-[#a7db67]'
              />
            </div>
            <span className='text-xs font-bold text-[#e2f1d8] tabular-nums'>
              {Math.round(progress)}%
            </span>
          </div>
          {isLearningMode && (
            <div className='mt-3 flex flex-wrap items-center gap-2 text-sm font-bold'>
              <motion.span
                key={stats.points}
                initial={reducedMotion ? false : { scale: 0.92 }}
                animate={{ scale: 1 }}
                className='inline-flex items-center gap-1.5 rounded-xl bg-[#e2f4be] px-3 py-1.5 text-[#303f32]'
              >
                <Sparkles size={16} aria-hidden />
                {stats.points} points
              </motion.span>
              <span className='inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-white'>
                <Flame size={16} aria-hidden className='text-[#ffca80]' />
                {stats.streak} streak
              </span>
              {choiceLimit === 'two' && (
                <span className='ml-auto text-xs font-medium text-[#d8e7d2]'>
                  Two-choice practice
                </span>
              )}
            </div>
          )}
        </header>

        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-7'>
          <motion.section
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
            className='mx-auto max-w-3xl'
          >
            <p className='mb-3 inline-flex rounded-full border border-[#d9ded0] bg-white px-3 py-1 text-xs font-bold tracking-wide text-[#52624c] uppercase'>
              {currentQuiz.questionType === 'choice'
                ? isLearningMode &&
                  choiceLimit === 'two' &&
                  options.length === 2
                  ? 'Pick one of two'
                  : 'Multiple choice'
                : showWordBank
                  ? 'Build the answer'
                  : 'Written response'}
            </p>
            <div className='quiz-question-markdown text-xl leading-snug font-bold break-words text-[#243027] sm:text-2xl [&_.katex-display]:overflow-x-auto [&_a]:text-[#456a34] [&_a]:underline [&_img]:my-3 [&_img]:max-h-64 [&_img]:max-w-full [&_img]:rounded-xl [&_img]:object-contain'>
              <Markdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {currentQuiz.question}
              </Markdown>
            </div>
            {currentQuiz.questionType === 'choice' ? (
              <div
                role='group'
                aria-label='Answer choices'
                className='mt-5 grid gap-3'
              >
                {options.map((option, index) => {
                  const letter = String.fromCharCode(65 + index);
                  const selected = currentAnswer === option;
                  const correctOption =
                    isRevealed && isQuizAnswerCorrect(currentQuiz, option);
                  const wrongSelection =
                    isRevealed && selected && !correctOption;
                  return (
                    <motion.button
                      type='button'
                      key={`${currentQuiz.id}-${index}`}
                      aria-pressed={selected}
                      disabled={isRevealed || showExitWarning}
                      whileTap={
                        reducedMotion || isRevealed
                          ? undefined
                          : { scale: 0.985 }
                      }
                      onClick={() => {
                        if (!isRevealed) {
                          setShowAnswerWarning(false);
                          onAnswer(option);
                        }
                      }}
                      className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left shadow-[0_3px_0_#d9ded0] transition-colors focus-visible:ring-2 focus-visible:ring-[#5a774a] focus-visible:outline-none sm:gap-4 sm:px-5 ${correctOption ? 'border-[#58a66a] bg-[#e7f6e5] shadow-[0_3px_0_#a5dab0]' : wrongSelection ? 'border-[#d78c75] bg-[#fff0e9] shadow-[0_3px_0_#edc3b4]' : selected ? 'border-[#5a774a] bg-[#eaf1de] shadow-[0_3px_0_#b8cba6]' : 'border-[#e0e5da] bg-white enabled:hover:border-[#9eb68e] enabled:hover:bg-[#f5f8ee]'}`}
                    >
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${correctOption ? 'bg-[#347046] text-white' : wrongSelection ? 'bg-[#a7432d] text-white' : selected ? 'bg-[#46603d] text-white' : 'bg-[#eff2ea] text-[#52624c]'}`}
                      >
                        {letter}
                      </span>
                      <div className='min-w-0 flex-1 font-medium break-words text-[#243027] [&_.katex-display]:overflow-x-auto [&_img]:max-w-full'>
                        <Markdown
                          remarkPlugins={[remarkMath]}
                          rehypePlugins={[rehypeKatex]}
                        >
                          {option}
                        </Markdown>
                      </div>
                      {correctOption ? (
                        <CheckCircle
                          aria-label='Correct option'
                          size={22}
                          className='shrink-0 text-[#347046]'
                        />
                      ) : wrongSelection ? (
                        <XCircle
                          aria-label='Incorrect option'
                          size={22}
                          className='shrink-0 text-[#a7432d]'
                        />
                      ) : null}
                    </motion.button>
                  );
                })}
              </div>
            ) : wordBank && showWordBank ? (
              <QuizWordBank
                bank={wordBank}
                originalAnswer={currentQuiz.answer}
                disabled={isRevealed || showExitWarning}
                onAnswer={(answer) => {
                  setShowAnswerWarning(false);
                  onAnswer(answer);
                }}
                onTypeInstead={() => setUseKeyboard(true)}
              />
            ) : (
              <div className='mt-5'>
                <label className='block'>
                  <span className='mb-2 block text-sm font-bold text-[#52624c]'>
                    Your answer
                  </span>
                  <textarea
                    value={currentAnswer}
                    readOnly={isRevealed}
                    disabled={showExitWarning}
                    onChange={(event) => {
                      if (!isRevealed) {
                        setShowAnswerWarning(false);
                        onAnswer(event.target.value);
                      }
                    }}
                    placeholder='Type your answer…'
                    className={`min-h-28 w-full resize-y rounded-2xl border-2 bg-white p-4 text-lg text-[#243027] shadow-sm outline-none focus:border-[#5a774a] ${isRevealed ? (isCorrect ? 'border-[#58a66a] bg-[#e7f6e5]' : 'border-[#d78c75] bg-[#fff0e9]') : 'border-[#d9ded0]'}`}
                  />
                </label>
                {wordBank && !isRevealed && !showExitWarning && (
                  <button
                    type='button'
                    onClick={() => {
                      setUseKeyboard(false);
                      onAnswer('');
                      setShowAnswerWarning(false);
                    }}
                    className='mt-2 min-h-10 rounded-lg px-2 text-sm font-semibold text-[#46603d] underline underline-offset-2'
                  >
                    Use word bank (reset answer)
                  </button>
                )}
              </div>
            )}
            {showAnswerWarning && !isRevealed && (
              <p
                role='alert'
                className='mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900'
              >
                Choose or enter an answer to continue.
              </p>
            )}
            {isLearningMode && isRevealed && (
              <motion.div
                ref={feedbackRef}
                role='status'
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-5 rounded-2xl border-2 p-4 ${isCorrect ? 'border-[#9ed2a4] bg-[#e7f6e5] text-[#235b32]' : 'border-[#edc3b4] bg-[#fff0e9] text-[#86412f]'}`}
              >
                <div className='flex items-center gap-2 font-extrabold'>
                  {isCorrect ? (
                    <CheckCircle size={23} aria-hidden />
                  ) : (
                    <Sparkles size={23} aria-hidden />
                  )}
                  <span>
                    {isCorrect
                      ? 'Great job! +10 points'
                      : !hasAnswer && timeRemaining === 0
                        ? 'Time’s up! Keep learning.'
                        : 'Not quite. Keep going!'}
                  </span>
                </div>
                <div className='mt-2 text-sm'>
                  <span className='font-bold'>Correct answer</span>
                  <div className='mt-1 break-words [&_.katex-display]:overflow-x-auto [&_img]:max-w-full'>
                    <Markdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {getQuizDisplayAnswer(currentQuiz)}
                    </Markdown>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.section>
        </div>
        <footer className='shrink-0 border-t border-[#d9ded0] bg-white px-4 py-4 [padding-bottom:max(1rem,env(safe-area-inset-bottom))] sm:px-7'>
          <div className='mx-auto flex max-w-3xl items-center justify-between gap-3'>
            <span className='hidden text-xs font-medium text-[#5e655a] sm:block'>
              {isLearningMode
                ? 'Every answer is a chance to learn.'
                : 'Answers are reviewed at the end.'}
            </span>
            <motion.button
              type='button'
              disabled={showExitWarning}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              onClick={handlePrimaryAction}
              className='inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#303f32] px-6 py-3 text-base font-extrabold text-white shadow-[0_4px_0_#1c2a20] hover:bg-[#425741] focus-visible:ring-2 focus-visible:ring-[#5a774a] sm:w-auto'
            >
              {primaryLabel}
              <ChevronRight size={20} aria-hidden />
            </motion.button>
          </div>
        </footer>
        {showExitWarning && (
          <div
            ref={exitRef}
            role='alertdialog'
            aria-modal='true'
            aria-label='Leave quiz?'
            className='absolute inset-0 z-10 grid place-items-center bg-[#162b22]/70 p-4'
          >
            <div className='max-w-sm rounded-3xl bg-white p-6 shadow-xl'>
              <h3 className='text-xl font-bold text-[#243027]'>
                Leave this challenge?
              </h3>
              <p className='mt-2 text-sm text-[#5e655a]'>
                Your current question will not be submitted. You can start a new
                quiz later.
              </p>
              <div className='mt-5 grid gap-2'>
                <button
                  type='button'
                  onClick={() => setShowExitWarning(false)}
                  className='rounded-xl bg-[#303f32] px-4 py-3 font-bold text-white'
                >
                  Keep playing
                </button>
                <button
                  type='button'
                  onClick={onClose}
                  className='rounded-xl border border-[#d9ded0] px-4 py-3 font-semibold text-[#303f32]'
                >
                  Leave quiz
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
