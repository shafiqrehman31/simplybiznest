import { DEFAULT_WHATSAPP_NUMBER } from '../lib/whatsapp';
import { BlogPost, InventorySlot, NavMenuItem, SiteConfig } from '../types';

export const DEFAULT_HEADER_LOGO = '/assets/aistudio/Simply-Biz-Nest-Logo_466db8b5.png';
export const DEFAULT_FOOTER_LOGO = '/assets/aistudio/Simply-Biz-Nest-Logo-white_388cc198.png';
export const DEFAULT_FAVICON = '/assets/aistudio/Logo-Icon__1__9b30d666.png';

export const OFFICE_ADDRESS =
  'Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai';
export const OFFICE_HOURS = 'Monday to Friday, 9:00 AM – 6:00 PM (GST)';
export const SITE_EMAIL = 'info@simplybiznest.com';
export const LEGAL_LINE =
  'Simply Biz Nest is a Trading Style of ATMOSAN LIMITED Company Number-12690000';
export const SITE_DISCLAIMER =
  'SimplyBizNest is a private business consultancy. We are not a government office and do not issue licences, visas or official documents.';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'SimplyBizNest',
  headerLogoUrl: DEFAULT_HEADER_LOGO,
  footerLogoUrl: DEFAULT_FOOTER_LOGO,
  faviconUrl: DEFAULT_FAVICON,
  heroHeadline: 'Starting a Business in the UAE, Made Simple',
  heroSubheadline:
    'SimplyBizNest helps founders understand their options before they commit. We explain company formation, Free Zone and Mainland, tax and banking in plain English, so you know exactly what to plan for.',
  whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
  contactEmail: SITE_EMAIL,
  promoNotice: '',
  zeroVisaPriceAed: 0,
  oneVisaPriceAed: 0,
  mainlandPriceAed: 0,
  socialLinkedin: 'https://www.linkedin.com/company/simplybiznest',
  socialInstagram: 'https://www.instagram.com/simplybiznest',
  socialFacebook: 'https://www.facebook.com/simplybiznest',
  socialX: 'https://x.com/simplybiznest',
  socialYoutube: 'https://www.youtube.com/@simplybiznest',
};

export interface RouteMeta {
  slug: string;
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
}

export const SITE_ROUTES: Record<string, RouteMeta> = {
  home: {
    slug: 'home',
    path: '/',
    title: 'SimplyBizNest | Business Consultancy & Company Formation Advice in Dubai',
    description:
      'Starting a business in the UAE? SimplyBizNest explains your options in plain English: company formation advice, Free Zone vs Mainland, tax and banking. Get free advice.',
  },
  'free-zone-vs-mainland': {
    slug: 'free-zone-vs-mainland',
    path: '/free-zone-vs-mainland',
    title: 'Free Zone vs Mainland in Dubai: The Simple Guide | SimplyBizNest',
    description:
      'Free Zone or Mainland? A simple guide to ownership, local trading, office needs and tax in Dubai, plus free advice for your business.',
  },
  'business-consultancy-services': {
    slug: 'business-consultancy-services',
    path: '/business-consultancy-services',
    title: 'Business Consultancy Services in Dubai | Company Formation Advice | SimplyBizNest',
    description:
      'Company formation advice, licence guidance, setup cost assessment, business plans, tax and banking advice for UAE founders. Get free advice from SimplyBizNest.',
  },
  'tax-advisory': {
    slug: 'tax-advisory',
    path: '/tax-advisory',
    title: 'Tax Consultant Dubai: Corporate Tax & VAT Made Simple | SimplyBizNest',
    description:
      'Corporate tax and VAT in the UAE, explained simply. Find out what applies to your business with a free tax check from SimplyBizNest.',
  },
  'banking-guidance': {
    slug: 'banking-guidance',
    path: '/banking-guidance',
    title: 'Best Business Bank Account in the UAE: Simple Guide | SimplyBizNest',
    description:
      'Digital or traditional bank? Learn which UAE business bank may suit you and what documents to prepare. Free bank document review.',
  },
  guides: {
    slug: 'guides',
    path: '/guides',
    title: 'Simple Guides to Starting a Business in the UAE | SimplyBizNest',
    description:
      'Plain-English guides covering Free Zone vs Mainland, UAE corporate tax, what banks ask for, and the questions to answer before you start.',
  },
  about: {
    slug: 'about',
    path: '/about',
    title: 'About SimplyBizNest | Business Consultancy in Dubai',
    description:
      'Learn about SimplyBizNest — plain, friendly, step-by-step business consultancy for founders who want starting a business in the UAE explained simply.',
  },
  contact: {
    slug: 'contact',
    path: '/contact',
    title: 'Get Free Advice | Contact SimplyBizNest',
    description:
      'Book a free 30-minute consultation with SimplyBizNest. Tell us about your plans and we will get back to you within one business day.',
  },
  'thank-you': {
    slug: 'thank-you',
    path: '/thank-you',
    title: "Thanks! We've Got Your Message | SimplyBizNest",
    description:
      'Your enquiry has been received by SimplyBizNest. One of our advisors will contact you within one business day.',
    noindex: true,
  },
};

export const MENU_LINKS = [
  { id: 'home', title: 'Home', slug: 'home', path: '/' },
  {
    id: 'free-zone-vs-mainland',
    title: 'Free Zone vs Mainland',
    slug: 'free-zone-vs-mainland',
    path: '/free-zone-vs-mainland',
  },
  {
    id: 'business-consultancy-services',
    title: 'Consultancy Services',
    slug: 'business-consultancy-services',
    path: '/business-consultancy-services',
  },
  { id: 'tax-advisory', title: 'Tax Advisory', slug: 'tax-advisory', path: '/tax-advisory' },
  {
    id: 'banking-guidance',
    title: 'Banking Guidance',
    slug: 'banking-guidance',
    path: '/banking-guidance',
  },
  { id: 'guides', title: 'Guides', slug: 'guides', path: '/guides' },
  { id: 'about', title: 'About', slug: 'about', path: '/about' },
  { id: 'contact', title: 'Contact', slug: 'contact', path: '/contact' },
] as const;

export const DEFAULT_NAV_ITEMS: NavMenuItem[] = MENU_LINKS.map((item, idx) => ({
  id: item.id,
  title: item.title,
  slug: item.slug,
  order: idx,
  pageSubtitle: SITE_ROUTES[item.slug]?.description || '',
  pageContent: '',
  visible: true,
}));

export const CONTACT_TOPIC_OPTIONS = [
  'Company formation advice',
  'Free Zone vs Mainland',
  'Business planning',
  'Tax advisory',
  'Banking guidance',
  'Other',
] as const;

export const HOME_TOPIC_SELECTOR = [
  {
    title: 'Company Formation Advice',
    subtitle: 'Licence and cost guidance',
    topic: 'Company formation advice',
  },
  {
    title: 'Free Zone vs Mainland',
    subtitle: 'Which structure fits',
    topic: 'Free Zone vs Mainland',
  },
  {
    title: 'Business Planning',
    subtitle: 'Plans and market entry',
    topic: 'Business planning',
  },
  {
    title: 'Tax Advice',
    subtitle: 'Corporate tax and VAT',
    topic: 'Tax advisory',
  },
  {
    title: 'Banking Guidance',
    subtitle: 'Bank choice and documents',
    topic: 'Banking guidance',
  },
] as const;

export const HOME_HOW_WE_HELP = [
  {
    title: 'Company Formation Advice',
    text: 'Learn how forming a company in the UAE works, which licence suits your activity and what it may cost.',
    linkLabel: 'See Consultancy Services',
    targetSlug: 'business-consultancy-services',
  },
  {
    title: 'Free Zone or Mainland?',
    text: 'A clear, side-by-side look at ownership, local trading, office needs and tax.',
    linkLabel: 'Compare Your Options',
    targetSlug: 'free-zone-vs-mainland',
  },
  {
    title: 'Business Planning',
    text: 'Help with business plans, feasibility and entering the UAE market.',
    linkLabel: 'See Consultancy Services',
    targetSlug: 'business-consultancy-services',
  },
  {
    title: 'Tax Advice',
    text: 'Corporate tax and VAT in plain language, so nothing catches you out.',
    linkLabel: 'Read About Tax',
    targetSlug: 'tax-advisory',
  },
  {
    title: 'Banking Guidance',
    text: 'Which bank may suit you and what documents to have ready.',
    linkLabel: 'Read About Banking',
    targetSlug: 'banking-guidance',
  },
] as const;

export const HOME_WHY_SIMPLYBIZNEST = [
  {
    title: 'Plain English',
    detail: 'No jargon, just what you need to know.',
  },
  {
    title: 'Step by step',
    detail: 'We take you from first question to a clear plan.',
  },
  {
    title: 'Written summary',
    detail: 'You get your next steps in writing after the call.',
  },
  {
    title: 'Honest',
    detail: "We tell you what fits your business, even if it's the simpler option.",
  },
] as const;

export const HOME_HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Tell us about your idea',
    detail: 'Book a free 30-minute call or send a WhatsApp message.',
  },
  {
    step: '02',
    title: 'Get clear answers',
    detail: 'We go through structure, licence type, costs to plan for, tax and banking.',
  },
  {
    step: '03',
    title: 'Receive your plan',
    detail: 'A short written summary of your options and next steps.',
  },
] as const;

export const HOME_FAQS = [
  {
    q: 'Is the first call really free?',
    a: "Yes, the first 30 minutes are free and there's no obligation.",
  },
  {
    q: 'Do you issue licences or visas?',
    a: 'No. Licences and visas are issued only by UAE authorities. We give advice so you can make the right choice.',
  },
  {
    q: 'Can you tell me what it will cost?',
    a: 'Yes. As part of our advice we give you a setup cost assessment based on your structure and activity.',
  },
  {
    q: 'Can you help me choose a bank?',
    a: "Yes, we explain the options and the documents banks usually ask for. Approval is always the bank's decision.",
  },
] as const;

export const FREE_ZONE_VS_MAINLAND_ROWS = [
  {
    factor: 'Ownership',
    mainland: '100% for most activities',
    freeZone: '100% for all activities',
  },
  {
    factor: 'Selling inside the UAE',
    mainland: 'Anywhere in the UAE, including government tenders',
    freeZone: 'Mostly B2B and international; local sales usually through a distributor',
  },
  {
    factor: 'Office',
    mainland: 'Physical office or virtual Ejari',
    freeZone: 'Flexi-desk options',
  },
  {
    factor: 'Corporate tax',
    mainland: '0% up to AED 375,000 profit, 9% above',
    freeZone: '0% on qualifying income, 9% on other income',
  },
] as const;

export const FREE_ZONE_QUESTIONS = [
  'Where will most of your customers be?',
  'Do you need a shop, warehouse or real office?',
  'Which business activities will you need?',
  'How many people will you hire in the first two years?',
] as const;

export const FREE_ZONE_OPTIONS = [
  {
    name: 'Meydan',
    summary: 'Often explored by consultants, digital service firms and founders seeking a Dubai Free Zone address.',
  },
  {
    name: 'IFZA',
    summary: 'Known for flexible activity combinations and remote-friendly structuring for service businesses.',
  },
  {
    name: 'RAKEZ',
    summary: 'A versatile option in Ras Al Khaimah covering consulting, e-commerce, trading and light industrial plans.',
  },
  {
    name: 'SHAMS',
    summary: 'Popular with media, creative, freelance and digital service founders starting lean.',
  },
  {
    name: 'DMCC',
    summary: 'Well-established Dubai hub suited to commodities, international trade, fintech and regional HQs.',
  },
] as const;

export const CONSULTANCY_SERVICES = [
  {
    num: '01',
    title: 'Company Formation Advice',
    description: 'A simple walk-through of your formation options and what each one involves.',
    topic: 'Company formation advice',
  },
  {
    num: '02',
    title: 'Licence Guidance',
    description: 'Help choosing the licence type and business activities that match your plans.',
    topic: 'Company formation advice',
  },
  {
    num: '03',
    title: 'Setup Cost Assessment',
    description: 'A realistic picture of the costs to plan for in your first year.',
    topic: 'Company formation advice',
  },
  {
    num: '04',
    title: 'Free Zone or Mainland Advice',
    description: 'A written recommendation on the structure that suits your business.',
    topic: 'Free Zone vs Mainland',
  },
  {
    num: '05',
    title: 'Business Plan Check',
    description: 'Honest feedback on your business plan and numbers.',
    topic: 'Business planning',
  },
  {
    num: '06',
    title: 'Market Entry Advice',
    description: 'Practical tips on entering the UAE market and finding first clients.',
    topic: 'Business planning',
  },
  {
    num: '07',
    title: 'Tax Advice Session',
    description: 'Corporate tax and VAT explained for your business model.',
    topic: 'Tax advisory',
  },
  {
    num: '08',
    title: 'Bank Readiness Check',
    description: 'A review of the documents banks usually ask for.',
    topic: 'Banking guidance',
  },
] as const;

export const CONSULTANCY_WHY_POINTS = [
  'We keep it simple and skip the jargon',
  "We tell you what fits, even when it's the cheaper option",
  'You get your next steps in writing',
  'One advisor from first call to follow-up',
] as const;

export const CONSULTANCY_WHO_WE_HELP = [
  'First-time founders moving to or starting in the UAE',
  'Freelancers and consultants working with clients abroad',
  'Small businesses opening a UAE base',
] as const;

export const TAX_CORPORATE_POINTS = [
  'Profit up to AED 375,000 is taxed at 0%, and profit above that at 9%',
  'Free zone companies can keep 0% on qualifying income if they meet the rules',
  'Good records from day one save problems later',
] as const;

export const TAX_VAT_POINTS = [
  'When your turnover reaches the VAT threshold',
  'How VAT changes your prices and invoices',
  'What to keep ready for VAT returns',
] as const;

export const BANKING_OPTIONS = [
  {
    name: 'Wio Business',
    category: 'Digital Business Account',
    timeline: 'Varies by bank',
    minBalance: 'Varies by bank',
    bestFor: 'Digital-first founders, solo consultants and service businesses.',
    highlights: [
      'App-based day-to-day account management',
      'Multi-currency capability depending on plan',
      'Straightforward onboarding once business documents are aligned',
    ],
  },
  {
    name: 'Mashreq NeoBiz',
    category: 'SME Digital Banking',
    timeline: 'Varies by bank',
    minBalance: 'Varies by bank',
    bestFor: 'Growing SMEs looking for established UAE clearing and digital tools.',
    highlights: [
      'Built around SMEs and early-stage companies',
      'Clear explanation of expected turnover and counterparties helps',
      'Reviews personal and business history as part of standard checks',
    ],
  },
  {
    name: 'RAKBANK',
    category: 'Traditional & Commercial Banking',
    timeline: 'Varies by bank',
    minBalance: 'Varies by bank',
    bestFor: 'Trading businesses, Mainland companies and higher-volume operations.',
    highlights: [
      'Established branch and relationship-based business banking',
      'Helpful for businesses needing broader commercial banking products',
      'Often asks for detailed background on suppliers and clients',
    ],
  },
] as const;

export const BANKING_DOCUMENTS = [
  'Valid passport',
  'Company documents',
  'Proof of address',
  'Recent personal bank statements',
  'A short note on your business and where your clients are',
] as const;

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: 'free-zone-or-mainland-simple-version',
    title: 'Free Zone or Mainland? The Simple Version',
    slug: 'free-zone-or-mainland-simple-version',
    category: 'Structure Guide',
    readTime: '4 min read',
    author: 'SimplyBizNest Advisory Desk',
    publishedAt: 'December 2026',
    excerpt:
      'A plain-English look at the differences between a Free Zone and a Mainland company — starting with where your customers actually are.',
    content: `Choosing between a Free Zone and a Mainland company sounds complicated, but it usually comes down to four straightforward questions.\n\n1. Where will most of your customers be?\nIf you plan to sell directly to customers across the UAE — including consumers or government bodies — Mainland is usually the clearer fit. If most of your clients are outside the UAE or other businesses, a Free Zone is often simpler.\n\n2. Do you need a shop, warehouse or real office?\nPhysical retail spaces, warehouses and larger onshore teams generally suit Mainland. Remote founders, consultants and digital businesses often prefer Free Zone flexi-desk arrangements.\n\n3. Which business activities will you need?\nEvery business activity fits differently depending on the authority. Matching your real day-to-day work to the right activity description prevents problems later when speaking with banks.\n\n4. How many people will you hire in the first two years?\nThinking ahead about team size helps you compare realistic office requirements and structure options before you commit.`,
    visible: true,
  },
  {
    id: 'uae-corporate-tax-new-businesses',
    title: 'UAE Corporate Tax for New Businesses',
    slug: 'uae-corporate-tax-new-businesses',
    category: 'Tax Basics',
    readTime: '5 min read',
    author: 'SimplyBizNest Advisory Desk',
    publishedAt: 'December 2026',
    excerpt:
      'How corporate tax works for Mainland and Free Zone businesses in plain words, plus why keeping tidy records from day one matters.',
    content: `Tax rules in the UAE are simpler than many first-time founders expect, as long as you understand the basics before you begin.\n\nCorporate Tax in Plain Words\nProfit up to AED 375,000 is taxed at 0%, and profit above that is taxed at 9%. Free Zone companies can keep 0% on qualifying income if they meet the rules; other income is taxed at 9%.\n\nVAT in Plain Words\nVAT depends on your turnover reaching the statutory threshold. It is worth understanding early how VAT affects your pricing, how your invoices should look, and what paperwork to keep tidy so nothing catches you off guard.\n\nWhy Day-One Records Matter\nKeep every invoice, receipt, contract and bank statement organised from your very first month. Clean bookkeeping makes tax conversations straightforward and saves time when your business grows.\n\nNote: Tax figures should always be confirmed with a qualified tax advisor for your specific business model.`,
    visible: true,
  },
  {
    id: 'what-uae-banks-ask-for-and-why',
    title: 'What UAE Banks Ask For, and Why',
    slug: 'what-uae-banks-ask-for-and-why',
    category: 'Banking Guide',
    readTime: '4 min read',
    author: 'SimplyBizNest Advisory Desk',
    publishedAt: 'December 2026',
    excerpt:
      'Why banks review your personal history, business description and client list — and the five things to prepare before you speak with a bank.',
    content: `When founders plan to open a business bank account in the UAE, most delays happen simply because information is missing or unclear. Banks are required to understand who owns the business, how money comes in, and who you plan to pay.\n\nDocuments Banks Usually Ask For\n- A valid passport\n- Your company documents\n- Proof of address\n- Recent personal bank statements\n- A short note on your business and where your clients are\n\nKeeping Your Story Consistent\nMake sure the activity described in your company paperwork matches your website and the short note you give the bank. Explain plainly what you sell, which countries your clients are based in, and what kind of monthly activity you expect.\n\nImportant Reminder\nFinal account approval always rests with the bank, under its own checks. SimplyBizNest gives guidance and helps you prepare; it does not guarantee approval.`,
    visible: true,
  },
  {
    id: 'five-questions-before-you-start',
    title: '5 Questions to Answer Before You Start',
    slug: 'five-questions-before-you-start',
    category: 'Getting Started',
    readTime: '3 min read',
    author: 'SimplyBizNest Advisory Desk',
    publishedAt: 'December 2026',
    excerpt:
      'Five quick questions to work through before choosing a structure, picking a business activity or planning your first year in the UAE.',
    content: `Before committing time or money to any UAE setup, spend twenty minutes writing down honest answers to these five questions.\n\n1. What exactly will your business sell, and how do you earn revenue?\nBeing clear on whether you provide consulting, software, e-commerce, creative work or physical goods keeps every decision simple.\n\n2. Where will your first clients live?\nLocal UAE consumers, global B2B clients, or a mix of both? Your customer base shapes whether Mainland or a Free Zone makes more sense.\n\n3. Do you need a physical workspace right away?\nAsk yourself whether a real office, retail storefront or warehouse is genuinely needed in year one, or if a simpler workspace fits.\n\n4. What does your first 12 months of costs look like?\nLook beyond day one. Plan for workspace, ongoing accounting, banking expectations and any team expansion before deciding.\n\n5. How will you present your business to a bank?\nHave a clear website, a professional domain email and a short summary of your background and clients ready early.`,
    visible: true,
  },
];

export const DEFAULT_INVENTORY_SEED: Omit<InventorySlot, 'id'>[] = [
  {
    name: 'IFZA Zero-Visa Digital Allocation',
    category: 'License Pool',
    jurisdiction: 'IFZA Dubai',
    availableSlots: 28,
    totalSlots: 40,
    lowThreshold: 8,
  },
  {
    name: 'Meydan 1-Visa Fast-Track Quota',
    category: 'License Pool',
    jurisdiction: 'Meydan Free Zone',
    availableSlots: 6,
    totalSlots: 25,
    lowThreshold: 8,
  },
  {
    name: 'Dubai DET Mainland LLC Batch',
    category: 'License Pool',
    jurisdiction: 'Dubai Mainland',
    availableSlots: 14,
    totalSlots: 20,
    lowThreshold: 5,
  },
  {
    name: 'Wio & Mashreq Banking Guidance Slots',
    category: 'Banking Desk',
    jurisdiction: 'UAE Banking',
    availableSlots: 4,
    totalSlots: 15,
    lowThreshold: 5,
  },
];

export const LEGAL_DOCUMENTS: Record<
  'privacy' | 'terms' | 'refund' | 'disclaimer',
  { title: string; subtitle: string; sections: { heading: string; body: string }[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How SimplyBizNest handles your enquiry details',
    sections: [
      {
        heading: '1. What we collect',
        body: 'When you contact SimplyBizNest through our consultation form, free tax check, bank document review request or guide download, we collect the contact details you choose to share — such as your name, email address, WhatsApp number, topic and message.',
      },
      {
        heading: '2. How we use your details',
        body: "We'll only use your details to contact you about your enquiry, send the guide you requested, or follow up on your free 30-minute consultation. We do not sell your personal information.",
      },
      {
        heading: '3. Data access and removal',
        body: `If you would like to update or delete the details you shared with us, email ${SITE_EMAIL}.`,
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Scope of business consultancy information — SimplyBizNest',
    sections: [
      {
        heading: '1. Business Consultancy Only',
        body: 'SimplyBizNest is a private business consultancy. We provide plain-English guidance on UAE business structures, company formation options, business planning, tax concepts and banking preparation. We are not a government office and do not issue licences, visas or official documents.',
      },
      {
        heading: '2. Independent Decisions',
        body: 'Any setup cost assessment or written summary provided during or after a consultation is for planning purposes. Final decisions on licences, visas and regulatory approvals belong strictly to the relevant UAE authorities, and final bank account approval always rests with the bank under its own checks.',
      },
      {
        heading: '3. Contact',
        body: `Questions about these terms may be sent to ${SITE_EMAIL}.`,
      },
    ],
  },
  refund: {
    title: 'Refund Policy',
    subtitle: 'Consultations and advisory engagements — SimplyBizNest',
    sections: [
      {
        heading: '1. Free Initial Consultation',
        body: "Your first 30-minute consultation, free tax check, free bank document review and UAE Business Starter Guide are provided free of charge with no obligation.",
      },
      {
        heading: '2. Paid Advisory Engagements',
        body: 'Where a separate written consultancy agreement is entered into for ongoing advisory work, refund terms are set out clearly in that engagement letter prior to payment.',
      },
      {
        heading: '3. Questions',
        body: `For any billing or cancellation enquiry, contact ${SITE_EMAIL}.`,
      },
    ],
  },
  disclaimer: {
    title: 'Legal Disclaimer',
    subtitle: 'Important notice — SimplyBizNest',
    sections: [
      {
        heading: '1. Private Business Consultancy',
        body: SITE_DISCLAIMER,
      },
      {
        heading: '2. General Information Only',
        body: 'Guides, tax explanations and comparison tables on this website are written in plain language for general planning and should not be treated as formal legal or regulated tax advice. Tax figures and thresholds should be confirmed with a qualified tax advisor for your circumstances.',
      },
      {
        heading: '3. Banking Independence',
        body: 'Final account approval always rests with the bank, under its own checks. SimplyBizNest gives guidance and helps you prepare; it does not guarantee approval.',
      },
      {
        heading: '4. Official Contact Details',
        body: `Official correspondence is handled via ${SITE_EMAIL} and our Dubai office at ${OFFICE_ADDRESS}.`,
      },
    ],
  },
};
