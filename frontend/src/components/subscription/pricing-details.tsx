'use client';

import { useState } from 'react';

type Feature = {
  name: string;
  description: string;
};

const features: Feature[] = [
  {
    name: 'Role-based access controls',
    description: 'Choose what each person can see and do, such as view-only for a cousin and full access for a co-caregiver.',
  },
  {
    name: 'Unlimited medications with FDA autocomplete',
    description: 'Add as many medications as you need. As you type, Welluna suggests names from official FDA drug data, so there’s less typing and fewer mistakes.',
  },
  {
    name: 'Drug interaction checker',
    description: 'Flags possible interactions between a person’s medications using FDA data. It’s a helpful check, not a substitute for advice from a doctor or pharmacist.',
  },
  {
    name: 'Full appointment and vitals history',
    description: 'See every past and upcoming appointment, plus readings like blood pressure and blood sugar over time.',
  },
  {
    name: 'Adherence tracking',
    description: 'See at a glance whether medications are being taken as scheduled.',
  },
  {
    name: 'Preventive care tracking',
    description: 'Get reminders for recommended screenings and checkups, based on guidelines from groups like the USPSTF and CDC.',
  },
  {
    name: 'Shared appointment calendar',
    description: 'One calendar showing everyone’s appointments, so nothing is missed or double-booked.',
  },
  {
    name: 'Tasks and care reminders',
    description: 'Create shared to-dos and reminders, like picking up a prescription, and see who’s handling what.',
  },
  {
    name: 'Contacts management',
    description: 'Keep doctors, specialists, pharmacies, and other key contacts together for each profile.',
  },
  {
    name: 'Cross-profile care coordination',
    description: 'If you care for more than one person, see and manage everyone’s needs in one place without switching back and forth.',
  },
  {
    name: 'Advanced analytics and trends',
    description: 'Charts that show how vitals and care activity change over time.',
  },
  {
    name: 'Printable care reports',
    description: 'Create a clean summary of vitals, medications, and history to bring to appointments.',
  },
  {
    name: 'PDF export',
    description: 'Export information as a PDF to share with a doctor or family member.',
  },
  {
    name: 'Audit logs',
    description: 'A record of who viewed or changed information, so you always know what happened and when.',
  },
  {
    name: 'LunaTag™ for every profile',
    description: 'A QR emergency card for each person you manage. It gives first responders key health information when scanned, and you’re emailed whenever it’s opened.',
  },
];

const faqs = [
  {
    question: 'How does the free trial work?',
    answer: 'Every plan starts with a 14-day free trial, and no credit card is needed.',
  },
  {
    question: 'Can I change plans or cancel?',
    answer: 'Yes. Upgrades take effect immediately. If you downgrade or cancel, you keep access to your existing data.',
  },
  {
    question: 'What’s the difference between a care profile and a Care Circle member?',
    answer: 'A care profile is a person you care for. A Care Circle member is a person who helps care for them. Caregivers count toward your Care Circle, not your care profiles.',
  },
  {
    question: 'Do Care Circle members need their own account or plan?',
    answer: 'They create a free account from your invite. Only the main account holder pays, and your Care Circle limit applies to the whole account.',
  },
];

function CheckIcon() {
  return (
    <svg aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#108135]" viewBox="0 0 20 20" fill="none">
      <path d="m4.5 10.25 3.2 3.2 7.8-7.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 9.25v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="6.25" r=".85" fill="currentColor" />
    </svg>
  );
}

function Avatar({ children, tone = 'profile' }: { children: string; tone?: 'profile' | 'circle' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${
        tone === 'profile' ? 'bg-[#2D753E]' : 'bg-[#4A955C]'
      }`}
    >
      {children}
    </span>
  );
}

export function PricingDetails() {
  const [activeCountTab, setActiveCountTab] = useState<'profile' | 'circle'>('profile');
  const [activeFeature, setActiveFeature] = useState<string | null>(null);

  return (
    <>
      <section className="bg-white px-4 py-16 sm:px-5 sm:py-20 lg:px-6 lg:py-24">
        <div className="mx-auto w-full max-w-[1114px]">
          <div className="text-center">
            <h2 className="text-[34px] font-semibold leading-[1.08] tracking-[-1px] text-[#1E2E28] sm:text-[38px]">Who counts as what?</h2>
            <p className="mt-2 text-[16px] leading-7 text-[#40554C] sm:text-[18px]">Plans are sized by the people you care for and the people who help.</p>
          </div>

          <div role="tablist" aria-label="Care plan count types" className="mt-7 grid gap-6 md:grid-cols-2">
            <button
              id="count-tab-profile"
              type="button"
              role="tab"
              aria-selected={activeCountTab === 'profile'}
              aria-controls="count-example-panel"
              tabIndex={activeCountTab === 'profile' ? 0 : -1}
              onClick={() => setActiveCountTab('profile')}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                  event.preventDefault();
                  setActiveCountTab('circle');
                  document.getElementById('count-tab-circle')?.focus();
                }
              }}
              className={`min-h-[194px] rounded-[18px] border p-[26px] text-left outline-none transition focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-3 ${
                activeCountTab === 'profile'
                  ? 'border-[#D4E5D7] bg-[#E7F1E7]'
                  : 'border-[#D9E3DD] bg-white hover:bg-[#F7FBF8]'
              }`}
            >
              <p className="text-[13px] font-bold uppercase tracking-[1.2px] text-[#245F3C]">Care profile</p>
              <h3 className="mt-2 text-[24px] font-semibold leading-[30px] tracking-[-0.45px] text-[#1E2E28]">Someone you care for</h3>
              <p className="mt-2 text-[16px] leading-6 text-[#40554C]">Each care profile holds one person’s medications, appointments, vitals, contacts and LunaTag. Think of it as their care file.</p>
            </button>
            <button
              id="count-tab-circle"
              type="button"
              role="tab"
              aria-selected={activeCountTab === 'circle'}
              aria-controls="count-example-panel"
              tabIndex={activeCountTab === 'circle' ? 0 : -1}
              onClick={() => setActiveCountTab('circle')}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActiveCountTab('profile');
                  document.getElementById('count-tab-profile')?.focus();
                }
              }}
              className={`min-h-[194px] rounded-[18px] border p-[26px] text-left outline-none transition focus-visible:ring-2 focus-visible:ring-[#108135] focus-visible:ring-offset-3 ${
                activeCountTab === 'circle'
                  ? 'border-[#D4E5D7] bg-[#E7F1E7]'
                  : 'border-[#D9E3DD] bg-white hover:bg-[#F7FBF8]'
              }`}
            >
              <p className="text-[13px] font-bold uppercase tracking-[1.2px] text-[#245F3C]">Care Circle member</p>
              <h3 className="mt-2 text-[24px] font-semibold leading-[30px] tracking-[-0.45px] text-[#1E2E28]">Someone who helps</h3>
              <p className="mt-2 text-[16px] leading-6 text-[#40554C]">Family, friends and professional caregivers you invite. Each member creates their own account from your invite. Only the main account holder pays.</p>
            </button>
          </div>

          <article
            id="count-example-panel"
            role="tabpanel"
            aria-labelledby={`count-tab-${activeCountTab}`}
            className="mt-7 rounded-[18px] border border-[#D9E3DD] bg-white px-7 py-6 sm:px-8 sm:py-7"
          >
            <h3 className="text-[20px] font-semibold leading-7 tracking-[-0.3px] text-[#1E2E28]">Example: Maria on the Solo plan</h3>

            {activeCountTab === 'profile' ? (
              <div>
                <p className="mt-4 text-[14px] font-semibold leading-5 text-[#40554C]">Care profiles: 1 of 1</p>
                <div className="mt-3 flex items-center gap-3">
                  <Avatar>M</Avatar>
                  <span className="text-[16px] leading-6 text-[#1E2E28]">Mom, the person Maria cares for</span>
                </div>
              </div>
            ) : (
              <div>
                <p className="mt-4 text-[14px] font-semibold leading-5 text-[#40554C]">Care Circle members: 3 of 5</p>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
                  <div className="flex items-center gap-3"><Avatar tone="circle">Ma</Avatar><span className="text-[16px] leading-6 text-[#1E2E28]">Maria, caregiver</span></div>
                  <div className="flex items-center gap-3"><Avatar tone="circle">B</Avatar><span className="text-[16px] leading-6 text-[#1E2E28]">Her brother</span></div>
                  <div className="flex items-center gap-3"><Avatar tone="circle">A</Avatar><span className="text-[16px] leading-6 text-[#1E2E28]">Home aide</span></div>
                </div>
                <p className="mt-4 border-t border-[#E0E8E3] pt-4 text-[15px] leading-6 text-[#40554C]">Care Circle limits cover your whole account, across all care profiles.</p>
              </div>
            )}
          </article>
        </div>
      </section>

      <section id="features" className="mx-auto w-full max-w-[1220px] px-4 py-16 sm:px-5 sm:py-20 lg:px-6 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#108135]">Every plan includes</p>
          <h2 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-1px] text-[#1E2E28] sm:text-[46px]">Everything you need, in every plan</h2>
          <p className="mt-4 text-[16px] leading-7 text-[#5C6D5F] sm:text-[18px]">Tap or hover any feature to see what it means.</p>
        </div>

        <div className="relative mt-10 grid overflow-visible rounded-[18px] border border-[#DCEBE0] bg-white md:grid-cols-2 md:divide-x md:divide-[#E5EEE8]">
          {features.map((feature, index) => {
            const tooltipId = `pricing-feature-${index}`;
            const isOpen = activeFeature === tooltipId;

            return (
              <div
                key={feature.name}
                className="relative border-b border-[#E5EEE8] p-0 last:border-b-0 md:[&:nth-child(odd)]:border-r md:[&:nth-last-child(-n+3)]:border-b-0"
                onMouseEnter={() => setActiveFeature(tooltipId)}
                onMouseLeave={() => setActiveFeature((current) => (current === tooltipId ? null : current))}
              >
                <button
                  type="button"
                  aria-describedby={isOpen ? tooltipId : undefined}
                  aria-expanded={isOpen}
                  onClick={() => setActiveFeature((current) => (current === tooltipId ? null : tooltipId))}
                  onFocus={() => setActiveFeature(tooltipId)}
                  onBlur={() => setActiveFeature((current) => (current === tooltipId ? null : current))}
                  className="flex min-h-[76px] w-full items-start gap-3 px-5 py-5 text-left outline-none transition hover:bg-[#F7FBF8] focus-visible:bg-[#F7FBF8] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#108135] sm:px-7"
                >
                  <CheckIcon />
                  <span className="min-w-0 flex-1 pt-0.5 text-[14px] font-medium leading-6 text-[#1E2E28]">{feature.name}</span>
                  <span className={`mt-1 shrink-0 text-[#60766A] transition ${isOpen ? 'text-[#108135]' : ''}`}><InfoIcon /></span>
                </button>
                {isOpen ? (
                  <div id={tooltipId} role="tooltip" className="pointer-events-none absolute left-5 right-5 top-full z-50 mt-0 rounded-[10px] bg-[#1E2E28] px-4 py-3 text-[13px] leading-6 text-white shadow-[0_12px_28px_rgba(30,46,40,0.22)] sm:left-7 sm:right-7">
                    {feature.description}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section id="faq" className="bg-[#F7FBF8] px-4 py-16 sm:px-5 sm:py-20 lg:px-6 lg:py-24">
        <div className="mx-auto w-full max-w-[1220px]">
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#108135]">Questions</p>
            <h2 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-1px] text-[#1E2E28] sm:text-[46px]">Common questions</h2>
          </div>
          <div className="mt-10 overflow-hidden rounded-[18px] border border-[#DCEBE0] bg-white">
            {faqs.map((faq) => (
              <article key={faq.question} className="border-b border-[#E5EEE8] px-6 py-7 last:border-b-0 sm:px-9">
                <h3 className="text-[17px] font-semibold leading-7 text-[#1E2E28]">{faq.question}</h3>
                <p className="mt-2 max-w-4xl text-[15px] leading-7 text-[#5C6D5F]">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
