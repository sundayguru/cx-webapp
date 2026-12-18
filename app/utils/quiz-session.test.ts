import { expect, it } from 'vitest';
import { getQuizDisplayAnswer, isQuizAnswerCorrect } from './quiz-session';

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
