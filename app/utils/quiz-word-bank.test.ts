import { describe, expect, it } from 'vitest';
import { assembleWordBankAnswer, getQuizWordBank } from './quiz-word-bank';
import { isQuizAnswerCorrect } from './quiz-session';

const quiz = {
  id: 'target',
  question: 'Complete the phrase: The name of this country?',
  questionType: 'openText',
  answer: 'Federal Republic of Germany',
  options: null,
};
const related = [
  {
    ...quiz,
    id: 'p1',
    questionType: 'choice',
    answer: '2',
    options: '["France","Belgium","Austria","Netherlands"]',
  },
  { ...quiz, id: 'p2', answer: 'European Union' },
];

describe('quiz word banks', () => {
  it('includes every original answer word and distinct topic distractors, with stable mixed order per attempt', () => {
    const layouts = new Set<string>();
    for (let i = 0; i < 30; i += 1) {
      const bank = getQuizWordBank(quiz, related, String(i))!;
      expect(bank.wordCount).toBe(4);
      const texts = bank.tokens.map((token) => token.text);
      for (const word of quiz.answer.split(' ')) {
        expect(texts.filter((text) => text === word)).toHaveLength(1);
      }
      expect(texts).toHaveLength(8);
      expect(new Set(bank.tokens.map((token) => token.id)).size).toBe(8);
      expect(getQuizWordBank(quiz, related, String(i))).toEqual(bank);
      layouts.add(texts.join(' '));
    }
    expect(layouts.size).toBeGreaterThan(15);
  });

  it('keeps duplicated answer words independently selectable and preserves punctuation and whitespace', () => {
    const q = { ...quiz, answer: 'Never  say never.' };
    const bank = getQuizWordBank(q, related, 'test')!;
    const original = ['Never', 'say', 'never.'].map(
      (text) => bank.tokens.find((token) => token.text === text)!,
    );
    expect(original.filter(Boolean)).toHaveLength(3);
    const result = assembleWordBankAnswer(original, q.answer);
    expect(result).toBe(q.answer);
    expect(isQuizAnswerCorrect(q, result)).toBe(true);
    expect(
      isQuizAnswerCorrect(
        q,
        assembleWordBankAnswer(
          [original[1], original[0], original[2]],
          q.answer,
        ),
      ),
    ).toBe(false);
  });

  it('provides numerical distractors for numeric short answers with no other questions', () => {
    const bank = getQuizWordBank({ ...quiz, answer: '42' }, [], '3')!;
    expect(bank.tokens.map((token) => token.text)).toContain('42');
    expect(bank.tokens).toHaveLength(3);
    expect(bank.tokens.every((token) => /^[-+]?\d+$/.test(token.text))).toBe(
      true,
    );
  });

  it('does not use word banks for choice questions, empty answers, or complex equations', () => {
    expect(
      getQuizWordBank({ ...quiz, questionType: 'choice' }, related, '1'),
    ).toBeNull();
    expect(getQuizWordBank({ ...quiz, answer: '' }, related, '1')).toBeNull();
    expect(
      getQuizWordBank({ ...quiz, answer: '$x^2 + 1$' }, related, '1'),
    ).toBeNull();
  });
});

it('retains identical repeated word badges with distinct identities', () => {
  const bank = getQuizWordBank(
    { ...quiz, answer: 'very very important' },
    related,
    'repeat',
  )!;
  const repeated = bank.tokens.filter((token) => token.text === 'very');
  expect(repeated).toHaveLength(2);
  expect(repeated[0].id).not.toBe(repeated[1].id);
  expect(
    assembleWordBankAnswer(
      [...repeated, bank.tokens.find((token) => token.text === 'important')!],
      'very very important',
    ),
  ).toBe('very very important');
});
