'use client';

import { motion } from 'motion/react';

const careModes = [
  { title: 'Managing Your Own Health', body: 'One clear record. Stop repeating your history at every appointment.' },
  { title: 'Caring For A Partner', body: 'Shared visibility, so neither of you is carrying it alone.' },
  { title: 'Coordinating For A Parent', body: 'Near or far, the family group chat finally gets organized.' },
];

export function CareModesSection() {
  return (
    <motion.section initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="bg-[#F7FBF8] py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
          <motion.h2 variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }} className="max-w-[450px] text-[32px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[40px]">
            However Care Shows Up In Your Life
          </motion.h2>
          <motion.p variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }} className="max-w-[420px] text-[20px] leading-[1.55] text-[#5C6D5F] lg:pt-1">
            <b>Welluna </b>adapts to what you&apos;re managing, not the other way around.
          </motion.p>
        </div>

        <div className="mt-10 grid gap-4 sm:mt-12 md:grid-cols-3">
          {careModes.map((mode) => (
            <motion.article key={mode.title} variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } }} className="rounded-[12px] border border-[#E6EDEB] bg-white p-6 shadow-[0_12px_30px_rgba(30,46,40,0.03)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#9BC9A8] hover:bg-[#F5FBF6] hover:shadow-[0_14px_30px_rgba(30,90,50,0.12)] sm:p-7">
              <h3 className="text-[20px] font-semibold leading-[1.3] text-[#1E2E28]">{mode.title}</h3>
              <p className="mt-4 text-[14px] leading-[1.55] text-[#5C6D5F]">{mode.body}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
