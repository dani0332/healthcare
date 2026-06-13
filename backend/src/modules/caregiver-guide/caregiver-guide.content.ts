export interface CaregiverGuideChecklistItem {
  id: string;
  title: string;
  explanation: string;
  whyItMatters: string;
  proTip?: string;
  kinCareFeature?: 'medications' | 'documents' | 'qr-card' | 'circle';
}

export interface CaregiverGuideChecklistCategory {
  id: string;
  title: string;
  description: string;
  icon: string;
  items: CaregiverGuideChecklistItem[];
}

export interface CaregiverGuideResource {
  id: string;
  name: string;
  description: string;
  whenToUse: string;
  url: string;
  category: 'government' | 'eldercare' | 'legal_financial' | 'policy';
}

export const CAREGIVER_GUIDE_CHECKLIST_CATEGORIES: CaregiverGuideChecklistCategory[] = [
  {
    id: 'legal',
    title: 'Legal & Financial Foundations',
    description: 'These steps must be taken while your loved one still has capacity to sign documents.',
    icon: '⚖️',
    items: [
      {
        id: 'poa',
        title: 'Establish Power of Attorney (POA)',
        explanation: 'Work with an attorney to establish both a Financial POA and a Healthcare POA (also called a Healthcare Proxy).',
        whyItMatters: 'Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.',
        proTip: 'These are two separate documents. Many families get the healthcare one but forget the financial one. You need both.',
      },
      {
        id: 'advance_directive',
        title: 'Create an Advance Healthcare Directive',
        explanation: 'Help your loved one document their wishes for end-of-life care, resuscitation, and life support in a legally recognized Advance Directive.',
        whyItMatters: 'Without this document, medical teams must default to aggressive intervention. It protects you from making these decisions without guidance.',
        proTip: 'Some states require specific forms for this to be legally valid. Search "[your state] advance directive form" for the official version.',
      },
      {
        id: 'estate_planning',
        title: 'Review and Update Estate Planning Documents',
        explanation: 'Confirm that a current will or trust exists and that beneficiaries on all financial accounts are up to date.',
        whyItMatters: 'Outdated beneficiary designations can override even a carefully written estate plan. A 20-year-old will may not reflect current assets.',
        proTip: 'Beneficiary designations on retirement accounts and life insurance supersede what is written in a will. Check these separately.',
      },
      {
        id: 'financial_accounts',
        title: 'Organize Financial Accounts and Documents',
        explanation: 'Create a master list of all bank accounts, investment accounts, insurance policies, debts, and income sources with account numbers and contact information.',
        whyItMatters: 'Not knowing where accounts are can delay access to funds needed for care. This list also helps if you ever need to apply for Medicaid.',
        proTip: 'Store this document securely in WellunaCare\'s document vault or encrypted digital storage. Never email it.',
        kinCareFeature: 'documents',
      },
      {
        id: 'trusted_contact',
        title: 'Add Yourself as a Trusted Contact',
        explanation: 'Contact each financial institution and ask to be added as a trusted contact or authorized agent on accounts.',
        whyItMatters: 'This allows the institution to contact you if they suspect fraud or the account holder is vulnerable. Many banks now offer this as standard.',
      },
    ],
  },
  {
    id: 'medical',
    title: 'Medical & Healthcare Setup',
    description: 'Getting ahead of paperwork and permissions saves hours of frustration at the worst possible moments.',
    icon: '🏥',
    items: [
      {
        id: 'hipaa_release',
        title: 'Get Added as an Authorized Contact with All Physicians',
        explanation: 'Have your loved one sign a HIPAA release form at each doctor\'s office adding you as an authorized contact.',
        whyItMatters: 'Without this, doctors legally cannot speak to you about your loved one\'s condition — even in an emergency phone call.',
        proTip: 'This must be done at each practice separately. A release at the primary care doctor does not carry over to specialists or the hospital.',
      },
      {
        id: 'medication_list',
        title: 'Build and Maintain a Complete Medication List',
        explanation: 'Document every medication including dosage, frequency, prescribing doctor, and pharmacy. Review and update it at every appointment.',
        whyItMatters: 'Medication errors are one of the leading causes of preventable harm in elderly patients. ER doctors rely on this list when your loved one cannot communicate.',
        proTip: 'Use WellunaCare\'s medication tracker to keep this current and accessible. The emergency QR card makes this available to first responders instantly.',
        kinCareFeature: 'medications',
      },
      {
        id: 'medical_records',
        title: 'Consolidate Medical Records',
        explanation: 'Request copies of recent medical records, lab results, imaging reports, and specialist notes. Ask about patient portal access for each provider.',
        whyItMatters: 'Having records on hand speeds up specialist referrals, prevents duplicate testing, and gives you a baseline when something changes.',
        kinCareFeature: 'documents',
      },
      {
        id: 'insurance',
        title: 'Understand Insurance Coverage',
        explanation: 'Review Medicare coverage (Parts A, B, C, D), any supplemental policies, and retiree coverage. Know what is covered and what the out-of-pocket limits are.',
        whyItMatters: 'Unexpected bills are one of the top financial stressors for caregiving families. Understanding coverage before a hospitalization prevents devastating surprises.',
        proTip: 'Medicare open enrollment runs October 15 – December 7 annually. Plan changes can significantly affect costs.',
      },
      {
        id: 'care_coordinator',
        title: 'Identify a Primary Care Coordinator',
        explanation: 'Designate one physician as the central coordinator for all specialist care and ask them to be the point of contact for reconciling recommendations.',
        whyItMatters: 'Elderly patients often see 5–10 specialists who do not communicate with each other. Someone must own the full picture.',
      },
    ],
  },
  {
    id: 'digital',
    title: 'Digital & Account Management',
    description: 'Small changes now prevent major crises when cognitive function changes.',
    icon: '💻',
    items: [
      {
        id: 'ebills',
        title: 'Switch Bills to E-Delivery and Auto-Pay',
        explanation: 'Convert utility bills, insurance premiums, and subscription services to paperless delivery and set up auto-pay where appropriate.',
        whyItMatters: 'Missed paper bills and lapsed payments are extremely common when a loved one\'s cognitive function changes. Auto-pay eliminates this risk.',
        proTip: 'Set auto-pay to a credit card you monitor rather than direct debit — this gives you fraud protection and a consolidated record.',
      },
      {
        id: 'password_manager',
        title: 'Centralize Logins with a Password Manager',
        explanation: 'Help your loved one use a reputable password manager such as 1Password or Bitwarden to store account credentials securely.',
        whyItMatters: 'Being locked out of email, bank accounts, or insurance portals during a crisis wastes time you do not have.',
        proTip: 'Do not keep passwords in a notebook or spreadsheet. These are common targets for financial elder abuse.',
      },
      {
        id: 'account_monitoring',
        title: 'Set Up Account and Credit Monitoring',
        explanation: 'Enroll your loved one in a free credit monitoring service and set up transaction alerts on all financial accounts.',
        whyItMatters: 'Elderly adults are disproportionately targeted by financial fraud and scams. Early detection prevents major losses.',
      },
      {
        id: 'junk_mail',
        title: 'Reduce Paper Clutter and Junk Mail',
        explanation: 'Register at DMAchoice.org to reduce unsolicited mail. Opt out of pre-screened credit offers at OptOutPrescreen.com.',
        whyItMatters: 'Excessive mail overwhelms many elderly adults and creates privacy risks. Unsolicited credit offers are vectors for identity theft.',
      },
    ],
  },
  {
    id: 'home',
    title: 'Home & Safety',
    description: 'Falls are the leading cause of injury-related death in adults over 65. Most happen at home.',
    icon: '🏠',
    items: [
      {
        id: 'home_safety',
        title: 'Conduct a Basic Home Safety Audit',
        explanation: 'Walk through the home and assess fall risks, lighting, bathroom safety, and accessibility. Address the highest-risk items first.',
        whyItMatters: 'Prevention is dramatically cheaper and less traumatic than treatment. Most falls are preventable.',
        proTip: 'Your local Area Agency on Aging may offer free or low-cost home safety assessments.',
      },
      {
        id: 'emergency_contacts',
        title: 'Create and Post an Emergency Contacts List',
        explanation: 'Print a clearly readable list of emergency contacts and post it in a visible location — typically on the refrigerator or near the front door.',
        whyItMatters: 'First responders look for this list. So do neighbors or home health aides if something happens when you are not present.',
        proTip: 'Use WellunaCare\'s emergency QR card as the digital complement — first responders can scan it for medical information immediately.',
        kinCareFeature: 'qr-card',
      },
      {
        id: 'medical_alert',
        title: 'Evaluate Medical Alert Systems',
        explanation: 'Consider a wearable medical alert device if your loved one spends time alone. Options include Life Alert, Medical Guardian, or Apple Watch with fall detection.',
        whyItMatters: 'The average time before a fallen elderly adult is found without an alert system is 11 hours. Alert systems dramatically reduce this window.',
      },
    ],
  },
  {
    id: 'communication',
    title: 'Communication & Coordination',
    description: 'Ambiguous roles lead to duplicated effort, dropped tasks, and family conflict.',
    icon: '👥',
    items: [
      {
        id: 'family_roles',
        title: 'Align Family Members on Roles Early',
        explanation: 'Hold a family meeting to clearly assign responsibilities: who manages medical appointments, who handles finances, who provides day-to-day support.',
        whyItMatters: 'Written role clarity prevents conflict at the worst possible time.',
        proTip: 'Use WellunaCare\'s Care Circle to formalize roles digitally. This gives everyone visibility without requiring constant group texts.',
        kinCareFeature: 'circle',
      },
      {
        id: 'care_plan',
        title: 'Create a Basic Care Plan Document',
        explanation: 'Document the current care situation: diagnosis summary, daily routine, dietary restrictions, mobility limitations, and preferences.',
        whyItMatters: 'When a new home health aide, neighbor, or family member steps in, they need a fast orientation. This document is that orientation.',
        proTip: 'Store this in WellunaCare\'s document vault and keep it updated after major medical changes.',
        kinCareFeature: 'documents',
      },
      {
        id: 'caregiver_limits',
        title: 'Set Expectations Early — Including Your Own Limits',
        explanation: 'Be honest about how much care you can realistically provide. Identify what tasks will require professional help and begin researching those options.',
        whyItMatters: 'Caregiver burnout is one of the most predictable and preventable crises in eldercare. The caregivers who fare best plan for limits before they hit them.',
        proTip: 'Respite care is available through many programs. Ask your local Area Agency on Aging what is available.',
      },
    ],
  },
];

export const CAREGIVER_GUIDE_RESOURCES: CaregiverGuideResource[] = [
  {
    id: 'medicare',
    name: 'Medicare',
    description: 'Official source for all Medicare coverage questions, plan comparison, and enrollment.',
    whenToUse: 'Compare Part D drug plans annually, find participating providers, understand coverage before a procedure.',
    url: 'https://medicare.gov',
    category: 'government',
  },
  {
    id: 'medicaid',
    name: 'Medicaid',
    description: 'Federal and state program providing health coverage for low-income individuals. Benefits vary by state.',
    whenToUse: 'Understanding long-term care funding options and nursing home coverage eligibility.',
    url: 'https://medicaid.gov',
    category: 'government',
  },
  {
    id: 'ssa',
    name: 'Social Security Administration',
    description: 'Managing Social Security benefits, applying for disability benefits, and understanding survivor benefits.',
    whenToUse: 'Benefit verification, applying for additional benefits, reporting changes.',
    url: 'https://ssa.gov',
    category: 'government',
  },
  {
    id: 'benefits_gov',
    name: 'Benefits.gov',
    description: 'A federal database of benefit programs across all federal agencies.',
    whenToUse: 'Discovering financial assistance programs your loved one may qualify for.',
    url: 'https://benefits.gov',
    category: 'government',
  },
  {
    id: 'eldercare_locator',
    name: 'Eldercare Locator',
    description: 'Free public service connecting caregivers to local services including meal delivery, transportation, legal aid, and respite care.',
    whenToUse: 'Finding local services quickly. This should be one of the first calls you make.',
    url: 'https://eldercare.acl.gov',
    category: 'eldercare',
  },
  {
    id: 'aarp',
    name: 'AARP',
    description: 'Extensive caregiver resources including guides, legal tools, local programs, and a caregiver helpline.',
    whenToUse: 'Practical guides, caregiver community support, and policy updates affecting seniors.',
    url: 'https://aarp.org',
    category: 'eldercare',
  },
  {
    id: 'nia',
    name: 'National Institute on Aging',
    description: 'Evidence-based health information from the National Institutes of Health on aging-related conditions.',
    whenToUse: 'Understanding diagnoses, treatment options, and age-related health changes.',
    url: 'https://nia.nih.gov',
    category: 'eldercare',
  },
  {
    id: 'caregiver_action',
    name: 'Caregiver Action Network',
    description: 'Resources specifically for family caregivers including education, peer support, and advocacy.',
    whenToUse: 'Caregiver burnout support and finding peer communities.',
    url: 'https://caregiveraction.org',
    category: 'eldercare',
  },
  {
    id: 'fca',
    name: 'Family Caregiver Alliance',
    description: 'Detailed fact sheets on specific conditions and caregiving topics. One of the most comprehensive caregiver-focused resources available.',
    whenToUse: 'Condition-specific caregiving guidance and legal and financial planning resources.',
    url: 'https://caregiver.org',
    category: 'eldercare',
  },
  {
    id: 'naela',
    name: 'National Academy of Elder Law Attorneys',
    description: 'Find attorneys who specialize in elder law including estate planning, Medicaid planning, and guardianship.',
    whenToUse: 'Finding a qualified attorney for POA, trusts, and estate planning.',
    url: 'https://naela.org',
    category: 'legal_financial',
  },
  {
    id: 'cfpb',
    name: 'CFPB — Money Smart for Older Adults',
    description: 'Free resources for protecting older adults from financial exploitation and planning for financial security.',
    whenToUse: 'Financial safety, scam prevention, and account management guidance.',
    url: 'https://consumerfinance.gov/consumer-tools/educator-tools/resources-for-older-adults/',
    category: 'legal_financial',
  },
  {
    id: 'aarp_policy',
    name: 'AARP Public Policy Institute',
    description: 'Plain-language summaries of legislation and policy changes affecting seniors.',
    whenToUse: 'Staying current on legislative changes affecting Medicare, Medicaid, and caregiver benefits.',
    url: 'https://aarp.org/ppi',
    category: 'policy',
  },
  {
    id: 'kff',
    name: 'Kaiser Family Foundation',
    description: 'In-depth Medicare and Medicaid policy analysis from a nonpartisan health policy research organization.',
    whenToUse: 'Understanding policy changes and their practical impact on coverage and costs.',
    url: 'https://kff.org',
    category: 'policy',
  },
];

export const CAREGIVER_GUIDE_RESOURCE_CATEGORY_LABELS: Record<CaregiverGuideResource['category'], string> = {
  government: 'Government & Official',
  eldercare: 'Eldercare & Caregiving',
  legal_financial: 'Legal & Financial',
  policy: 'Policy & Legislation',
};

export const CAREGIVER_GUIDE_TOTAL_ITEMS = CAREGIVER_GUIDE_CHECKLIST_CATEGORIES.reduce(
  (sum, category) => sum + category.items.length,
  0,
);
