import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  Clock,
  FileDown,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  BANKING_DOCUMENTS,
  BANKING_OPTIONS,
  CONSULTANCY_SERVICES,
  CONSULTANCY_WHO_WE_HELP,
  CONSULTANCY_WHY_POINTS,
  CONTACT_TOPIC_OPTIONS,
  FREE_ZONE_OPTIONS,
  FREE_ZONE_QUESTIONS,
  FREE_ZONE_VS_MAINLAND_ROWS,
  LEGAL_DOCUMENTS,
  LEGAL_LINE,
  OFFICE_ADDRESS,
  OFFICE_HOURS,
  SITE_DISCLAIMER,
  SITE_EMAIL,
  TAX_CORPORATE_POINTS,
  TAX_VAT_POINTS,
} from '../data/defaults';
import { downloadBookletPdf } from '../lib/downloadPdf';
import { submitFormationLead } from '../lib/firestoreService';
import { AED_TO_USD_RATE, generateTrackingCode, PACKAGE_PRICING } from '../lib/pricing';
import { getLeadAttribution } from '../lib/tracking';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import { BlogPost, Jurisdiction, SiteConfig, ThankYouSubmission } from '../types';

interface SubPageViewsProps {
  slug: string;
  config: SiteConfig;
  blogPosts: BlogPost[];
  selectedPost: BlogPost | null;
  initialTopic?: string;
  onSelectPost: (post: BlogPost | null) => void;
  onNavigate: (slug: string, options?: { topic?: string }) => void;
  onSubmissionSuccess: (data: ThankYouSubmission) => void;
}

export function SubPageViews({
  slug,
  config,
  blogPosts,
  selectedPost,
  initialTopic,
  onSelectPost,
  onNavigate,
  onSubmissionSuccess,
}: SubPageViewsProps) {
  const [pdfDownloading, setPdfDownloading] = useState(false);

  // Contact form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [topic, setTopic] = useState<string>(initialTopic || CONTACT_TOPIC_OPTIONS[0]);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  const waUrl = buildWhatsAppUrl({ phone: config.whatsappNumber });
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);

  const handleDownloadGuide = async () => {
    if (pdfDownloading) return;
    setPdfDownloading(true);
    try {
      await downloadBookletPdf('/api/booklet.pdf', 'simplybiznest-uae-starter-guide.pdf');
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const rawPhone = whatsapp.trim().replace(/[^0-9+\-\s]/g, '');
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (rawPhone.replace(/[^0-9]/g, '').length < 6) {
      setFormError('Please enter a valid WhatsApp number.');
      return;
    }

    // Split optional country code cleanly so Firestore rules validation passes
    let countryCode = '+971';
    let localPhone = rawPhone;
    const spacedMatch = rawPhone.match(/^(\+\d{1,4})[\s-]+(.+)$/);
    if (spacedMatch) {
      countryCode = spacedMatch[1].slice(0, 12);
      localPhone = spacedMatch[2].trim();
    } else if (rawPhone.startsWith('+') && rawPhone.length > 6) {
      const codeLen = rawPhone.startsWith('+971') || rawPhone.startsWith('+966') || rawPhone.startsWith('+974') || rawPhone.startsWith('+973') ? 4 : 3;
      countryCode = rawPhone.slice(0, codeLen);
      localPhone = rawPhone.slice(codeLen).trim();
    }
    if (localPhone.length < 5) {
      localPhone = rawPhone.replace(/[^0-9]/g, '').slice(0, 32);
    }

    const jurisdiction: Jurisdiction = /mainland/i.test(topic) ? 'Mainland' : 'Free Zone';
    const rawActivity = cleanMessage.length >= 2 ? cleanMessage : topic || 'Management & Strategy Consultancy';
    const activityLabel = rawActivity.slice(0, 140);
    const setupLabel = topic || 'Free 30-Minute Consultation';
    const attribution = getLeadAttribution();
    const visaCount = 0;

    const zeroPrice = config.zeroVisaPriceAed >= 1000 ? config.zeroVisaPriceAed : PACKAGE_PRICING.zeroVisa.year1TotalAed;
    const onePrice = config.oneVisaPriceAed >= 1000 ? config.oneVisaPriceAed : PACKAGE_PRICING.oneVisa.year1TotalAed;
    const mainlandPrice = config.mainlandPriceAed >= 1000 ? config.mainlandPriceAed : PACKAGE_PRICING.mainland.year1TotalAed;

    const estimatedAed = jurisdiction === 'Mainland' ? mainlandPrice : zeroPrice;
    const estimatedUsd = Math.max(1000, Math.round(estimatedAed / AED_TO_USD_RATE));
    const year2RenewalAed =
      jurisdiction === 'Mainland'
        ? PACKAGE_PRICING.mainland.year2RenewalAed
        : PACKAGE_PRICING.zeroVisa.year2RenewalAed;
    const formattedPhone = `${countryCode} ${localPhone}`.trim();

    setSubmitting(true);
    let trackingCode = generateTrackingCode();
    let delivered = false;
    let notice = `Confirmation & Simply Biz Profile prepared for ${cleanEmail}.`;

    try {
      // 1. Save lead in Firestore (orders + orderStatus) & trigger Pipedrive CRM sync
      try {
        trackingCode = await submitFormationLead({
          fullName: cleanName,
          countryCode,
          whatsapp: localPhone,
          email: cleanEmail,
          jurisdiction,
          activity: activityLabel,
          visaCount,
          estimatedAed,
          estimatedUsd,
          source: 'contact-form',
        });
      } catch (leadErr) {
        console.warn('Firestore lead save fallback:', leadErr);
        // Ensure Pipedrive CRM sync still gets attempted even if Firestore save fails
        fetch('/api/pipedrive/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackingCode,
            fullName: cleanName,
            phone: formattedPhone,
            email: cleanEmail,
            jurisdiction,
            activity: activityLabel,
            visaCount,
            estimatedAed,
          }),
        }).catch(() => {});
      }

      // 2. Send Welcome Email (with Simply Biz Company Profile PDF) AND New Lead Admin Email
      try {
        const res = await fetch('/api/send-quote-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackingCode,
            fullName: cleanName,
            email: cleanEmail,
            phone: formattedPhone,
            setupLabel,
            jurisdiction,
            activity: activityLabel,
            visaCount,
            estimatedAed,
            estimatedUsd,
            year2RenewalAed,
            zeroVisaPriceAed: zeroPrice,
            oneVisaPriceAed: onePrice,
            mainlandPriceAed: mainlandPrice,
            appUrl: window.location.origin,
            source: 'SimplyBizNest Contact Form',
            topic: setupLabel,
            notes: cleanMessage,
            ...attribution,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          delivered?: boolean;
          message?: string;
          error?: string;
        };
        delivered = Boolean(res.ok && data.delivered !== false && !data.error);
        if (data.message) {
          notice = data.message;
        } else if (data.error) {
          notice = data.error;
        }
      } catch {
        // Keep graceful notice
      }
    } finally {
      setSubmitting(false);
    }

    setFullName('');
    setEmail('');
    setWhatsapp('');
    setMessage('');

    onSubmissionSuccess({
      trackingCode,
      fullName: cleanName,
      email: cleanEmail,
      phone: formattedPhone,
      topic,
      message: cleanMessage,
      setupLabel,
      jurisdiction,
      activity: activityLabel,
      visaCount,
      emailDelivered: delivered,
      emailNotice: notice,
      source: 'contact',
      submittedAt: new Date().toISOString(),
    });
  };

  // Legal Pages
  if (slug.startsWith('legal-')) {
    const key = slug.replace('legal-', '') as keyof typeof LEGAL_DOCUMENTS;
    const legal = LEGAL_DOCUMENTS[key] || LEGAL_DOCUMENTS.disclaimer;
    return (
      <section className="py-14 bg-[#F8FAFC] min-h-[70vh]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F65ED] hover:text-[#0C1A38] mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
              SimplyBizNest Legal
            </p>
            <h1 className="text-3xl font-bold text-[#0C1A38] mt-2">{legal.title}</h1>
            <p className="text-sm text-[#475569] mt-2 pb-6 border-b border-[#E2E8F0]">
              {legal.subtitle}
            </p>

            <div className="mt-6 space-y-6">
              {legal.sections.map((sec) => (
                <div key={sec.heading}>
                  <h2 className="text-lg font-bold text-[#0C1A38]">{sec.heading}</h2>
                  <p className="mt-2 text-sm sm:text-base text-[#475569] leading-relaxed">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // FREE ZONE VS MAINLAND (/free-zone-vs-mainland)
  if (slug === 'free-zone-vs-mainland') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Simple Comparison Guide
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                Free Zone or Mainland? A Simple Guide for Dubai Founders
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#CBD5E1] leading-relaxed">
                It mostly comes down to one question: where will your customers be? If you plan to
                sell across the UAE, Mainland usually makes sense. If you work with clients abroad
                or other businesses, a free zone is often simpler. Here&apos;s the rest of the
                picture.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 bg-white border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* Comparison Table */}
            <div>
              <h2 className="text-2xl font-bold text-[#0C1A38] tracking-tight mb-5">
                Side-by-Side Comparison
              </h2>
              <div className="border border-[#E2E8F0] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#0C1A38] text-white text-xs font-bold uppercase tracking-wider">
                      <th className="py-4 px-5 w-1/4">Factor</th>
                      <th className="py-4 px-5 w-[37.5%]">Dubai Mainland</th>
                      <th className="py-4 px-5 w-[37.5%]">Free Zone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {FREE_ZONE_VS_MAINLAND_ROWS.map((row, idx) => (
                      <tr key={row.factor} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                        <td className="py-4 px-5 font-bold text-[#0C1A38]">{row.factor}</td>
                        <td className="py-4 px-5 text-[#1E293B]">{row.mainland}</td>
                        <td className="py-4 px-5 text-[#1E293B]">{row.freeZone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-[#475569]">
                Tax figures are provided for general planning and should be confirmed with a
                qualified tax advisor for your business.
              </p>
            </div>

            {/* Four questions to answer first */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
                  Before You Decide
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-1.5 tracking-tight">
                  Four questions to answer first
                </h2>
              </div>
              <ol className="lg:col-span-7 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                {FREE_ZONE_QUESTIONS.map((q, idx) => (
                  <li key={q} className="py-4 flex items-start gap-4">
                    <span className="font-mono text-sm font-bold text-[#1F65ED] tabular-nums mt-0.5">
                      0{idx + 1}
                    </span>
                    <span className="text-base font-medium text-[#0C1A38]">{q}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Which free zone is best? */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-10">
              <h2 className="text-2xl font-bold text-[#0C1A38] tracking-tight">
                Which free zone is best?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed max-w-3xl">
                There&apos;s no single best free zone. Meydan, IFZA, RAKEZ, SHAMS and DMCC each suit
                different activities and budgets. In your free call we look at your plans and tell
                you which options fit, along with a setup cost assessment.
              </p>
              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {FREE_ZONE_OPTIONS.map((fz) => (
                  <div
                    key={fz.name}
                    className="bg-white border border-[#E2E8F0] rounded-xl p-5"
                  >
                    <h3 className="text-base font-bold text-[#0C1A38]">{fz.name}</h3>
                    <p className="mt-2 text-xs text-[#475569] leading-relaxed">{fz.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA Box */}
            <div className="bg-[#0C1A38] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold">Still not sure?</h2>
                <p className="mt-2 text-sm sm:text-base text-[#CBD5E1]">
                  Talk through your plans in a free 30-minute call or grab our simple starter guide.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('contact', { topic: 'Free Zone vs Mainland' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm whitespace-nowrap transition-colors"
                >
                  <span>Get Free Advice</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadGuide()}
                  disabled={pdfDownloading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 disabled:opacity-60 text-white font-bold text-sm whitespace-nowrap transition-colors"
                >
                  {pdfDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4 text-[#93C5FD]" />
                  )}
                  <span>{pdfDownloading ? 'Preparing...' : 'Download the Free Guide'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // BUSINESS CONSULTANCY SERVICES (/business-consultancy-services)
  if (slug === 'business-consultancy-services') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Our Services
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                Business Consultancy Services in Dubai
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#CBD5E1] leading-relaxed">
                Whether you&apos;re still at the idea stage or ready to choose a structure, we
                explain each step in plain English: how company formation works, which licence fits,
                what it may cost and what comes after.
              </p>
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('contact', { topic: 'Company formation advice' })
                  }
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm sm:text-base transition-colors"
                >
                  <span>Get Free Advice</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 bg-white border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] tracking-tight mb-6">
                How We Can Help
              </h2>
              <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden divide-y divide-[#E2E8F0]">
                {CONSULTANCY_SERVICES.map((svc, idx) => (
                  <div
                    key={svc.num}
                    className={`p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start gap-4 sm:gap-6">
                      <span className="font-mono text-sm font-bold text-[#1F65ED] tabular-nums mt-0.5 shrink-0">
                        {svc.num}
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-[#0C1A38]">{svc.title}</h3>
                        <p className="mt-1 text-sm text-[#475569]">{svc.description}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('contact', { topic: svc.topic })}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#1F65ED] text-[#1F65ED] hover:bg-[#1F65ED] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 self-start md:self-auto transition-colors"
                    >
                      <span>Get Free Advice</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-[#475569]">
                These are business consultancy and advice services only. {SITE_DISCLAIMER}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-8">
                <h2 className="text-xl font-bold text-[#0C1A38]">
                  Why Founders Choose SimplyBizNest
                </h2>
                <ul className="mt-5 space-y-3">
                  {CONSULTANCY_WHY_POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm text-[#1E293B]">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-8">
                <h2 className="text-xl font-bold text-[#0C1A38]">Who we help</h2>
                <ul className="mt-5 space-y-3">
                  {CONSULTANCY_WHO_WE_HELP.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-[#1E293B]">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-[#0C1A38] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-[#0C1A38] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold">Not Sure Which Service You Need?</h2>
                <p className="mt-2 text-sm sm:text-base text-[#CBD5E1]">
                  Book a free 30-minute call and we&apos;ll point you in the right direction.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('contact', { topic: 'Company formation advice' })}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm whitespace-nowrap transition-colors"
                >
                  <span>Get Free Advice</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/25 bg-white/10 hover:bg-white/15 text-white font-bold text-sm whitespace-nowrap transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#93C5FD]" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // TAX ADVISORY (/tax-advisory)
  if (slug === 'tax-advisory') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Tax Advisory
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                UAE Corporate Tax and VAT, Made Simple
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#CBD5E1] leading-relaxed">
                Tax in the UAE is simpler than most people think, but there are a few rules every
                new business should know. We&apos;ll tell you which ones apply to you.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 bg-white border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-8">
                <h2 className="text-xl font-bold text-[#0C1A38]">Corporate tax in plain words</h2>
                <ul className="mt-5 space-y-3.5">
                  {TAX_CORPORATE_POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm sm:text-base text-[#1E293B]">
                      <span className="mt-1 w-5 h-5 rounded-md bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-8">
                <h2 className="text-xl font-bold text-[#0C1A38]">VAT in plain words</h2>
                <ul className="mt-5 space-y-3.5">
                  {TAX_VAT_POINTS.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm sm:text-base text-[#1E293B]">
                      <span className="mt-1 w-5 h-5 rounded-md bg-[#0C1A38] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-xs text-[#475569]">
              Note: Tax figures are provided as plain-English guidance and should be confirmed with
              a qualified tax advisor for your specific business model. SimplyBizNest provides tax
              advice and explanations only.
            </p>

            {/* Free Tax Check Offer Box */}
            <div className="bg-[#0C1A38] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                  Free Offer
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold mt-1.5">Free Tax Check</h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#CBD5E1]">
                  Answer a few quick questions and we&apos;ll tell you what applies to your
                  business.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('contact', { topic: 'Tax advisory' })}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm sm:text-base whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Check What Applies to Me</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // BANKING GUIDANCE (/banking-guidance)
  if (slug === 'banking-guidance') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Banking Guidance
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                Choosing a Business Bank Account in the UAE
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#CBD5E1] leading-relaxed">
                The right bank depends on what you do, how much you turn over and where your clients
                are. We help you compare and get your documents ready.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 bg-white border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] tracking-tight">
                Digital or traditional?
              </h2>
              <p className="mt-2 text-sm text-[#475569] max-w-2xl">
                General overview of commonly compared UAE business banks. Timelines, eligibility
                and minimum balances vary by bank and should be confirmed directly with each bank.
              </p>

              <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-6">
                {BANKING_OPTIONS.map((bank) => (
                  <div
                    key={bank.name}
                    className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1F65ED]">{bank.category}</p>
                      <h3 className="text-xl font-bold text-[#0C1A38] mt-1">{bank.name}</h3>

                      <dl className="mt-4 rounded-xl bg-white border border-[#E2E8F0] divide-y divide-[#E2E8F0] text-xs">
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <dt className="text-[#475569]">Timeline</dt>
                          <dd className="font-semibold text-[#0C1A38]">{bank.timeline}</dd>
                        </div>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <dt className="text-[#475569]">Minimum balance</dt>
                          <dd className="font-semibold text-[#0C1A38]">{bank.minBalance}</dd>
                        </div>
                      </dl>

                      <p className="mt-4 text-sm text-[#475569] leading-relaxed">{bank.bestFor}</p>

                      <ul className="mt-4 space-y-2.5">
                        {bank.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E293B]">
                            <span className="mt-0.5 w-4 h-4 rounded bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-7 sm:p-8">
                <h2 className="text-2xl font-bold text-[#0C1A38]">
                  Documents banks usually ask for
                </h2>
                <ul className="mt-5 divide-y divide-[#E2E8F0]">
                  {BANKING_DOCUMENTS.map((doc) => (
                    <li key={doc} className="py-3.5 flex items-start gap-3 text-sm sm:text-base text-[#1E293B]">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-[#0C1A38] text-white flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5 text-[#93C5FD]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0C1A38]">Important Notice</h3>
                  <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                    Final account approval always rests with the bank, under its own checks.
                    SimplyBizNest gives guidance and helps you prepare; it does not guarantee
                    approval.
                  </p>
                </div>
              </div>
            </div>

            {/* Free Bank Document Review Offer Box */}
            <div className="bg-[#0C1A38] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                  Free Offer
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold mt-1.5">
                  Free Bank Document Review
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#CBD5E1]">
                  We&apos;ll check what you have ready and explain anything worth preparing before
                  you speak with a bank.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('contact', { topic: 'Banking guidance' })}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm sm:text-base whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Review My Documents</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // GUIDES (/guides) — individual guide reader
  if (slug === 'guides' && selectedPost) {
    return (
      <section className="py-14 bg-[#F8FAFC] min-h-[70vh]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectPost(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F65ED] hover:text-[#0C1A38] mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Guides</span>
          </button>

          <article className="bg-white border border-[#E2E8F0] rounded-2xl p-8 sm:p-10">
            <div className="text-xs text-[#475569] flex items-center gap-2">
              <span className="font-bold text-[#1F65ED]">{selectedPost.category}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPost.readTime}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-3">
              {selectedPost.title}
            </h1>
            <p className="text-xs text-[#475569] mt-2 pb-6 border-b border-[#E2E8F0]">
              {selectedPost.author}
            </p>

            <div className="mt-6 space-y-4 text-sm sm:text-base text-[#1E293B] leading-relaxed whitespace-pre-line">
              {selectedPost.content}
            </div>

            <div className="mt-10 pt-6 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#475569]">
                Want to talk through how this applies to your plans?
              </p>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-sm font-bold whitespace-nowrap transition-colors"
              >
                <span>Get Free Advice</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>
        </div>
      </section>
    );
  }

  // GUIDES (/guides) — list view
  if (slug === 'guides') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Guides
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                Simple Guides to Starting a Business in the UAE
              </h1>
              <p className="mt-4 text-base sm:text-lg text-[#CBD5E1]">
                Plain-English guides to help you understand your options before you decide.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {blogPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-[#E2E8F0] rounded-2xl p-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs text-[#475569] flex items-center gap-2">
                      <span className="font-bold text-[#1F65ED]">{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.readTime}</span>
                    </div>
                    <h2 className="text-xl font-bold text-[#0C1A38] mt-2.5">{post.title}</h2>
                    <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0C1A38] hover:text-[#1F65ED] transition-colors"
                    >
                      <span>Read Guide</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('contact')}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F65ED] hover:text-[#0C1A38] transition-colors"
                    >
                      <span>Get Free Advice</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="bg-white border border-[#1F65ED]/30 rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED] inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Free PDF</span>
                </p>
                <h2 className="text-2xl font-bold text-[#0C1A38] mt-1.5">
                  Free UAE Business Starter Guide
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#475569]">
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
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>{pdfDownloading ? 'Preparing Guide...' : 'Download the Free Guide'}</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ABOUT (/about)
  if (slug === 'about') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Who We Are
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                About SimplyBizNest
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#CBD5E1] leading-relaxed">
                SimplyBizNest exists to make starting a business in the UAE simple to understand.
                We work with founders, freelancers and small businesses who want plain-English
                guidance on structure, licensing options, tax basics and banking before they commit.
                Every call ends with clear, honest next steps you can act on at your own pace.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 bg-white border-b border-[#E2E8F0]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-7 sm:p-9">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-[#0C1A38] text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-[#93C5FD]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#0C1A38]">Business Details</h2>
                  <p className="mt-2.5 text-sm sm:text-base text-[#1E293B] leading-relaxed">
                    {LEGAL_LINE}
                  </p>
                  <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                    {SITE_DISCLAIMER}
                  </p>
                  <p className="mt-3 text-sm text-[#475569]">
                    Office: {OFFICE_ADDRESS}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-7 sm:p-9">
              <h2 className="text-xl font-bold text-[#0C1A38]">Advisory Team</h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed">
                We only publish real advisor names, photos and roles here — never stock or
                placeholder profiles. Speak directly with an advisor through our free 30-minute
                consultation.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm transition-colors"
                >
                  <span>Get Free Advice</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // CONTACT (/contact)
  if (slug === 'contact') {
    return (
      <div>
        <section className="bg-[#0C1A38] text-white py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                Free 30-Minute Call
              </p>
              <h1
                className="mt-3 font-extrabold tracking-tight leading-[1.1]"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)' }}
              >
                Get Free Advice
              </h1>
              <p className="mt-4 text-base sm:text-lg text-[#CBD5E1]">
                Tell us a little about your plans and we&apos;ll get back to you within one business
                day.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Contact Form */}
            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-7 sm:p-10">
              <form onSubmit={handleContactSubmit} className="space-y-5" noValidate>
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-bold text-[#0C1A38] mb-1.5">
                    Name *
                  </label>
                  <input
                    id="contact-name"
                    name="fullName"
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-bold text-[#0C1A38] mb-1.5">
                      Email *
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-whatsapp" className="block text-sm font-bold text-[#0C1A38] mb-1.5">
                      WhatsApp number *
                    </label>
                    <input
                      id="contact-whatsapp"
                      name="phone"
                      type="tel"
                      required
                      maxLength={32}
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+971 50 000 0000"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" className="block text-sm font-bold text-[#0C1A38] mb-1.5">
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    name="topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  >
                    {CONTACT_TOPIC_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-sm font-bold text-[#0C1A38] mb-1.5">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={4}
                    maxLength={1200}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us a little about your business idea or question..."
                    className="w-full px-3.5 py-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] disabled:opacity-60 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Sending...' : 'Get Free Advice'}</span>
                </button>

                <p className="text-xs text-[#475569] leading-relaxed">
                  We&apos;ll only use your details to contact you about your enquiry. See our{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('legal-privacy')}
                    className="text-[#1F65ED] font-semibold hover:underline"
                  >
                    Privacy Policy
                  </button>
                  .
                </p>
              </form>
            </div>

            {/* Direct Contact Details */}
            <aside className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-7 space-y-5">
                <h2 className="text-lg font-bold text-[#0C1A38]">Reach Us Directly</h2>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0C1A38] hover:bg-[#172c5e] text-white text-sm font-bold transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#93C5FD]" />
                  <span>Chat on WhatsApp</span>
                </a>

                <ul className="space-y-4 pt-2 border-t border-[#E2E8F0] text-sm text-[#1E293B]">
                  <li className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#1F65ED] shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs font-bold text-[#475569]">Phone / WhatsApp</span>
                      <a href={`tel:${config.whatsappNumber}`} className="font-mono font-semibold hover:text-[#1F65ED]">
                        {whatsappDisplay}
                      </a>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#1F65ED] shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs font-bold text-[#475569]">Email</span>
                      <a href={`mailto:${SITE_EMAIL}`} className="font-semibold hover:text-[#1F65ED]">
                        {SITE_EMAIL}
                      </a>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#1F65ED] shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs font-bold text-[#475569]">Office Address</span>
                      <span>{OFFICE_ADDRESS}</span>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#1F65ED] shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-xs font-bold text-[#475569]">Hours</span>
                      <span>{OFFICE_HOURS}</span>
                    </div>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </section>
      </div>
    );
  }

  // Fallback for unknown slugs
  return (
    <section className="py-20 bg-[#F8FAFC] min-h-[65vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <h1 className="text-3xl font-bold text-[#0C1A38]">Page Not Found</h1>
        <p className="mt-3 text-sm sm:text-base text-[#475569]">
          We couldn&apos;t find the page you were looking for.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] text-white text-sm font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </div>
    </section>
  );
}
