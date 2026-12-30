import {
  ArrowRight,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import { ChatMessage, SiteConfig } from '../types';

interface FloatingAdvisorProps {
  config: SiteConfig;
  onNavigate: (slug: string, options?: { topic?: string }) => void;
}

const QUICK_PROMPTS = [
  {
    label: 'Free Zone vs Mainland',
    prompt: 'What is the difference between a Free Zone and Dubai Mainland company?',
  },
  {
    label: 'Tax basics',
    prompt: 'Can you explain UAE corporate tax and VAT in plain English?',
  },
  {
    label: 'Bank documents',
    prompt: 'What documents do UAE banks usually ask for when opening a business account?',
  },
];

export function FloatingAdvisor({ config, onNavigate }: FloatingAdvisorProps) {
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: [
        'Hi! Ask us a question about starting a business in the UAE — Free Zone vs Mainland, tax basics or banking documents.',
        'For personalised guidance, book a free 30-minute call or chat on WhatsApp.',
      ].join('\n'),
    },
  ]);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const waUrl = buildWhatsAppUrl({ phone: config.whatsappNumber });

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
      };

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            data.reply ||
            data.error ||
            `Happy to help! Book a free 30-minute call using Get Free Advice or message us on WhatsApp at ${whatsappDisplay}.`,
          requestDetailsForm: Boolean(data.requestDetailsForm),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `We couldn't connect right now. Use Get Free Advice below or chat on WhatsApp at ${whatsappDisplay}.`,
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

  return (
    <div className="fixed bottom-[76px] md:bottom-6 right-4 sm:right-6 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0C1A38] hover:bg-[#1F65ED] text-white shadow-xl border border-white/15 text-xs sm:text-sm font-bold transition-colors"
          aria-label="Ask a question"
        >
          <MessageCircle className="w-4 h-4 text-[#93C5FD] shrink-0" />
          <span>Ask a Question</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] max-w-[390px] bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-9.5rem)] md:max-h-[75vh]">
          <div className="bg-[#0C1A38] text-white px-4 py-3.5 flex items-center justify-between gap-2 border-b border-[#1F65ED]/40">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD] truncate">
                SimplyBizNest
              </p>
              <h3 className="text-sm font-bold truncate mt-0.5">Free Advice Helper</h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white"
                aria-label="Close helper"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#1F65ED] text-white rounded-br-sm'
                      : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>

                {m.role === 'assistant' && m.requestDetailsForm && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onNavigate('contact');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0C1A38] text-white text-xs font-bold hover:bg-[#1F65ED] transition-colors"
                    >
                      <span>Get Free Advice</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {messages.length === 1 && (
              <div className="pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  Quick Topics
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void submitChatMessage(item.prompt)}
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
                <span>Writing a reply...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3.5 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate('contact');
              }}
              className="font-bold text-[#1F65ED] hover:text-[#0C1A38]"
            >
              Get Free Advice
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-semibold text-[#475569] hover:text-[#0C1A38]"
            >
              {whatsappDisplay}
            </a>
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#E2E8F0] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about Free Zone, tax or banking..."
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
