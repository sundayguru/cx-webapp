import { getQuizDisplayAnswer, parseQuizOptions } from './quiz-session';

type WordBankQuiz = {
  id: string;
  question: string;
  questionType: string;
  answer: string;
  options: string | null;
};

export type WordBankToken = { id: string; text: string };
export type QuizWordBank = { wordCount: number; tokens: WordBankToken[] };

const tokenise = (text: string) => text.trim().split(/\s+/).filter(Boolean);
const comparable = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '');
const stopWords = new Set(
  'a an the and or of to is are was were be been being in on at for by as it its this that these those which what when where why how who with from into than then not do does did have has had can could would should your their our one two three name describe explain define identify list state choose answer question following correct der die das den dem des ein eine einer einem einen und oder ist sind von zu im am mit auf für wie was wer welche welcher welches welchen wird werden sein haben'.split(
    ' ',
  ),
);

const stableHash = (value: string) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 131 + value.charCodeAt(index)) % 4294967291;
  }
  return hash;
};

// Fisher–Yates with a seeded PRNG: stable during each attempt, with no
// predictable relation between the original answer order and the chip order.
const shuffle = <T>(items: T[], seed: string): T[] => {
  const shuffled = [...items];
  let state = stableHash(seed);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const randomIndex = Math.floor((state / 4294967296) * (index + 1));
    const previous = shuffled[index];
    shuffled[index] = shuffled[randomIndex];
    shuffled[randomIndex] = previous;
  }
  return shuffled;
};

const hasComplexFormatting = (answer: string) =>
  /\$|\\[()[\]a-zA-Z]|\x60|\*\*|__|<[^>]+>|!?(?:\[[^\]]+\])\(/.test(answer);

// Extremely long answers and mathematical/Markdown expressions are better
// entered directly instead of breaking their formatting or hiding their meaning.
export const getQuizWordBank = (
  quiz: WordBankQuiz,
  relatedQuizzes: WordBankQuiz[],
  attemptSeed: string,
): QuizWordBank | null => {
  if (quiz.questionType !== 'openText' || hasComplexFormatting(quiz.answer)) {
    return null;
  }
  const answerWords = tokenise(quiz.answer);
  if (
    !answerWords.length ||
    answerWords.length > 40 ||
    answerWords.some((word) => word.length > 80)
  ) {
    return null;
  }

  const seed = `${attemptSeed}:${quiz.id}`;
  const answerKeys = new Set(answerWords.map(comparable));
  const distinct = new Map<string, string>();
  const numeric = answerWords.every((word) =>
    /^[-+]?\d+(?:[.,]\d+)?%?$/.test(word),
  );
  const add = (word: string, allowStopWord = false) => {
    const key = comparable(word);
    if (
      !key ||
      answerKeys.has(key) ||
      distinct.has(key) ||
      (!allowStopWord && stopWords.has(key)) ||
      word.length > 28
    ) {
      return;
    }
    if (
      numeric
        ? !/^[-+]?\d+(?:[.,]\d+)?%?$/.test(word)
        : !/\p{L}/u.test(word) ||
          !/^[\p{L}\p{N}][\p{L}\p{N}'’.,-]*$/u.test(word)
    ) {
      return;
    }
    distinct.set(key, word);
  };

  // Prefer existing unit answer/option vocabulary so distracting words are
  // relevant to the subject, without using the current correct words.
  for (const related of relatedQuizzes) {
    if (related.id !== quiz.id) {
      const sources =
        related.questionType === 'choice'
          ? parseQuizOptions(related.options)
          : [getQuizDisplayAnswer(related)];
      for (const source of sources) {
        if (!hasComplexFormatting(source)) {
          tokenise(source).forEach((word) => add(word));
        }
      }
    }
  }

  const target = Math.min(5, Math.max(2, answerWords.length));
  const preferred = shuffle([...distinct.values()], `${seed}:related`).slice(
    0,
    target,
  );
  if (preferred.length < target) {
    // Question vocabulary supplies plausible extras for small units.
    tokenise(quiz.question.replace(/[^\p{L}\p{N}'’.+-]+/gu, ' ')).forEach(
      (word) => add(word),
    );
    if (numeric) {
      for (const word of answerWords) {
        if (/^[-+]?\d{1,8}$/.test(word)) {
          for (const delta of [-2, -1, 1, 2, 3]) {
            add(String(Number(word) + delta), true);
          }
        }
      }
      for (const value of ['0', '1', '2', '3', '4', '5', '10', '20', '100']) {
        add(value, true);
      }
    } else {
      const german =
        /\b(welche[rsmn]?|was ist|was sind|in deutschland|der|die|das|wird)\b/i.test(
          quiz.question,
        );
      for (const word of german
        ? ['nicht', 'andere', 'immer', 'keine', 'alle', 'Beispiel']
        : ['not', 'other', 'always', 'only', 'different', 'example']) {
        add(word, true);
      }
    }
    const selected = new Set(preferred.map(comparable));
    preferred.push(
      ...shuffle(
        [...distinct.values()].filter(
          (word) => !selected.has(comparable(word)),
        ),
        `${seed}:extra`,
      ).slice(0, target - preferred.length),
    );
  }

  if (!preferred.length) {
    return null;
  }

  // Repeated answer words are separate selectable tokens, not deduplicated.
  const tokens = [...answerWords, ...preferred].map((text, index) => ({
    id: `word-${index}`,
    text,
  }));
  return {
    wordCount: answerWords.length,
    tokens: shuffle(tokens, `${seed}:layout`),
  };
};

// Preserve exact stored whitespace and punctuation if the selected token
// sequence matches the original answer. Persist ordinary answer text, not IDs.
export const assembleWordBankAnswer = (
  tokens: WordBankToken[],
  originalAnswer: string,
) => {
  const submitted = tokens.map((token) => token.text).join(' ');
  return submitted === tokenise(originalAnswer).join(' ')
    ? originalAnswer.trim()
    : submitted;
};
