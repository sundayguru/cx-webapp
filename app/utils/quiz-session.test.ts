import { expect, it } from 'vitest';
import {
  getQuizChoiceOptions,
  getQuizDisplayAnswer,
  getQuizRunStats,
  isQuizAnswerCorrect,
} from './quiz-session';

it('grades a selected numeric option as text, not an index', () => {
  const quiz = { questionType: 'choice', answer: '1', options: '["1","2"]' };
  expect(getQuizDisplayAnswer(quiz)).toBe('2');
  expect(isQuizAnswerCorrect(quiz, '1')).toBe(false);
  expect(isQuizAnswerCorrect(quiz, '2')).toBe(true);
});

it('retains the legacy index fallback when it does not match an option', () => {
  const quiz = { questionType: 'choice', answer: '1', options: '["No","Yes"]' };
  expect(isQuizAnswerCorrect(quiz, '1')).toBe(true);
  expect(isQuizAnswerCorrect(quiz, ' no ')).toBe(false);
  expect(isQuizAnswerCorrect(quiz, 'YES')).toBe(true);
});

it('keeps exactly one correct and one incorrect original option in two-choice learning mode', () => {
  const quiz = {
    id: 'numeric',
    questionType: 'choice',
    answer: '2',
    options: '["4","2","7","8"]',
  };
  const sets = new Set<string>();
  const correctPositions = new Set<number>();
  for (let seed = 0; seed < 80; seed += 1) {
    const pair = getQuizChoiceOptions(quiz, 'learning', 'two', String(seed));
    expect(pair).toHaveLength(2);
    expect(pair.filter((option) => isQuizAnswerCorrect(quiz, option))).toEqual([
      '7',
    ]);
    expect(pair.every((option) => ['4', '2', '7', '8'].includes(option))).toBe(
      true,
    );
    expect(getQuizChoiceOptions(quiz, 'learning', 'two', String(seed))).toEqual(
      pair,
    );
    sets.add(pair.find((option) => option !== '7')!);
    correctPositions.add(pair.indexOf('7'));
  }
  expect(sets.size).toBe(3);
  expect(correctPositions.size).toBe(2);
  expect(getQuizChoiceOptions(quiz, 'exam', 'two', '1')).toEqual([
    '4',
    '2',
    '7',
    '8',
  ]);
  expect(getQuizChoiceOptions(quiz, 'learning', 'all', '1')).toEqual([
    '4',
    '2',
    '7',
    '8',
  ]);
});

it('does not manufacture a wrong answer for malformed or written-response questions', () => {
  expect(
    getQuizChoiceOptions(
      { id: 'only', questionType: 'choice', answer: '0', options: '["One"]' },
      'learning',
      'two',
      'a',
    ),
  ).toEqual(['One']);
  expect(
    getQuizChoiceOptions(
      {
        id: 'duplicate',
        questionType: 'choice',
        answer: '0',
        options: '["One","one","Two"]',
      },
      'learning',
      'two',
      'a',
    ),
  ).toEqual(['One', 'one', 'Two']);
  expect(
    getQuizChoiceOptions(
      { id: 'text', questionType: 'openText', answer: 'Berlin', options: null },
      'learning',
      'two',
      'a',
    ),
  ).toEqual([]);
});

it('scores only submitted questions and calculates consecutive correct responses', () => {
  const q = { questionType: 'openText', answer: 'Berlin', options: null };
  expect(
    getQuizRunStats(
      [q, q, q, q, q],
      ['Berlin', 'BERLIN', 'Paris', 'Berlin', 'Berlin'],
      4,
    ),
  ).toEqual({ correctCount: 3, streak: 1, bestStreak: 2, points: 30 });
});

it('retains the original choices when an answer refers to other options', () => {
  const quiz = {
    id: 'relative',
    questionType: 'choice',
    answer: '3',
    options: '["A reason","Another reason","Third reason","All of the above"]',
  };
  expect(getQuizChoiceOptions(quiz, 'learning', 'two', '1')).toEqual([
    'A reason',
    'Another reason',
    'Third reason',
    'All of the above',
  ]);
});
