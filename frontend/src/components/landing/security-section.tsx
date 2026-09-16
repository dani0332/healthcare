'use client';

import Link from 'next/link';
import { motion } from 'motion/react';

const commitments = [
  { title: 'Private By Design', body: 'Bank-level encryption on everything you store.' },
  { title: 'Role-Based Access', body: 'Your care circle sees only what you choose to share.' },
  { title: 'HIPAA-Aligned', body: 'Built with health data handling standards in mind.' },
  { title: 'Your Data, Your Export', body: 'Take your records with you, any time.' },
];

export function SecuritySection() {
  return (
    <motion.section initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="bg-[#E1F0E4] py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
        <motion.h2 variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }} className="text-[30px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[40px]">
          Built For The Weight Of What You&apos;re Managing
        </motion.h2>
        <motion.p variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }} className="mt-3 text-[14px] leading-[1.55] text-[#5C6D5F]">
          Your family&apos;s health information deserves real care, not an afterthought.
        </motion.p>

        <div className="mt-12 grid gap-8 text-left sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {commitments.map((commitment) => (
            <motion.article key={commitment.title} variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.55 } } }} className="border-t border-[#c5ddca] pt-5">
              <h3 className="text-[20px] font-semibold text-[#1E2E28]">{commitment.title}</h3>
              <p className="mt-3 text-[14px] leading-[1.55] text-[#5C6D5F]">{commitment.body}</p>
            </motion.article>
          ))}
        </div>

        {/* <motion.div variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }} className="mt-10">
          <Link href="/signup" className="inline-flex items-center justify-center rounded-[4px] bg-[#108135] px-8 py-3 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#0D6D2D]">
            Start for Free Today
          </Link>
        </motion.div> */}
      </div>
    </motion.section>
  );
}
