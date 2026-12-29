// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { QuizTakerView } from './QuizTakerView';
import { QuizSetup } from './QuizSetup';
import { QuizResultsView } from './QuizResultsView';
import type { SelectQuiz } from '~/db/schemas/quizzes';
import type { QuizChoiceLimit } from '~/utils/quiz-session';

vi.mock('~/utils/analytics', () => ({
  trackQuizStart: vi.fn(),
  trackQuizFinish: vi.fn(),
}));

const choice: SelectQuiz = {
  id: 'q1',
  unitId: 'u1',
  createdAt: '',
  questionType: 'choice',
  question: 'Capital of Germany?',
  answer: '1',
  options: '["Paris","Berlin","Rome","Madrid"]',
};
const written: SelectQuiz = {
  ...choice,
  id: 'q2',
  questionType: 'openText',
  question: 'Name a German city.',
  answer: 'Berlin',
  options: null,
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const Session = ({
  mode = 'learning',
  limit = 'two',
  quiz = choice,
  timerEnabled = false,
  onFinish = vi.fn(),
}: {
  mode?: 'learning' | 'exam';
  limit?: QuizChoiceLimit;
  quiz?: SelectQuiz;
  timerEnabled?: boolean;
  onFinish?: () => void;
}) => {
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <QuizTakerView
      quizzes={[quiz]}
      mode={mode}
      choiceLimit={limit}
      attemptSeed='test'
      timerEnabled={timerEnabled}
      currentIndex={0}
      userAnswers={[answer]}
      onAnswer={setAnswer}
      onNext={vi.fn()}
      onFinish={onFinish}
      onClose={vi.fn()}
    />
  );
};

describe('quiz game UI', () => {
  it('lets learners choose two options, then locks the selected answer and awards points', () => {
    const onFinish = vi.fn();
    render(<Session onFinish={onFinish} />);
    const options = within(
      screen.getByRole('group', { name: 'Answer choices' }),
    ).getAllByRole('button');
    expect(options).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Berlin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Great job! +10 points')).toBeTruthy();
    expect(screen.getByText('10 points')).toBeTruthy();
    expect(screen.getByText('1 streak')).toBeTruthy();
    expect(
      options.every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('keeps all choices, no hints and no live points in exam mode', () => {
    const onFinish = vi.fn();
    render(<Session mode='exam' onFinish={onFinish} />);
    expect(
      within(
        screen.getByRole('group', { name: 'Answer choices' }),
      ).getAllByRole('button'),
    ).toHaveLength(4);
    expect(screen.queryByText('0 points')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onFinish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Paris/ }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('lets learners assemble, remove and reselect word badges, then locks feedback', () => {
    const phrase = {
      ...written,
      answer: 'Federal Republic of Germany',
      question: 'What is the official name of Germany?',
    };
    render(<Session quiz={phrase} />);
    const wordBank = within(
      screen.getByRole('group', { name: 'Available words' }),
    );
    const slots = within(
      screen.getByRole('group', { name: 'Answer word slots' }),
    );
    expect(wordBank.getAllByRole('button').length).toBeGreaterThan(4);
    expect(screen.getByText('0/4')).toBeTruthy();
    fireEvent.click(wordBank.getByRole('button', { name: 'Add Federal' }));
    fireEvent.click(wordBank.getByRole('button', { name: 'Add Germany' }));
    expect(screen.getByText('2/4')).toBeTruthy();
    expect(
      (
        wordBank.getByRole('button', {
          name: 'Add Germany',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(slots.getByRole('button', { name: 'Remove Germany' }));
    expect(
      (
        wordBank.getByRole('button', {
          name: 'Add Germany',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    fireEvent.click(wordBank.getByRole('button', { name: 'Add Republic' }));
    fireEvent.click(wordBank.getByRole('button', { name: 'Add of' }));
    fireEvent.click(wordBank.getByRole('button', { name: 'Add Germany' }));
    expect(screen.getByText('4/4')).toBeTruthy();
    expect(
      slots
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([
      'Remove Federal',
      'Remove Republic',
      'Remove of',
      'Remove Germany',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Great job! +10 points')).toBeTruthy();
    expect(
      slots
        .getAllByRole('button')
        .every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
    expect(
      wordBank
        .getAllByRole('button')
        .every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
  });

  it('uses the same word bank in Exam mode without revealing correctness before results', () => {
    const onFinish = vi.fn();
    render(<Session quiz={written} mode='exam' onFinish={onFinish} />);
    const words = within(
      screen.getByRole('group', { name: 'Available words' }),
    );
    fireEvent.click(words.getByRole('button', { name: 'Add Berlin' }));
    expect(screen.getByRole('button', { name: 'Remove Berlin' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Berlin' }));
    expect(screen.getByText('0/1')).toBeTruthy();
    fireEvent.click(words.getByRole('button', { name: 'Add Berlin' }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('supports typing instead and resetting to the bank in either mode', () => {
    render(<Session quiz={written} />);
    fireEvent.click(screen.getByRole('button', { name: 'Type instead' }));
    const input = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: 'Paris' } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Use word bank (reset answer)' }),
    );
    expect(screen.getByText('0/1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Type instead' }));
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Paris' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).readOnly).toBe(
      true,
    );
    expect(screen.getByText('Not quite. Keep going!')).toBeTruthy();
  });

  it('keeps formatted answers available as typed responses', () => {
    render(<Session quiz={{ ...written, answer: '$x^2 + 1$' }} mode='exam' />);
    expect(screen.getByRole('textbox')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Available words' })).toBeNull();
  });

  it('shows the mode-specific setup options', () => {
    const Setup = () => {
      const [mode, setMode] = useState<'learning' | 'exam'>('learning');
      const [limit, setLimit] = useState<QuizChoiceLimit>('all');
      return (
        <QuizSetup
          mode={mode}
          choiceLimit={limit}
          timerEnabled={false}
          isStarting={false}
          onModeChange={setMode}
          onChoiceLimitChange={setLimit}
          onTimerChange={vi.fn()}
          onStart={vi.fn()}
        />
      );
    };
    render(<Setup />);
    fireEvent.click(screen.getByRole('radio', { name: /Two choices/ }));
    expect(
      (screen.getByRole('radio', { name: /Two choices/ }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Exam/ }));
    expect(screen.queryByRole('radio', { name: /Two choices/ })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Learning/ }));
    expect(
      (screen.getByRole('radio', { name: /Two choices/ }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it('shows session points and best streak in the learning recap only', () => {
    const { rerender } = render(
      <QuizResultsView
        quizzes={[choice, written]}
        userAnswers={['Berlin', 'Berlin']}
        mode='learning'
        choiceLimit='two'
        attemptSeed='test'
        onClose={vi.fn()}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText('Session points')).toBeTruthy();
    expect(screen.getByText('20')).toBeTruthy();
    expect(screen.getByText('Best streak')).toBeTruthy();
    rerender(
      <QuizResultsView
        quizzes={[choice, written]}
        userAnswers={['Berlin', 'Berlin']}
        mode='exam'
        choiceLimit='two'
        attemptSeed='test'
        onClose={vi.fn()}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.queryByText('Session points')).toBeNull();
  });
});

it('pauses the learning timer after a checked answer and waits for next', async () => {
  vi.useFakeTimers();
  const onFinish = vi.fn();
  render(<Session timerEnabled onFinish={onFinish} />);
  fireEvent.click(screen.getByRole('button', { name: /Berlin/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(31000);
  });
  expect(screen.getByText('30s')).toBeTruthy();
  expect(screen.getByText('Great job! +10 points')).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
});

it('reveals learning feedback at timeout without skipping the question', async () => {
  vi.useFakeTimers();
  const onFinish = vi.fn();
  render(<Session timerEnabled onFinish={onFinish} />);
  for (let second = 0; second < 30; second += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
  expect(screen.getByText('Time’s up! Keep learning.')).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'See results' }));
  expect(onFinish).toHaveBeenCalledTimes(1);
});

it('advances the timed exam once without revealing the correct answer', async () => {
  vi.useFakeTimers();
  const onFinish = vi.fn();
  render(<Session timerEnabled mode='exam' onFinish={onFinish} />);
  for (let second = 0; second < 31; second += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('status')).toBeNull();
});

it('offers a new session after the result is saved and prevents repeated starts while saving', () => {
  const onRetry = vi.fn();
  const onSaveAgain = vi.fn();
  const common = {
    quizzes: [choice],
    userAnswers: ['Berlin'],
    mode: 'learning' as const,
    choiceLimit: 'two' as const,
    attemptSeed: 'completed',
    onClose: vi.fn(),
    onRetry,
    onSaveAgain,
  };
  const { rerender } = render(
    <QuizResultsView {...common} saveState='saving' />,
  );
  let button = screen.getByRole('button', {
    name: 'Start another session',
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(onRetry).not.toHaveBeenCalled();
  rerender(<QuizResultsView {...common} saveState='failed' />);
  fireEvent.click(screen.getByRole('button', { name: 'Save result again' }));
  expect(onSaveAgain).toHaveBeenCalledOnce();
  rerender(<QuizResultsView {...common} saveState='saved' />);
  button = screen.getByRole('button', {
    name: 'Start another session',
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  expect(onRetry).toHaveBeenCalledOnce();
  rerender(<QuizResultsView {...common} saveState='saved' isStarting />);
  expect(
    (screen.getByRole('button', { name: 'Starting…' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});
