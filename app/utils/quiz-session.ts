import type { SelectQuizSession } from '~/db/schemas/quizzes';

export type QuizSessionAnswer = {
  quizId: string;
  answer: string | null;
  isCorrect: boolean;
};

export type QuizPerformanceStat = {
  quizId: string;
  attempts: number;
  correctCount: number;
  incorrectCount: number;
  accuracy: number | null;
  lastResult: 'correct' | 'incorrect' | null;
  lastAttemptedAt: string | null;
  priorityWeight: number;
};

const isQuizSessionAnswer = (value: unknown): value is QuizSessionAnswer => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.quizId === 'string' &&
    (typeof candidate.answer === 'string' || candidate.answer === null) &&
    typeof candidate.isCorrect === 'boolean'
  );
};

export const parseQuizSessionAnswers = (
  rawAnswers: string | null,
): QuizSessionAnswer[] => {
  if (!rawAnswers) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawAnswers) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isQuizSessionAnswer);
  } catch {
    return [];
  }
};

export const buildQuizPerformanceMap = (
  quizIds: string[],
  sessions: SelectQuizSession[],
): Record<string, QuizPerformanceStat> => {
  const stats = Object.fromEntries(
    quizIds.map((quizId) => [
      quizId,
      {
        quizId,
        attempts: 0,
        correctCount: 0,
        incorrectCount: 0,
        accuracy: null,
        lastResult: null,
        lastAttemptedAt: null,
        priorityWeight: 6,
      } satisfies QuizPerformanceStat,
    ]),
  ) as Record<string, QuizPerformanceStat>;

  sessions.forEach((session) => {
    const answers = parseQuizSessionAnswers(session.answers);

    answers.forEach((answer) => {
      const current = stats[answer.quizId];

      if (!current) {
        return;
      }

      current.attempts += 1;

      if (answer.isCorrect) {
        current.correctCount += 1;
      } else {
        current.incorrectCount += 1;
      }

      current.lastResult = answer.isCorrect ? 'correct' : 'incorrect';
      current.lastAttemptedAt = session.completedAt ?? session.startedAt;
    });
  });

  Object.values(stats).forEach((stat) => {
    stat.accuracy =
      stat.attempts > 0 ? stat.correctCount / stat.attempts : null;

    if (stat.attempts === 0) {
      stat.priorityWeight = 6;
      return;
    }

    const accuracyPenalty =
      stat.accuracy === null ? 0 : Math.max(0, 1 - stat.accuracy) * 4;
    const incorrectBias = stat.incorrectCount * 1.5;
    const recencyBias = stat.lastResult === 'incorrect' ? 1.5 : 0;

    stat.priorityWeight = Math.max(
      1,
      1 + accuracyPenalty + incorrectBias + recencyBias,
    );
  });

  return stats;
};

export const getQuizSessionQuizzes = <
  T extends { id: string; questionType: string },
>(
  quizzes: T[],
  performanceMap: Record<string, QuizPerformanceStat>,
  sessionSize: number,
  maxOpenTextQuestions: number,
): T[] => {
  const shuffleQuizzes = (items: T[]) => {
    const shuffled = [...items];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      const currentItem = shuffled[index];

      shuffled[index] = shuffled[randomIndex];
      shuffled[randomIndex] = currentItem;
    }

    return shuffled;
  };

  const selected: T[] = [];
  const selectedIds = new Set<string>();
  let openTextCount = 0;

  const appendQuizzes = (pool: T[], limit = Number.POSITIVE_INFINITY) => {
    for (const quiz of pool) {
      if (
        selected.length >= sessionSize ||
        limit <= 0 ||
        selectedIds.has(quiz.id)
      ) {
        break;
      }

      if (quiz.questionType === 'openText') {
        if (openTextCount >= maxOpenTextQuestions) {
          continue;
        }

        openTextCount += 1;
      }

      selected.push(quiz);
      selectedIds.add(quiz.id);
      limit -= 1;
    }
  };

  const attemptedQuizzes = quizzes
    .filter((quiz) => (performanceMap[quiz.id]?.attempts ?? 0) > 0)
    .sort((left, right) => {
      const leftAttemptedAt = performanceMap[left.id]?.lastAttemptedAt;
      const rightAttemptedAt = performanceMap[right.id]?.lastAttemptedAt;

      if (leftAttemptedAt && rightAttemptedAt) {
        return leftAttemptedAt.localeCompare(rightAttemptedAt);
      }

      if (leftAttemptedAt) {
        return -1;
      }

      if (rightAttemptedAt) {
        return 1;
      }

      return 0;
    });

  const unattemptedQuizzes = quizzes.filter(
    (quiz) => (performanceMap[quiz.id]?.attempts ?? 0) === 0,
  );

  if (attemptedQuizzes.length === 0) {
    appendQuizzes(unattemptedQuizzes, sessionSize);
    return selected;
  }

  appendQuizzes(attemptedQuizzes, Math.min(5, sessionSize));
  appendQuizzes(unattemptedQuizzes, sessionSize - selected.length);
  appendQuizzes(attemptedQuizzes, sessionSize - selected.length);

  return shuffleQuizzes(selected);
};

export const normalizeQuizAnswer = (answer: string | null) => {
  return answer?.trim().toLowerCase() ?? '';
};

export const parseQuizOptions = (options: string | null): string[] => {
  if (!options) {
    return [] as string[];
  }

  try {
    const parsed = JSON.parse(options) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (option): option is string =>
            typeof option === 'string' && Boolean(option.trim()),
        )
      : [];
  } catch {
    return [];
  }
};

export const isQuizAnswerCorrect = (
  quiz: {
    answer: string;
    questionType: string;
    options: string | null;
  },
  answer: string | null,
) => {
  const normalizedUserAnswer = normalizeQuizAnswer(answer);

  if (!normalizedUserAnswer) {
    return false;
  }

  if (quiz.questionType === 'choice') {
    const options = parseQuizOptions(quiz.options);
    const answerIndex = Number(quiz.answer);

    if (!Number.isNaN(answerIndex) && options[answerIndex]) {
      // The player submits option text. A numeric choice can also look like
      // a legacy option index; prefer a real choice over that fallback.
      const selectedIndex = options.findIndex(
        (option) => normalizeQuizAnswer(option) === normalizedUserAnswer,
      );
      return selectedIndex === -1
        ? normalizedUserAnswer === String(answerIndex)
        : selectedIndex === answerIndex;
    }
  }

  return normalizedUserAnswer === normalizeQuizAnswer(quiz.answer);
};

export const getQuizDisplayAnswer = (quiz: {
  answer: string;
  questionType: string;
  options: string | null;
}) => {
  if (quiz.questionType !== 'choice' || !quiz.options) {
    return quiz.answer;
  }

  const options = parseQuizOptions(quiz.options);
  const answerIndex = Number(quiz.answer);

  if (!Number.isNaN(answerIndex) && options[answerIndex]) {
    return options[answerIndex];
  }

  return quiz.answer;
};

export type QuizChoiceLimit = 'all' | 'two';

type QuizChoice = {
  id: string;
  answer: string;
  questionType: string;
  options: string | null;
};

const hashChoiceSeed = (value: string): number => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 131 + value.charCodeAt(index)) % 4294967291;
  }
  return hash;
};

// Keep the original question/options intact: grading and persisted answers use
// the original option text, never the displayed A/B position. The seed belongs
// to this attempt, so the pair stays stable through typing, timers and renders.
export const getQuizChoiceOptions = (
  quiz: QuizChoice,
  mode: 'learning' | 'exam',
  limit: QuizChoiceLimit,
  attemptSeed: string,
): string[] => {
  if (quiz.questionType !== 'choice') {
    return [];
  }
  const options = parseQuizOptions(quiz.options);
  if (mode !== 'learning' || limit !== 'two' || options.length < 2) {
    return options;
  }

  // A relative answer only makes sense next to the original option set.
  const optionDependent =
    /(?:all|none|both|neither)\s+(?:of\s+)?(?:the\s+)?(?:above|following|these|options)|(?:both|either|neither)\s+[a-d]\s+(?:and|or|nor)\s+[a-d]|(?:alle|keine)\s+(?:der|oben)\s+(?:genannten|Antworten)/i;
  if (options.some((option) => optionDependent.test(option))) {
    return options;
  }
  const correct = getQuizDisplayAnswer(quiz);
  const matchingCorrect = options.filter(
    (option) => normalizeQuizAnswer(option) === normalizeQuizAnswer(correct),
  );
  // Don't invent distractors or silently turn malformed questions into
  // misleading two-choice questions.
  if (
    matchingCorrect.length !== 1 ||
    !isQuizAnswerCorrect(quiz, matchingCorrect[0])
  ) {
    return options;
  }
  const incorrect = options.filter(
    (option) => !isQuizAnswerCorrect(quiz, option),
  );
  if (incorrect.length === 0) {
    return options;
  }

  const key = `${attemptSeed}:${quiz.id}`;
  const distractor =
    incorrect[hashChoiceSeed(`${key}:distractor`) % incorrect.length];
  return hashChoiceSeed(`${key}:order`) % 2 === 0
    ? [matchingCorrect[0], distractor]
    : [distractor, matchingCorrect[0]];
};

export const getQuizRunStats = (
  quizzes: Array<{
    answer: string;
    questionType: string;
    options: string | null;
  }>,
  userAnswers: (string | null)[],
  submittedCount: number,
) => {
  let correctCount = 0;
  let streak = 0;
  let bestStreak = 0;
  quizzes.slice(0, submittedCount).forEach((quiz, index) => {
    if (isQuizAnswerCorrect(quiz, userAnswers[index] ?? null)) {
      correctCount += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
    } else {
      streak = 0;
    }
  });
  return { correctCount, streak, bestStreak, points: correctCount * 10 };
};
