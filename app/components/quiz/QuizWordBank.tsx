import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  assembleWordBankAnswer,
  type QuizWordBank as QuizWordBankData,
  type WordBankToken,
} from '~/utils/quiz-word-bank';

type QuizWordBankProps = {
  bank: QuizWordBankData;
  originalAnswer: string;
  disabled: boolean;
  onAnswer: (answer: string) => void;
  onTypeInstead: () => void;
};

export const QuizWordBank = ({
  bank,
  originalAnswer,
  disabled,
  onAnswer,
  onTypeInstead,
}: QuizWordBankProps) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const reducedMotion = useReducedMotion();
  const tokensById = new Map(bank.tokens.map((token) => [token.id, token]));
  const selected = selectedIds
    .map((id) => tokensById.get(id))
    .filter((token): token is WordBankToken => Boolean(token));
  const updateSelection = (ids: string[]) => {
    setSelectedIds(ids);
    onAnswer(
      assembleWordBankAnswer(
        ids
          .map((id) => tokensById.get(id))
          .filter((token): token is WordBankToken => Boolean(token)),
        originalAnswer,
      ),
    );
  };
  return (
    <div className='mt-5 space-y-5'>
      <section
        aria-label='Your assembled answer'
        className='rounded-2xl border-2 border-[#d9ded0] bg-white p-3.5 shadow-sm sm:p-5'
      >
        <div className='flex items-center justify-between gap-2'>
          <div>
            <h3 className='text-sm font-bold text-[#303f32]'>Your answer</h3>
            <p className='mt-1 text-xs text-[#5e655a]'>
              Tap selected words to remove them.
            </p>
          </div>
          <div className='flex items-center gap-2'>
            <span
              aria-live='polite'
              className='rounded-full bg-[#eef4e5] px-2.5 py-1 text-xs font-bold text-[#46603d] tabular-nums'
            >
              {selected.length}/{bank.wordCount}
            </span>
            <button
              type='button'
              aria-label='Clear answer'
              title='Clear answer'
              disabled={disabled || !selected.length}
              onClick={() => updateSelection([])}
              className='grid size-9 place-items-center rounded-xl text-[#52624c] hover:bg-[#eff2ea] disabled:opacity-40'
            >
              <RotateCcw aria-hidden size={16} />
            </button>
          </div>
        </div>
        <div
          role='group'
          aria-label='Answer word slots'
          className='mt-4 flex min-h-14 flex-wrap items-end gap-x-2 gap-y-3 pb-2 sm:gap-x-3'
        >
          {Array.from({ length: bank.wordCount }, (_, index) => {
            const token = selected[index];
            return (
              <div
                key={index}
                className='flex min-h-12 max-w-full min-w-14 items-center justify-center border-b-2 border-[#9cb091] pb-1.5 sm:min-w-20'
              >
                {token ? (
                  <motion.button
                    type='button'
                    key={token.id}
                    initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    aria-label={`Remove ${token.text}`}
                    disabled={disabled}
                    onClick={() =>
                      updateSelection(
                        selectedIds.filter((id) => id !== token.id),
                      )
                    }
                    className='inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border border-[#a5bd96] bg-[#e6f0dc] px-3 py-1.5 text-left text-sm font-bold break-words text-[#303f32] shadow-[0_2px_0_#bacfac] hover:bg-[#d7e9c9] disabled:cursor-default sm:text-base'
                  >
                    <span className='min-w-0 break-words'>{token.text}</span>
                    {!disabled && (
                      <X size={14} className='shrink-0' aria-hidden />
                    )}
                  </motion.button>
                ) : (
                  <span
                    aria-label={`Empty word ${index + 1}`}
                    className='block h-10 w-14 sm:w-20'
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
      <section
        aria-label='Word bank'
        className='rounded-2xl bg-[#eaf0e3] p-3.5 sm:p-5'
      >
        <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
          <div>
            <h3 className='text-sm font-bold text-[#303f32]'>Word bank</h3>
            <p className='mt-1 text-xs text-[#5e655a]'>
              Tap the words in the correct order. Some words do not belong.
            </p>
          </div>
          {!disabled && (
            <button
              type='button'
              onClick={onTypeInstead}
              className='inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#46603d] underline underline-offset-2 hover:bg-white/60'
            >
              <Keyboard size={16} aria-hidden />
              Type instead
            </button>
          )}
        </div>
        <div
          role='group'
          aria-label='Available words'
          className='flex flex-wrap gap-2.5'
        >
          {bank.tokens.map((token) => {
            const used = selectedIds.includes(token.id);
            return (
              <motion.button
                type='button'
                key={token.id}
                aria-label={`Add ${token.text}`}
                disabled={disabled || used || selected.length >= bank.wordCount}
                aria-pressed={used}
                whileTap={
                  reducedMotion || disabled ? undefined : { scale: 0.95 }
                }
                onClick={() => {
                  if (!disabled && !used && selected.length < bank.wordCount) {
                    updateSelection([...selectedIds, token.id]);
                  }
                }}
                className={`min-h-11 max-w-full rounded-xl border-2 px-3.5 py-2 text-sm font-semibold break-words text-[#303f32] transition-colors focus-visible:ring-2 focus-visible:ring-[#5a774a] focus-visible:outline-none sm:px-4 sm:text-base ${used ? 'border-[#d5dfcc] bg-transparent text-[#77906a] opacity-40' : 'border-[#d0deca] bg-white shadow-[0_3px_0_#c7d6bf] enabled:hover:border-[#789c68] enabled:hover:bg-[#f9fcf6]'}`}
              >
                {token.text}
              </motion.button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
