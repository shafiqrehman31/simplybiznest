import { ArrowLeft, Check, CheckCircle2, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import { SiteConfig, ThankYouSubmission } from '../types';

interface ThankYouViewProps {
  config: SiteConfig;
  submission: ThankYouSubmission | null;
  onBackHome: () => void;
}

export function ThankYouView({
  config,
  submission,
  onBackHome,
}: ThankYouViewProps) {
  const [copied, setCopied] = useState(false);

  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);

  const waUrl = buildWhatsAppUrl({
    phone: config.whatsappNumber,
    packageLabel: submission?.setupLabel,
    jurisdiction: submission?.jurisdiction,
    visaCount: submission?.visaCount,
    estimatedAed: submission?.estimatedAed,
    trackingCode: submission?.trackingCode,
  });

  const handleCopyCode = () => {
    if (!submission?.trackingCode) return;
    navigator.clipboard?.writeText(submission.trackingCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="py-12 sm:py-20 bg-[#F8FAFC] min-h-[72vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
          {/* Clean Midnight Navy Header */}
          <div className="bg-[#0C1A38] text-white px-6 py-8 sm:px-10 sm:py-10 border-b-4 border-[#1F65ED]">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#1F65ED] text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                  SimplyBizNest · Request Received
                </p>
                <h1
                  className="font-black tracking-tight text-white mt-1.5 leading-tight"
                  style={{ fontSize: 'clamp(1.65rem, 3vw, 2.25rem)' }}
                >
                  {submission?.fullName
                    ? `Thank You, ${submission.fullName}!`
                    : 'Thank You for Your Inquiry!'}
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
                  Your UAE business setup request has been submitted. Our advisory team will review
                  your details and reach out shortly with your tailored setup plan.
                </p>
              </div>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-6 sm:p-10 space-y-6">
            {submission ? (
              <>
                {submission.trackingCode && (
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                        Reference ID
                      </span>
                      <span className="font-mono text-2xl font-bold text-[#0C1A38] tabular-nums mt-1 block">
                        {submission.trackingCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#1F65ED] text-xs font-bold text-[#1F65ED] whitespace-nowrap shrink-0 transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Reference ID'}</span>
                    </button>
                  </div>
                )}

                {/* Submitted Details Summary */}
                <div className="border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] text-sm">
                  <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
                    <span className="text-[#475569]">Setup Package</span>
                    <span className="font-bold text-[#0C1A38]">{submission.setupLabel}</span>
                  </div>
                  {submission.jurisdiction && (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#475569]">Jurisdiction &amp; Visas</span>
                      <span className="font-medium text-[#0C1A38]">
                        {submission.jurisdiction}
                        {typeof submission.visaCount === 'number'
                          ? ` · ${submission.visaCount} ${submission.visaCount === 1 ? 'Visa' : 'Visas'}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {submission.activity && (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
                      <span className="text-[#475569]">Business Activity</span>
                      <span className="font-medium text-[#0C1A38]">{submission.activity}</span>
                    </div>
                  )}
                  {submission.estimatedAed && submission.estimatedAed > 0 && (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#475569]">Estimated Year 1 Total</span>
                      <span className="font-mono font-bold text-[#1F65ED] tabular-nums">
                        AED {submission.estimatedAed.toLocaleString()}
                        {submission.estimatedUsd
                          ? ` ($${submission.estimatedUsd.toLocaleString()} USD)`
                          : ''}
                      </span>
                    </div>
                  )}
                  {submission.email && (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
                      <span className="text-[#475569]">Email Address</span>
                      <span className="font-medium text-[#0C1A38]">{submission.email}</span>
                    </div>
                  )}
                  {submission.phone && (
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#475569]">Phone / WhatsApp</span>
                      <span className="font-mono font-medium text-[#0C1A38] tabular-nums">
                        {submission.phone}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#475569] leading-relaxed">
                Your inquiry has been logged. Our advisory team will review your details shortly, or
                you can speak directly with our UAE advisory desk on WhatsApp at{' '}
                <strong className="font-mono text-[#0C1A38]">{whatsappDisplay}</strong>.
              </div>
            )}

            {/* Primary Action Buttons: WhatsApp and Back to Home */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0C1A38] hover:bg-[#172c5e] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#93C5FD]" />
                <span>WhatsApp ({whatsappDisplay})</span>
              </a>

              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0C1A38] text-sm font-bold whitespace-nowrap shrink-0 transition-colors sm:ml-auto"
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
