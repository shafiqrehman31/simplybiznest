import { ArrowLeft, CheckCircle2, MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { SiteConfig, ThankYouSubmission } from '../types';

interface ThankYouViewProps {
  config: SiteConfig;
  submission: ThankYouSubmission | null;
  onBackHome: () => void;
}

/**
 * Conversion page (/thank-you, noindex).
 * Place the Google Ads conversion event snippet inside this route once the ad account is live.
 */
export function ThankYouView({ config, submission, onBackHome }: ThankYouViewProps) {
  const waUrl = buildWhatsAppUrl({
    phone: config.whatsappNumber,
    topic: submission?.topic,
  });

  return (
    <section className="py-16 sm:py-24 bg-[#F8FAFC] min-h-[70vh]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-[#0C1A38] text-white px-7 py-9 sm:px-10 sm:py-11">
            <div className="w-12 h-12 rounded-xl bg-[#1F65ED] text-white flex items-center justify-center mb-5">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h1
              className="font-extrabold tracking-tight text-white leading-tight"
              style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.35rem)' }}
            >
              Thanks! We&apos;ve Got Your Message
            </h1>
            <p className="mt-3 text-base text-[#CBD5E1] leading-relaxed">
              One of our advisors will contact you on WhatsApp or email within one business day.
              Need us sooner? Message us on WhatsApp.
            </p>
          </div>

          <div className="p-7 sm:p-10 space-y-6">
            {submission && (submission.topic || submission.email) && (
              <dl className="border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] text-sm">
                {submission.fullName && (
                  <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[#F8FAFC]">
                    <dt className="text-[#475569]">Name</dt>
                    <dd className="font-semibold text-[#0C1A38]">{submission.fullName}</dd>
                  </div>
                )}
                {submission.topic && (
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <dt className="text-[#475569]">Topic</dt>
                    <dd className="font-semibold text-[#0C1A38]">{submission.topic}</dd>
                  </div>
                )}
                {submission.email && (
                  <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[#F8FAFC]">
                    <dt className="text-[#475569]">Email</dt>
                    <dd className="font-medium text-[#0C1A38]">{submission.email}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-sm font-bold whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0C1A38] text-sm font-bold whitespace-nowrap transition-colors sm:ml-auto"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Home</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
