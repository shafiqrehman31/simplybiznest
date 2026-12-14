import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { submitFormationLead } from '../lib/firestoreService';
import {
  BUSINESS_ACTIVITIES,
  calculateSetupCost,
  COUNTRY_CODES,
  detectCountryCodeByTimezone,
} from '../lib/pricing';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import { ChatMessage, Jurisdiction, SiteConfig, ThankYouSubmission } from '../types';

interface FloatingAdvisorProps {
  config: SiteConfig;
  onTrackCode?: (code: string) => void;
  onSubmissionSuccess?: (data: ThankYouSubmission) => void;
}

const QUICK_PROMPTS = [
  { label: 'Request Setup Quote', prompt: 'I would like a tailored quote and pricing for setting up a UAE company.' },
  { label: 'Free Zone vs. Mainland', prompt: 'What is the difference between a UAE Free Zone and Dubai Mainland company?' },
  { label: 'Banking KYC Guide', prompt: 'How does UAE corporate banking KYC work with Wio, Mashreq, or RAKBANK?' },
];

function FormattedMessageText({ text, isUser }: { text: string; isUser: boolean }) {
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }

        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div
              key={idx}
              className={`flex items-start gap-2 rounded-md px-2 py-1 ${
                isUser ? 'bg-white/10' : 'bg-[#F8FAFC] border border-[#E2E8F0]/80'
              }`}
            >
              <span
                className={`font-mono text-[11px] font-bold shrink-0 mt-0.5 ${
                  isUser ? 'text-[#BFDBFE]' : 'text-[#1F65ED]'
                }`}
              >
                {numberedMatch[1]}
              </span>
              <span className="font-medium">{numberedMatch[2]}</span>
            </div>
          );
        }

        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${
                  isUser ? 'bg-[#93C5FD]' : 'bg-[#1F65ED]'
                }`}
              />
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export function FloatingAdvisor({
  config,
  onTrackCode,
  onSubmissionSuccess,
}: FloatingAdvisorProps) {
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: [
        'Welcome to the SimplyBizNest UAE Corporate Formation Assistant.',
        'Ask about Free Zone vs. Dubai Mainland licensing, residency visas, or corporate banking KYC — or share your setup details to receive a custom proposal.',
        `Direct WhatsApp Desk: ${whatsappDisplay}`,
      ].join('\n'),
    },
  ]);

  const [showIntakeForm, setShowIntakeForm] = useState(false);
  const [intakeJurisdiction, setIntakeJurisdiction] = useState<Jurisdiction>('Free Zone');
  const [intakeActivity, setIntakeActivity] = useState<string>(BUSINESS_ACTIVITIES[0].label);
  const [intakeVisaCount, setIntakeVisaCount] = useState<number>(1);
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCode, setLeadCode] = useState(() => detectCountryCodeByTimezone());
  const [leadPhone, setLeadPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [stagingBusy, setStagingBusy] = useState(false);
  const [stagedTracking, setStagedTracking] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, showIntakeForm, stagedTracking, open]);

  const buildWhatsappHref = (customOpts?: Parameters<typeof buildWhatsAppUrl>[0]) => {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.text;
    return buildWhatsAppUrl({
      phone: config.whatsappNumber,
      countryCode: leadCode,
      question: !customOpts ? lastUserMessage : undefined,
      ...customOpts,
    });
  };

  const openIntakeWithDefaults = (quote?: ChatMessage['suggestedQuote']) => {
    if (quote) {
      setIntakeJurisdiction(quote.jurisdiction);
      setIntakeActivity(quote.activity || BUSINESS_ACTIVITIES[0].label);
      setIntakeVisaCount(Math.max(0, Math.min(10, quote.visaCount)));
    }
    setFormError('');
    setShowIntakeForm(true);
  };

  const submitChatMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextMessages.slice(-6),
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        requestDetailsForm?: boolean;
        suggestedQuote?: {
          jurisdiction: Jurisdiction;
          activity: string;
          visaCount: number;
        };
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              data.error ||
              `Our automated assistant is briefly unavailable. Please share your details below or message us directly on WhatsApp at ${whatsappDisplay}.`,
            requestDetailsForm: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.reply || 'How else can I assist with your UAE company setup?',
            requestDetailsForm: Boolean(data.requestDetailsForm || data.suggestedQuote),
            suggestedQuote: data.suggestedQuote,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Unable to reach the assistant right now. Tap below to submit your setup details or connect directly on WhatsApp at ${whatsappDisplay}.`,
          requestDetailsForm: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    await submitChatMessage(input);
  };

  const handleIntakeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = leadName.trim();
    const cleanEmail = leadEmail.trim();
    const cleanPhone = leadPhone.trim().replace(/[^0-9+\-\s]/g, '');

    if (cleanName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (cleanPhone.length < 6) {
      setFormError('Please enter a valid phone / WhatsApp number.');
      return;
    }

    setStagingBusy(true);
    try {
      const breakdown = calculateSetupCost(
        intakeJurisdiction,
        intakeActivity,
        intakeVisaCount,
        config
      );
      const code = await submitFormationLead({
        fullName: cleanName,
        countryCode: leadCode,
        whatsapp: cleanPhone,
        email: cleanEmail,
        jurisdiction: intakeJurisdiction,
        activity: intakeActivity,
        visaCount: intakeVisaCount,
        estimatedAed: breakdown.totalAed,
        estimatedUsd: breakdown.totalUsd,
        source: 'whatsapp-chatbot',
      });

      const setupLabel = `${intakeJurisdiction} (${intakeVisaCount} ${intakeVisaCount === 1 ? 'Visa' : 'Visas'})`;
      let emailDelivered = false;
      let emailNotice = `Confirmation & Simply Biz Profile prepared for ${cleanEmail}.`;

      try {
        const res = await fetch('/api/send-quote-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackingCode: code,
            fullName: cleanName,
            email: cleanEmail,
            phone: `${leadCode} ${cleanPhone}`,
            setupLabel,
            jurisdiction: intakeJurisdiction,
            activity: intakeActivity,
            visaCount: intakeVisaCount,
            estimatedAed: breakdown.totalAed,
            estimatedUsd: breakdown.totalUsd,
            year2RenewalAed: breakdown.year2RenewalAed,
            zeroVisaPriceAed: config.zeroVisaPriceAed,
            oneVisaPriceAed: config.oneVisaPriceAed,
            mainlandPriceAed: config.mainlandPriceAed,
            appUrl: window.location.origin,
            source: 'AI Setup Chatbot',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          delivered?: boolean;
          message?: string;
          error?: string;
        };
        emailDelivered = Boolean(res.ok && data.delivered !== false && !data.error);
        if (data.message) {
          emailNotice = data.message;
        } else if (data.error) {
          emailNotice = data.error;
        }
      } catch {
        // fallback notice preserved
      }

      setStagedTracking(code);
      setShowIntakeForm(false);
      setLeadName('');
      setLeadEmail('');
      setLeadPhone('');

      if (onSubmissionSuccess) {
        setOpen(false);
        onSubmissionSuccess({
          trackingCode: code,
          fullName: cleanName,
          email: cleanEmail,
          phone: `${leadCode} ${cleanPhone}`,
          setupLabel,
          jurisdiction: intakeJurisdiction,
          activity: intakeActivity,
          visaCount: intakeVisaCount,
          estimatedAed: breakdown.totalAed,
          estimatedUsd: breakdown.totalUsd,
          year2RenewalAed: breakdown.year2RenewalAed,
          emailDelivered,
          emailNotice,
          source: 'chatbot',
          submittedAt: new Date().toISOString(),
        });
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: [
            `Thank you, ${cleanName}. Your UAE setup inquiry has been registered under Tracking ID ${code}.`,
            `- Jurisdiction: ${intakeJurisdiction}`,
            `- Visas Requested: ${intakeVisaCount}`,
            `- Business Activity: ${intakeActivity}`,
            `Our corporate formation specialist will send your tailored proposal to ${cleanEmail} and follow up via WhatsApp (${whatsappDisplay}).`,
          ].join('\n'),
        },
      ]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit details right now.');
    } finally {
      setStagingBusy(false);
    }
  };

  return (
    <div className="fixed bottom-[76px] md:bottom-6 right-4 sm:right-6 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0C1A38] hover:bg-[#1F65ED] text-white shadow-xl border border-white/15 text-xs sm:text-sm font-bold transition-colors"
          aria-label="Open UAE Formation Chat"
        >
          <MessageCircle className="w-4 h-4 text-[#93C5FD] shrink-0" />
          <span className="sm:hidden">Setup Chat</span>
          <span className="hidden sm:inline">UAE Setup Assistant</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] max-w-[410px] bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-9.5rem)] md:max-h-[80vh]">
          {/* Drawer Header */}
          <div className="bg-[#0C1A38] text-white px-4 py-3.5 flex items-center justify-between gap-2 border-b border-[#1F65ED]/40">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#93C5FD] shrink-0" />
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD] truncate">
                  SimplyBizNest · UAE Advisory
                </p>
              </div>
              <h3 className="text-sm font-bold truncate mt-0.5">Business Setup Assistant</h3>
              <p className="text-[11px] font-mono text-[#CBD5E1] mt-0.5">
                WhatsApp: {whatsappDisplay}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={buildWhatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1F65ED] hover:bg-[#1e50c4] text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white"
                aria-label="Close UAE Setup Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-3 text-xs sm:text-[13px] shadow-xs ${
                    m.role === 'user'
                      ? 'bg-[#1F65ED] text-white rounded-br-sm'
                      : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-bl-sm'
                  }`}
                >
                  <FormattedMessageText text={m.text} isUser={m.role === 'user'} />
                </div>

                {m.role === 'assistant' &&
                  (m.requestDetailsForm || m.suggestedQuote) &&
                  !showIntakeForm && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openIntakeWithDefaults(m.suggestedQuote)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0C1A38] text-white text-xs font-bold hover:bg-[#1F65ED] transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Share Setup Details</span>
                      </button>
                      <a
                        href={buildWhatsappHref(
                          m.suggestedQuote
                            ? {
                                packageLabel: `${m.suggestedQuote.jurisdiction} — ${m.suggestedQuote.activity}`,
                                jurisdiction: m.suggestedQuote.jurisdiction,
                                visaCount: m.suggestedQuote.visaCount,
                              }
                            : undefined
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1F65ED] bg-white text-[#1F65ED] hover:bg-[#EFF6FF] text-xs font-bold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp {whatsappDisplay}</span>
                      </a>
                    </div>
                  )}
              </div>
            ))}

            {messages.length === 1 && !showIntakeForm && (
              <div className="pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  Quick Topics
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (item.label === 'Request Setup Quote') {
                          openIntakeWithDefaults();
                        } else {
                          submitChatMessage(item.prompt);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#1F65ED] text-[#0C1A38] hover:text-[#1F65ED] text-xs font-semibold transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="inline-flex items-center gap-2 text-xs text-[#475569] bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F65ED]" />
                <span>Preparing advisory response...</span>
              </div>
            )}

            {stagedTracking && (
              <div className="bg-white border border-[#1F65ED]/40 rounded-xl p-3.5 text-xs space-y-2 shadow-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#0C1A38]">
                  <CheckCircle2 className="w-4 h-4 text-[#1F65ED] shrink-0" />
                  <span>
                    Inquiry Registered: <span className="font-mono">{stagedTracking}</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  {onTrackCode && (
                    <button
                      type="button"
                      onClick={() => {
                        onTrackCode(stagedTracking);
                        setOpen(false);
                      }}
                      className="text-[#1F65ED] font-bold hover:underline"
                    >
                      View in Live Tracker
                    </button>
                  )}
                  <a
                    href={buildWhatsappHref({
                      trackingCode: stagedTracking,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0C1A38] font-bold hover:text-[#1F65ED]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#1F65ED]" />
                    <span>Chat on {whatsappDisplay}</span>
                  </a>
                </div>
              </div>
            )}

            {showIntakeForm && (
              <form
                onSubmit={handleIntakeSubmit}
                className="bg-white border border-[#1F65ED] rounded-xl p-3.5 space-y-2.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0C1A38]">
                    <Building2 className="w-3.5 h-3.5 text-[#1F65ED]" />
                    <span>Request Tailored UAE Quote</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIntakeForm(false)}
                    className="text-[11px] font-semibold text-[#64748B] hover:text-[#0C1A38]"
                  >
                    Close
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="e.g. Tariq Al Mansoor"
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Phone / WhatsApp Number *
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={leadCode}
                      onChange={(e) => setLeadCode(e.target.value)}
                      aria-label="Country dialing code"
                      className="w-24 h-9 px-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0C1A38]"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      required
                      maxLength={32}
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder="52 732 9994"
                      className="flex-1 h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-1">
                      Visas Required
                    </label>
                    <select
                      value={intakeVisaCount}
                      onChange={(e) => setIntakeVisaCount(Number(e.target.value))}
                      className="w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0C1A38]"
                    >
                      {Array.from({ length: 11 }, (_, n) => (
                        <option key={n} value={n}>
                          {n === 0 ? '0 Visas (License Only)' : `${n} ${n === 1 ? 'Visa' : 'Visas'}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-1">
                      Office Preference
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] h-9">
                      {(['Free Zone', 'Mainland'] as Jurisdiction[]).map((j) => (
                        <button
                          key={j}
                          type="button"
                          onClick={() => setIntakeJurisdiction(j)}
                          className={`rounded-md text-[11px] font-bold transition-colors ${
                            intakeJurisdiction === j
                              ? 'bg-[#0C1A38] text-white'
                              : 'text-[#475569] hover:text-[#0C1A38]'
                          }`}
                        >
                          {j === 'Free Zone' ? 'Free Zone' : 'Mainland'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Business Type / Activity
                  </label>
                  <select
                    value={intakeActivity}
                    onChange={(e) => setIntakeActivity(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0C1A38]"
                  >
                    {BUSINESS_ACTIVITIES.map((act) => (
                      <option key={act.label} value={act.label}>
                        {act.label}
                      </option>
                    ))}
                  </select>
                </div>

                {formError && (
                  <p role="alert" className="text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={stagingBusy}
                  className="w-full py-2.5 rounded-lg bg-[#1F65ED] hover:bg-[#1e50c4] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {stagingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{stagingBusy ? 'Submitting Details...' : 'Submit & Get Tailored Quote'}</span>
                </button>
              </form>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Direct WhatsApp Quick Handoff Strip */}
          <div className="px-3.5 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#475569] font-medium truncate">
              WhatsApp: <span className="font-mono font-bold text-[#0C1A38]">{whatsappDisplay}</span>
            </span>
            <a
              href={buildWhatsappHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#1F65ED] hover:text-[#0C1A38] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Open WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Input Bar */}
          <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#E2E8F0] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about Free Zone, Mainland, visas, banking..."
              className="flex-1 h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs sm:text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-10 w-10 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] disabled:opacity-50 text-white flex items-center justify-center shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
