'use client';

import { motion } from 'motion/react';

const conversations = [
  {
    question: "Did Mom take her blood pressure medication today?",
    answer:
      "Asked for the third time this week, because nobody&apos;s actually sure.",
  },
  {
    question:
      "Wait, when is Dad's cardiologist appointment Tuesday or Thursday?",
    answer: "Nobody wrote it down anywhere everyone can see.",
  },
  {
    question: "Does the new aide even know about her allergies?",
    answer: "Someone meant to tell her. Nobody's sure if they did.",
  },
];


export function FamiliarSection() {
  return (
    <motion.section initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="relative overflow-hidden bg-[radial-gradient(ellipse_75%_100%_at_0%_50%,rgba(225,240,228,0.48),rgba(255,255,255,0)_72%)] py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
        <motion.h2 variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }} className="text-[32px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[40px]">
          If This Sounds Familiar...
        </motion.h2>
        <motion.p variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }} className="mt-3 max-w-[620px] text-[14px] leading-[1.55] text-[#5C6D5F]">
          Caregiving is hard enough. Keeping track of it shouldn&apos;t be a second job.
        </motion.p>

        <div className="mt-10 space-y-3 sm:mt-12 sm:space-y-4">
          {conversations.map((conversation, index) => (
            <motion.article key={`${conversation}-${index}`} variants={{ hidden: { opacity: 0, x: -18 }, visible: { opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } }} className={`rounded-[8px] border border-[#E6EDEB] bg-[#FBFCFB] p-5 sm:p-7 lg:w-[68%] ${index === 1 ? 'lg:ml-[16%]' : ''} ${index === 2 ? 'lg:ml-[32%]' : ''}`}>
              <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[20px] font-medium italic leading-[1.45] text-[#1E2E28]">
                &quot;{conversation.question}&quot;
              </p>
              <p className="mt-5 border-t border-[#E6EDEB] pt-4 text-[12px] leading-[1.5] text-[#1E2E28]">
                &quot;{conversation.answer}&quot;
              </p>
            </motion.article>
          ))}
        </div>

        <motion.p variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { delay: 0.25 } } }} className="mt-8 text-[14px] leading-[1.6] text-[#1E2E28]">
          None of this is because your family doesn&apos;t care. It&apos;s because there&apos;s no single place where care actually lives.
        </motion.p>
      </div>
    </motion.section>
  );
}
