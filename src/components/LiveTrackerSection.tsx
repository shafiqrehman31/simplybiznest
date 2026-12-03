import { AlertCircle, Check, Eye, Loader2, Search, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { lookupOrderStatus } from '../lib/firestoreService';
import { PACKAGE_PRICING } from '../lib/pricing';
import { ORDER_MILESTONES, OrderStatusRecord } from '../types';

interface LiveTrackerSectionProps {
  externalCode?: string | null;
}

const SAMPLE_MANDATE: OrderStatusRecord = {
  trackingCode: 'SBN-DEMO04',
  jurisdiction: 'Free Zone',
  activity: 'Management & Strategy Consultancy',
  visaCount: 1,
  estimatedAed: PACKAGE_PRICING.oneVisa.year1TotalAed,
  status: 'Trade Name',
  milestoneIndex: 3,
  note: 'Sample preview: Trade name reservation confirmed and initial filing / MOA preparation underway ahead of e-license issuance.',
};

export function LiveTrackerSection({ externalCode }: LiveTrackerSectionProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusRecord, setStatusRecord] = useState<OrderStatusRecord | null>(null);
  const [isSampleMode, setIsSampleMode] = useState(false);
  const [searchedCode, setSearchedCode] = useState('');

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    setErrorMsg('');
    setIsSampleMode(false);
    setSearchedCode(clean);

    if (!clean) {
      setStatusRecord(null);
      setErrorMsg('Please enter your tracking reference code (e.g. SBN-102938).');
      return;
    }

    if (!/^SBN-[A-Z0-9]{6,10}$/.test(clean)) {
      setStatusRecord(null);
      setErrorMsg('Invalid format. Use SBN- followed by 6–10 letters/numbers (e.g. SBN-102938).');
      return;
    }

    setLoading(true);
    try {
      const result = await lookupOrderStatus(clean);
      setStatusRecord(result);
      if (!result) {
        setErrorMsg(`No active mandate found for ${clean}. Check your reference or preview the sample flow.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to query tracker right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalCode) {
      setCodeInput(externalCode);
      runLookup(externalCode);
    }
  }, [externalCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runLookup(codeInput);
  };

  const handleClear = () => {
    setCodeInput('');
    setSearchedCode('');
    setErrorMsg('');
    setStatusRecord(null);
    setIsSampleMode(false);
  };

  const handlePreviewSample = () => {
    setErrorMsg('');
    setSearchedCode('');
    setStatusRecord(SAMPLE_MANDATE);
    setIsSampleMode(true);
  };

  const activeIndex = statusRecord ? statusRecord.milestoneIndex : -1;
  const totalStages = ORDER_MILESTONES.length;
  const progressPercent =
    statusRecord && activeIndex >= 0
      ? Math.min(100, Math.round(((activeIndex + 1) / totalStages) * 100))
      : 0;

  return (
    <section id="tracker" className="py-16 sm:py-20 bg-white border-t border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Explanatory & Search Column */}
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F65ED]">
              Real-Time Milestone Verification
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0C1A38] mt-2">
              Live Application Progress Tracker
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              Every quote generates an isolated tracking reference. Enter your{' '}
              <span className="font-mono font-semibold text-[#0C1A38]">SBN-XXXXXX</span> code to
              inspect live incorporation progress without exposing personal contact records.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. SBN-102938"
                  maxLength={20}
                  aria-label="Tracking Reference Code"
                  className={`w-full h-11 pl-10 pr-9 rounded-lg border bg-[#F8FAFC] font-mono text-sm font-medium text-[#0C1A38] focus:bg-white focus:outline-none focus:ring-2 ${
                    errorMsg
                      ? 'border-red-300 focus:ring-red-400'
                      : 'border-[#E2E8F0] focus:ring-[#1F65ED]'
                  }`}
                />
                {(codeInput || isSampleMode) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label="Clear tracker input"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0C1A38]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="h-11 px-5 rounded-lg bg-[#0C1A38] hover:bg-[#1F65ED] disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Empty / Sample Preview Controls */}
            {!statusRecord && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0] text-xs">
                <span className="text-[#475569]">Want to see how the 7 milestones look?</span>
                <button
                  type="button"
                  onClick={handlePreviewSample}
                  className="inline-flex items-center gap-1.5 font-bold text-[#1F65ED] hover:text-[#0C1A38]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Sample Mandate</span>
                </button>
              </div>
            )}
          </div>

          {/* Right 7-Milestone Architectural Card */}
          <div className="lg:col-span-7 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    7-Stage Formation Pipeline
                  </span>
                  {isSampleMode ? (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                      Sample Preview
                    </span>
                  ) : statusRecord ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                      Active Mandate
                    </span>
                  ) : errorMsg ? (
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold">
                      Not Found
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-slate-200/70 text-[#475569] text-[11px] font-bold">
                      Awaiting Lookup
                    </span>
                  )}
                </div>

                <p className="font-mono text-lg font-bold text-[#0C1A38] mt-1 tabular-nums">
                  {statusRecord ? statusRecord.trackingCode : searchedCode || 'Awaiting Tracking ID'}
                </p>
              </div>

              {statusRecord ? (
                <div className="text-left sm:text-right text-xs text-[#475569]">
                  <p className="font-bold text-[#0C1A38]">
                    {statusRecord.jurisdiction} · {statusRecord.visaCount}{' '}
                    {statusRecord.visaCount === 1 ? 'Visa' : 'Visas'}
                  </p>
                  <p className="font-mono text-[#1F65ED] font-bold mt-0.5 tabular-nums">
                    AED {statusRecord.estimatedAed.toLocaleString()} · Stage {activeIndex + 1} of{' '}
                    {totalStages}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#475569]">
                  Enter a tracking ID or submit a quote above to view live progress
                </p>
              )}
            </div>

            {/* Linear Progress Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#475569] mb-1.5">
                <span>Completion Progress</span>
                <span className="font-bold text-[#0C1A38]">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full bg-[#1F65ED] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* 7-Step Milestone Stepper */}
            <ul className="mt-6 relative space-y-4">
              <span
                aria-hidden="true"
                className="absolute left-[13px] top-3 bottom-3 w-[2px] bg-[#1F65ED]/25"
              />
              {ORDER_MILESTONES.map((milestone, idx) => {
                const isDone = statusRecord ? idx < activeIndex : false;
                const isCurrent = statusRecord ? idx === activeIndex : false;

                return (
                  <li key={milestone} className="relative pl-10 flex items-start justify-between gap-4">
                    <span
                      className={`absolute left-0 top-0.5 w-7 h-7 rounded-md flex items-center justify-center text-xs font-mono font-bold border transition-colors ${
                        isDone
                          ? 'bg-[#1F65ED] border-[#1F65ED] text-white'
                          : isCurrent
                            ? 'bg-[#0C1A38] border-[#0C1A38] text-white'
                            : 'bg-white border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : `0${idx + 1}`}
                    </span>

                    <div className="flex-1 pb-3 border-b border-[#E2E8F0] last:border-b-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            isDone || isCurrent ? 'text-[#0C1A38]' : 'text-[#475569]'
                          }`}
                        >
                          {milestone}
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            isDone
                              ? 'text-[#1F65ED]'
                              : isCurrent
                                ? 'text-[#0C1A38]'
                                : 'text-[#475569] font-medium'
                          }`}
                        >
                          {isDone ? 'Completed' : isCurrent ? 'In Progress' : 'Scheduled'}
                        </span>
                      </div>
                      {isCurrent && statusRecord?.note && (
                        <p className="text-xs text-[#475569] mt-1">{statusRecord.note}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
