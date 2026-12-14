import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  SearchCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { submitFormationLead } from '../lib/firestoreService';
import {
  AED_TO_USD_RATE,
  BUSINESS_ACTIVITIES,
  calculateSetupCost,
  COUNTRY_CODES,
  detectCountryCodeByTimezone,
} from '../lib/pricing';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { Jurisdiction, SiteConfig, ThankYouSubmission } from '../types';

interface CostCalculatorCardProps {
  config: SiteConfig;
  initialJurisdiction?: Jurisdiction;
  initialVisaCount?: number;
  onTrackCode?: (code: string) => void;
  onClose?: () => void;
  onSubmissionSuccess?: (data: ThankYouSubmission) => void;
}

export function CostCalculatorCard({
  config,
  initialJurisdiction,
  initialVisaCount,
  onTrackCode,
  onClose,
  onSubmissionSuccess,
}: CostCalculatorCardProps) {
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(initialJurisdiction || 'Free Zone');
  const [activity, setActivity] = useState<string>(BUSINESS_ACTIVITIES[0].label);
  const [visaCount, setVisaCount] = useState<number>(initialVisaCount ?? 1);
  const [currency, setCurrency] = useState<'AED' | 'USD'>('AED');

  const [showLeadModal, setShowLeadModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('+971');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCountryCode(detectCountryCodeByTimezone());
  }, []);

  useEffect(() => {
    if (initialJurisdiction) setJurisdiction(initialJurisdiction);
  }, [initialJurisdiction]);

  useEffect(() => {
    if (typeof initialVisaCount === 'number') setVisaCount(initialVisaCount);
  }, [initialVisaCount]);

  const breakdown = calculateSetupCost(jurisdiction, activity, visaCount, config);

  const formatMoney = (aedAmount: number): string => {
    if (currency === 'USD') {
      const usd = Math.round(aedAmount / AED_TO_USD_RATE);
      return `$${usd.toLocaleString()} USD`;
    }
    return `AED ${aedAmount.toLocaleString()}`;
  };

  const whatsappEstimateUrl = buildWhatsAppUrl({
    phone: config.whatsappNumber,
    packageLabel: `${jurisdiction} — ${activity}`,
    jurisdiction,
    visaCount,
    estimatedAed: breakdown.totalAed,
    countryCode,
    trackingCode: createdCode || undefined,
  });

  const handleSubmitLead = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setEmailNotice('');

    const cleanName = fullName.trim();
    const cleanPhone = whatsapp.trim().replace(/[^0-9+\-\s]/g, '');

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (cleanPhone.length < 6) {
      setErrorMsg('Please enter a valid WhatsApp number.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanEmail = email.trim();
      const code = await submitFormationLead({
        fullName: cleanName,
        countryCode,
        whatsapp: cleanPhone,
        email: cleanEmail,
        jurisdiction,
        activity,
        visaCount,
        estimatedAed: breakdown.totalAed,
        estimatedUsd: breakdown.totalUsd,
        source: 'calculator',
      });
      const setupLabel = `${jurisdiction} (${visaCount} ${visaCount === 1 ? 'Visa' : 'Visas'})`;
      const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail);
      let emailDelivered = false;
      let resolvedEmailNotice = hasValidEmail
        ? `Confirmation prepared for ${cleanEmail}.`
        : 'Lead details submitted to Simply Biz advisory desk.';

      if (hasValidEmail) {
        try {
          const emailRes = await fetch('/api/send-quote-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              trackingCode: code,
              fullName: cleanName,
              email: cleanEmail,
              phone: `${countryCode} ${cleanPhone}`,
              setupLabel,
              jurisdiction,
              activity,
              visaCount,
              estimatedAed: breakdown.totalAed,
              estimatedUsd: breakdown.totalUsd,
              year2RenewalAed: breakdown.year2RenewalAed,
              zeroVisaPriceAed: config.zeroVisaPriceAed,
              oneVisaPriceAed: config.oneVisaPriceAed,
              mainlandPriceAed: config.mainlandPriceAed,
              appUrl: window.location.origin,
              source: 'Multi-Visa Cost Calculator',
            }),
          });
          const emailData = (await emailRes.json().catch(() => ({}))) as {
            delivered?: boolean;
            message?: string;
            error?: string;
          };
          emailDelivered = Boolean(emailRes.ok && emailData.delivered !== false && !emailData.error);
          if (emailData.message) {
            resolvedEmailNotice = emailData.message;
          } else if (emailData.error) {
            resolvedEmailNotice = emailData.error;
          }
        } catch {
          resolvedEmailNotice = `Tracking ID saved. Email delivery could not complete right now.`;
        }
      } else {
        await fetch('/api/notify-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackingCode: code,
            fullName: cleanName,
            email: '',
            phone: `${countryCode} ${cleanPhone}`,
            setupLabel,
            jurisdiction,
            activity,
            visaCount,
            estimatedAed: breakdown.totalAed,
            estimatedUsd: breakdown.totalUsd,
            appUrl: window.location.origin,
            source: 'Multi-Visa Cost Calculator',
          }),
        }).catch(() => {});
      }

      setShowLeadModal(false);
      setFullName('');
      setWhatsapp('');
      setEmail('');

      if (onSubmissionSuccess) {
        if (onClose) onClose();
        onSubmissionSuccess({
          trackingCode: code,
          fullName: cleanName,
          email: hasValidEmail ? cleanEmail : undefined,
          phone: `${countryCode} ${cleanPhone}`,
          setupLabel,
          jurisdiction,
          activity,
          visaCount,
          estimatedAed: breakdown.totalAed,
          estimatedUsd: breakdown.totalUsd,
          year2RenewalAed: breakdown.year2RenewalAed,
          emailDelivered,
          emailNotice: resolvedEmailNotice,
          source: 'calculator',
          submittedAt: new Date().toISOString(),
        });
      } else {
        setEmailNotice(resolvedEmailNotice);
        setCreatedCode(code);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save your quote. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdCode) return;
    navigator.clipboard?.writeText(createdCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="cost-calculator"
      className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-7 text-[#1E293B] shadow-xl shadow-[#0C1A38]/15 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
              Multi-Visa Cost Calculator
            </p>
            <h2 className="text-xl font-bold text-[#0C1A38] mt-0.5">
              2026 UAE Formation Estimate
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {/* AED / USD Currency Toggle */}
            <div
              className="inline-flex p-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              role="group"
              aria-label="Select display currency"
            >
              {(['AED', 'USD'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setCurrency(unit)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-colors ${
                    currency === unit
                      ? 'bg-[#0C1A38] text-white'
                      : 'text-[#475569] hover:text-[#0C1A38]'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close calculator"
                className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#0C1A38] hover:bg-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Jurisdiction Segmented Toggle */}
        <div className="mt-5">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-2">
            1. Select Jurisdiction
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
            {(['Free Zone', 'Mainland'] as Jurisdiction[]).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setJurisdiction(j)}
                className={`py-2 px-3 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  jurisdiction === j
                    ? 'bg-[#0C1A38] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#0C1A38]'
                }`}
              >
                {j === 'Free Zone' ? 'UAE Free Zone' : 'Dubai Mainland DET'}
              </button>
            ))}
          </div>
        </div>

        {/* Business Activity Selector */}
        <div className="mt-4">
          <label
            htmlFor="calc-activity"
            className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-2"
          >
            2. Business Activity
          </label>
          <select
            id="calc-activity"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0C1A38] font-medium focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
          >
            {BUSINESS_ACTIVITIES.map((item) => (
              <option key={item.label} value={item.label}>
                {item.label} ({item.codeHint})
              </option>
            ))}
          </select>
        </div>

        {/* Visa Count Selector (0 to 10) */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="calc-visas"
              className="text-xs font-bold uppercase tracking-wider text-[#475569]"
            >
              3. UAE Residence Visas (0–10)
            </label>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisaCount((v) => Math.max(0, v - 1))}
                disabled={visaCount <= 0}
                aria-label="Decrease visa count"
                className="w-7 h-7 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white disabled:opacity-40 inline-flex items-center justify-center text-[#0C1A38]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-sm font-bold text-[#1F65ED] tabular-nums min-w-[68px] text-center">
                {visaCount} {visaCount === 1 ? 'Visa' : 'Visas'}
              </span>
              <button
                type="button"
                onClick={() => setVisaCount((v) => Math.min(10, v + 1))}
                disabled={visaCount >= 10}
                aria-label="Increase visa count"
                className="w-7 h-7 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white disabled:opacity-40 inline-flex items-center justify-center text-[#0C1A38]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <input
            id="calc-visas"
            type="range"
            min={0}
            max={10}
            step={1}
            value={visaCount}
            onChange={(e) => setVisaCount(Number(e.target.value))}
            className="w-full accent-[#1F65ED] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-[#475569] mt-1 tabular-nums">
            {[0, 2, 4, 6, 8, 10].map((mark) => (
              <button
                key={mark}
                type="button"
                onClick={() => setVisaCount(mark)}
                className={`px-1 rounded hover:text-[#1F65ED] ${
                  visaCount === mark ? 'font-bold text-[#0C1A38]' : ''
                }`}
              >
                {mark}
              </button>
            ))}
          </div>
        </div>

        {/* Govt vs Service Summary Split */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              UAE Govt / Authority
            </span>
            <span className="font-mono text-sm font-bold text-[#0C1A38] tabular-nums mt-0.5 block">
              {formatMoney(breakdown.govtFeeAed)}
            </span>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Express Service Fee
            </span>
            <span className="font-mono text-sm font-bold text-[#1F65ED] tabular-nums mt-0.5 block">
              {formatMoney(breakdown.serviceFeeAed)}
            </span>
          </div>
        </div>

        {/* Itemized Breakdown List */}
        <div className="mt-4 pt-3 border-t border-[#E2E8F0]">
          <ul className="divide-y divide-[#E2E8F0] text-sm">
            <li className="py-2 flex items-center justify-between">
              <span className="text-[#475569]">Trade License & Registration</span>
              <span className="font-mono font-medium text-[#0C1A38] tabular-nums">
                {formatMoney(breakdown.licenseFeeAed)}
              </span>
            </li>
            <li className="py-2 flex items-center justify-between">
              <span className="text-[#475569]">Establishment Card & File</span>
              <span className="font-mono font-medium text-[#0C1A38] tabular-nums">
                {formatMoney(breakdown.establishmentCardAed)}
              </span>
            </li>
            <li className="py-2 flex items-center justify-between">
              <span className="text-[#475569]">Visa Allocation & Entry Permit</span>
              <span className="font-mono font-medium text-[#0C1A38] tabular-nums">
                {formatMoney(breakdown.visaAllocationAed)}
              </span>
            </li>
            <li className="py-2 flex items-center justify-between">
              <span className="text-[#475569]">Emirates ID & Medical Screening</span>
              <span className="font-mono font-medium text-[#0C1A38] tabular-nums">
                {formatMoney(breakdown.emiratesIdMedicalAed)}
              </span>
            </li>
            <li className="py-2 flex items-center justify-between">
              <span className="text-[#475569]">Corporate Banking KYC Desk</span>
              <span className="font-mono font-semibold text-[#1F65ED] tabular-nums">
                Included
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Total & Action */}
      <div className="mt-4 pt-4 border-t-2 border-[#0C1A38]/10">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Year 1 Turnkey Total
            </span>
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#0C1A38] tabular-nums">
              {formatMoney(breakdown.totalAed)}
            </span>
            <span className="block text-[11px] font-mono text-[#475569] tabular-nums mt-0.5">
              {currency === 'AED'
                ? `≈ $${breakdown.totalUsd.toLocaleString()} USD (1 USD = ${AED_TO_USD_RATE} AED)`
                : `≈ AED ${breakdown.totalAed.toLocaleString()} (1 USD = ${AED_TO_USD_RATE} AED)`}
            </span>
          </div>
          <div className="text-left sm:text-right">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Year 2 Renewal Cap
            </span>
            <span className="font-mono text-base font-bold text-[#1F65ED] tabular-nums">
              {formatMoney(breakdown.year2RenewalAed)} / yr
            </span>
          </div>
        </div>

        {createdCode ? (
          <div className="bg-[#F8FAFC] border border-[#1F65ED]/30 rounded-lg p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#0C1A38] font-bold text-sm">
                <ShieldCheck className="w-4 h-4 text-[#1F65ED]" />
                <span>Form Submitted — Tracking Ready</span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1F65ED] hover:underline"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
            <p className="font-mono text-lg font-bold text-[#0C1A38] mt-1 tabular-nums">
              {createdCode}
            </p>
            {emailNotice && (
              <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{emailNotice}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {onTrackCode && (
                <button
                  type="button"
                  onClick={() => onTrackCode(createdCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0C1A38] text-white text-xs font-medium hover:bg-[#1F65ED] transition-colors"
                >
                  <SearchCheck className="w-3.5 h-3.5" />
                  <span>Open in Live Tracker</span>
                </button>
              )}
              <a
                href={whatsappEstimateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1F65ED] bg-white text-[#1F65ED] text-xs font-bold hover:bg-[#F8FAFC]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setCreatedCode(null);
                  setEmailNotice('');
                }}
                className="px-3 py-1.5 rounded-md border border-[#E2E8F0] bg-white text-xs font-medium text-[#475569] hover:text-[#0C1A38]"
              >
                New Estimate
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowLeadModal(true)}
              className="w-full py-3.5 px-5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <span>Lock Quote &amp; Get Tracking Code</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={whatsappEstimateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#1F65ED] text-[#0C1A38] font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#1F65ED]" />
              <span>Send This {formatMoney(breakdown.totalAed)} Estimate via WhatsApp</span>
            </a>
          </div>
        )}
      </div>

      {/* Lead Submission Modal */}
      {showLeadModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0C1A38]/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-modal-title"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
                  Lock Your Formation Quote
                </p>
                <h3 id="lead-modal-title" className="text-lg font-bold text-[#0C1A38] mt-0.5">
                  Receive Your SBN Tracking Reference
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLeadModal(false)}
                className="text-sm font-medium text-[#475569] hover:text-[#0C1A38] px-2 py-1"
              >
                Close
              </button>
            </div>

            <div className="mt-4 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#475569] font-medium">
                {jurisdiction} · {visaCount} {visaCount === 1 ? 'Visa' : 'Visas'}
              </span>
              <span className="font-mono font-bold text-[#0C1A38] tabular-nums">
                AED {breakdown.totalAed.toLocaleString()} (${breakdown.totalUsd.toLocaleString()})
              </span>
            </div>

            <form onSubmit={handleSubmitLead} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0C1A38] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. Tariq Al Mansoor"
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C1A38] mb-1">
                  WhatsApp Number *
                </label>
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country dialing code"
                    className="w-36 h-10 px-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    maxLength={32}
                    value={whatsapp}
                    onChange={(e) => {
                      setWhatsapp(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="50 123 4567"
                    className="flex-1 h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0C1A38] mb-1">
                  Work Email (For Quote &amp; Company Profile PDF)
                </label>
                <input
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="founder@company.com"
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm text-[#0C1A38] focus:outline-none focus:ring-2 focus:ring-[#1F65ED]"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#1F65ED] hover:bg-[#1e50c4] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submitting ? 'Generating SBN Reference...' : 'Confirm & Generate Tracking Code'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
