import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileDown,
  Mail,
  MessageCircle,
  SearchCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import { SiteConfig, ThankYouSubmission } from '../types';

interface ThankYouViewProps {
  config: SiteConfig;
  submission: ThankYouSubmission | null;
  onTrackCode: (code: string) => void;
  onBackHome: () => void;
}

const SIMPLY_BIZ_PROFILE_PDF_URL =
  '/assets/aistudio/Siimply_Biz_Company_Profile__1__5083de67_5083de67.pdf';
const SIMPLY_BIZ_LOGO_URL = '/assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png';

export function ThankYouView({
  config,
  submission,
  onTrackCode,
  onBackHome,
}: ThankYouViewProps) {
  const [copied, setCopied] = useState(false);
  const [showEmailPreview, setShowEmailPreview] = useState(false);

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
                        Live Tracking Reference ID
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
                      <span>{copied ? 'Copied' : 'Copy Tracking ID'}</span>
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

                {/* Email & Company Profile PDF Box */}
                <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                  <div className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-[#1F65ED] shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      <p className="font-bold text-[#0C1A38]">
                        {submission.emailDelivered && submission.email
                          ? `Welcome email + Simply Biz Company Profile PDF sent from simply-biz.com to ${submission.email}`
                          : submission.email
                            ? `Confirmation prepared from simply-biz.com for ${submission.email}`
                            : 'Simply Biz Company Profile PDF ready'}
                      </p>
                      <p className="mt-1">{submission.emailNotice}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={SIMPLY_BIZ_PROFILE_PDF_URL}
                      download="Simply-Biz-Company-Profile.pdf"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#1F65ED] text-xs font-bold text-[#0C1A38] whitespace-nowrap shrink-0 transition-colors"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#1F65ED]" />
                      <span>Download Simply Biz Profile (PDF)</span>
                    </a>
                    {submission.email && (
                      <button
                        type="button"
                        onClick={() => setShowEmailPreview(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#1F65ED] text-xs font-bold text-[#1F65ED] whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Email Receipt</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#475569] leading-relaxed">
                Your inquiry has been logged. You can track an existing Tracking ID (`SBN-XXXXXX`),
                download the Simply Biz Company Profile PDF, or speak directly with our UAE advisory
                desk on WhatsApp at <strong className="font-mono text-[#0C1A38]">{whatsappDisplay}</strong>.
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
              {submission?.trackingCode && (
                <button
                  type="button"
                  onClick={() => onTrackCode(submission.trackingCode!)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  <SearchCheck className="w-4 h-4" />
                  <span>Track Application Live</span>
                </button>
              )}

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

      {/* Email Receipt Preview Modal (#00106b & #F85507 Simply Biz Template) */}
      {showEmailPreview && submission && (
        <div
          className="fixed inset-0 z-50 bg-[#0C1A38]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="thank-you-email-preview-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEmailPreview(false);
          }}
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-xl w-full overflow-hidden shadow-2xl my-6">
            <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4">
              <span id="thank-you-email-preview-title" className="text-xs font-bold text-[#00106b]">
                Email Preview (from simply-biz.com) — To: {submission.email}
              </span>
              <button
                type="button"
                onClick={() => setShowEmailPreview(false)}
                className="p-1 text-[#475569] hover:text-[#00106b]"
                aria-label="Close email preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-4 bg-white border-b-4 border-[#F85507] flex items-center justify-between gap-4">
              <img
                src={SIMPLY_BIZ_LOGO_URL}
                alt="Simply Biz"
                referrerPolicy="no-referrer"
                className="h-12 w-auto object-contain"
              />
              <div className="text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#F85507]">
                  SIMPLY-BIZ.COM · UAE ADVISORY
                </span>
                <span className="font-mono text-xs font-bold text-[#00106b]">
                  {submission.trackingCode || 'PROFILE-PDF'}
                </span>
              </div>
            </div>

            <div className="px-6 py-5 bg-[#00106b] text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F85507]">
                Welcome from simply-biz.com · SimplyBizNest Inquiry Received
              </p>
              <h3 className="text-lg font-bold mt-1">
                Thank You! Your UAE Business Setup Request Is Active
              </h3>
              <div className="w-20 h-[3px] bg-[#F85507] my-3" />
              {submission.trackingCode && (
                <div className="mt-3 p-3.5 rounded-lg bg-[#071980] border border-[#F85507] flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#FFD8C2]">
                      Live Tracking Reference ID
                    </span>
                    <span className="font-mono text-lg font-bold text-white">
                      {submission.trackingCode}
                    </span>
                  </div>
                  <span className="px-3 py-1.5 rounded bg-[#F85507] text-xs font-bold text-white">
                    01 · Form Submitted
                  </span>
                </div>
              )}
            </div>

            <div className="p-6 text-xs text-[#1E293B] space-y-3">
              <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                {submission.fullName && (
                  <div className="px-4 py-2.5 flex justify-between gap-4 bg-[#F8FAFC]">
                    <span className="text-[#475569]">Applicant</span>
                    <span className="font-bold text-[#00106b]">{submission.fullName}</span>
                  </div>
                )}
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <span className="text-[#475569]">Setup Package</span>
                  <span className="font-bold text-[#F85507]">{submission.setupLabel}</span>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4 bg-[#F8FAFC]">
                  <span className="text-[#475569]">Email Attachment</span>
                  <span className="font-mono font-semibold text-[#00106b]">
                    Simply-Biz-Company-Profile.pdf
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-[#F85507] text-white text-xs font-bold flex items-center justify-between">
              <span>Let&apos;s Set Up Your Business in the UAE</span>
              <span className="font-mono">{whatsappDisplay}</span>
            </div>

            <div className="px-6 py-4 bg-[#000b4d] text-[#CBD5E1] text-xs space-y-1">
              <p className="font-bold text-white">Simply Biz — www.simply-biz.com</p>
              <p>info@simply-biz.com · {whatsappDisplay}</p>
              <p className="text-[11px] text-[#94A3B8]">
                Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
