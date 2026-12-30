import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FileDown,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { useState } from 'react';
import heroSkyline from '../assets/images/hero_dubai_skyline_1795435479209.jpg';
import {
  HOME_FAQS,
  HOME_HOW_IT_WORKS_STEPS,
  HOME_HOW_WE_HELP,
  HOME_TOPIC_SELECTOR,
  HOME_WHY_SIMPLYBIZNEST,
} from '../data/defaults';
import { downloadBookletPdf } from '../lib/downloadPdf';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { SiteConfig } from '../types';

interface HomeViewProps {
  config: SiteConfig;
  onNavigate: (slug: string, options?: { topic?: string }) => void;
}

export function HomeView({ config, onNavigate }: HomeViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>(HOME_TOPIC_SELECTOR[0].topic);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const waUrl = buildWhatsAppUrl({ phone: config.whatsappNumber });

  const handleDownloadGuide = async () => {
    if (pdfDownloading) return;
    setPdfDownloading(true);
    try {
      await downloadBookletPdf('/api/booklet.pdf', 'simplybiznest-uae-starter-guide.pdf');
    } finally {
      setPdfDownloading(false);
    }
  };

  return (
    <div>
      {/* 1. HERO */}
      <section className="relative overflow-hidden bg-[#0C1A38] text-white">
        <img
          src={heroSkyline}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0C1A38]/92 via-[#0C1A38]/80 to-[#0C1A38]/95"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 24%, rgba(31, 101, 237, 0.34), transparent 46%), radial-gradient(circle at 86% 78%, rgba(31, 101, 237, 0.22), transparent 42%)',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#93C5FD]">
              Business Consultancy in Dubai · Free 30-Minute Call
            </p>
            <h1
              className="mt-4 font-extrabold tracking-tight text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)' }}
            >
              Starting a Business in the UAE, Made Simple
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#CBD5E1] leading-relaxed max-w-2xl">
              SimplyBizNest helps founders understand their options before they commit. We explain
              company formation, Free Zone and Mainland, tax and banking in plain English, so you
              know exactly what to plan for.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm sm:text-base whitespace-nowrap transition-colors"
              >
                <span>Get Free Advice</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 text-white font-bold text-sm sm:text-base whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#93C5FD] shrink-0" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TOPIC SELECTOR */}
      <section className="py-14 sm:py-16 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E8F0]">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] tracking-tight">
              What would you like help with?
            </h2>
            <p className="text-sm text-[#475569]">
              Pick a topic below and start your free 30-minute conversation.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {HOME_TOPIC_SELECTOR.map((item) => {
              const isSelected = selectedTopic === item.topic;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setSelectedTopic(item.topic)}
                  className={`text-left rounded-xl p-5 border transition-colors ${
                    isSelected
                      ? 'bg-[#0C1A38] border-[#0C1A38] text-white'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0C1A38] hover:border-[#1F65ED]'
                  }`}
                >
                  <span className="block text-sm font-bold leading-snug">{item.title}</span>
                  <span
                    className={`block text-xs mt-1.5 ${
                      isSelected ? 'text-[#CBD5E1]' : 'text-[#475569]'
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('contact', { topic: selectedTopic })}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm transition-colors"
            >
              <span>Get Free Advice</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 3. HOW WE HELP */}
      <section className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
              How We Help
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
              Business Consultancy Services, Explained Simply
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
            {HOME_HOW_WE_HELP.map((card, idx) => (
              <div
                key={card.title}
                className={`bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-7 flex flex-col justify-between ${
                  idx < 2 ? 'lg:col-span-3' : 'lg:col-span-2'
                }`}
              >
                <div>
                  <span className="font-mono text-xs font-bold text-[#1F65ED] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="text-xl font-bold text-[#0C1A38] mt-2">{card.title}</h3>
                  <p className="mt-2.5 text-sm text-[#475569] leading-relaxed">{card.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(card.targetSlug)}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#1F65ED] hover:text-[#0C1A38] self-start transition-colors"
                >
                  <span>{card.linkLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. WHY SIMPLYBIZNEST */}
      <section className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
              Why SimplyBizNest
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
              Advice That&apos;s Easy to Follow
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              We focus on clarity first so you can make confident decisions before spending time or
              money on the wrong structure.
            </p>
          </div>
          <div className="lg:col-span-7">
            <ul className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
              {HOME_WHY_SIMPLYBIZNEST.map((point) => (
                <li key={point.title} className="py-5 flex items-start gap-4">
                  <span className="mt-0.5 w-6 h-6 rounded-md bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#0C1A38]">{point.title}</h3>
                    <p className="mt-1 text-sm text-[#475569]">{point.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E2E8F0]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
                Three Simple Steps
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-sm font-bold whitespace-nowrap self-start md:self-auto transition-colors"
            >
              <span>Get Free Advice</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOME_HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-7"
              >
                <span className="font-mono text-2xl font-bold text-[#1F65ED] tabular-nums">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-[#0C1A38] mt-4">{item.title}</h3>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. REVIEWS (Real Reviews Only — No Fake Testimonials) */}
      <section className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
                Founder Feedback
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
                What Founders Say
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
                We only publish verified founder reviews from our Google profile — never sample or
                placeholder testimonials. Want to speak directly with an advisor first? Start with a
                free 30-minute call and judge our advice for yourself.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#0C1A38] text-[#0C1A38] hover:bg-[#0C1A38] hover:text-white text-sm font-bold whitespace-nowrap shrink-0 self-start lg:self-auto transition-colors"
            >
              <span>Get Free Advice</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 7. FREE GUIDE */}
      <section className="py-16 sm:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#1F65ED]/30 rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED] inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Free PDF Guide</span>
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-2 tracking-tight">
                Free UAE Business Starter Guide
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed">
                Free Zone vs Mainland, corporate tax and bank documents, explained on a few simple
                pages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadGuide()}
              disabled={pdfDownloading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] disabled:opacity-60 text-white font-bold text-sm whitespace-nowrap shrink-0 transition-colors"
            >
              {pdfDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <FileDown className="w-4 h-4 shrink-0" />
              )}
              <span>{pdfDownloading ? 'Preparing Guide...' : 'Download the Free Guide'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 8. FAQ */}
      <section className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
            Common Questions
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
            Frequently Asked Questions
          </h2>

          <ul className="mt-8 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {HOME_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <li key={faq.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base font-bold text-[#0C1A38]">{faq.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#1F65ED] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed pr-8">
                      {faq.a}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 9. FINAL CTA */}
      <section className="py-16 sm:py-20 bg-[#0C1A38] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Have Questions About Starting in the UAE?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#CBD5E1] max-w-2xl mx-auto">
            Talk to us for 30 minutes, free, and leave with a clear plan.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm sm:text-base whitespace-nowrap transition-colors"
            >
              <span>Get Free Advice</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 text-white font-bold text-sm sm:text-base whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#93C5FD]" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
