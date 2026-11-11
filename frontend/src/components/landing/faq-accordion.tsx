'use client';

import clsx from 'clsx';
import { useState, type ReactNode } from 'react';

export type FaqAccordionItem = {
  question: string;
  answer: ReactNode;
};

type FaqAccordionProps = {
  faqs: FaqAccordionItem[];
};

export function FaqAccordion({ faqs }: FaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="space-y-3">
      {faqs.map((faq, index) => {
        const isOpen = openIndex === index;
        const panelId = `faq-answer-${index}`;

        return (
          <article
            key={faq.question}
            className={clsx(
              'overflow-hidden rounded-xl border bg-white transition-[border-color,box-shadow] duration-300 ease-out',
              isOpen
                ? 'border-[#BFD9C6] shadow-[0_8px_22px_rgba(26,46,34,0.07)]'
                : 'border-[#DCE8E0] shadow-none',
            )}
          >
            <h2>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
                className="flex w-full items-center justify-between gap-5 px-5 py-5 text-left text-base font-semibold text-[#1E2E28] transition-colors hover:bg-[#FAFCFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#108135] sm:px-6"
              >
                <span>{faq.question}</span>
                <span
                  className={clsx(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF5ED] text-lg font-normal leading-none text-[#108135] transition-transform duration-300 ease-out',
                    isOpen && 'rotate-45',
                  )}
                  aria-hidden
                >
                  +
                </span>
              </button>
            </h2>

            <div
              id={panelId}
              role="region"
              aria-hidden={!isOpen}
              className={clsx(
                'grid transition-[grid-template-rows,opacity] duration-300 ease-out',
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0',
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="border-t border-[#E8F0EA] px-5 pb-5 pt-4 text-sm leading-7 text-[#5C6D5F] sm:px-6">
                  {faq.answer}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
