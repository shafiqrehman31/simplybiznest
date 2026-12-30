import { Jurisdiction } from '../types';

const ENV_WHATSAPP = (
  (import.meta.env?.VITE_WHATSAPP_NUMBER as string | undefined) || ''
).replace(/[^0-9]/g, '');

export const DEFAULT_WHATSAPP_NUMBER = ENV_WHATSAPP || '971527329994';

const LEGACY_WHATSAPP_NUMBERS = new Set(['971500000000', '971585850199']);

export function resolveWhatsAppNumber(configuredNumber?: string): string {
  const cleaned = (configuredNumber || '').replace(/[^0-9]/g, '');
  if (!cleaned || LEGACY_WHATSAPP_NUMBERS.has(cleaned)) {
    return DEFAULT_WHATSAPP_NUMBER;
  }
  return cleaned;
}

export function formatWhatsAppDisplay(configuredNumber?: string): string {
  const digits = resolveWhatsAppNumber(configuredNumber);
  if (digits.startsWith('971') && digits.length === 12) {
    return `+971 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return `+${digits}`;
}

export interface WhatsAppMessageContext {
  phone?: string;
  topic?: string;
  question?: string;
  section?: string;
  packageLabel?: string;
  jurisdiction?: Jurisdiction;
  visaCount?: number;
  estimatedAed?: number;
  countryCode?: string;
  trackingCode?: string;
}

export const DEFAULT_WHATSAPP_MESSAGE =
  "Hi SimplyBizNest, I'd like some free advice about starting a business in the UAE.";

export function buildWhatsAppMessage(ctx: WhatsAppMessageContext = {}): string {
  if (ctx.question && ctx.question.trim()) {
    return `${DEFAULT_WHATSAPP_MESSAGE} Question: "${ctx.question.trim()}"`;
  }
  if (ctx.topic && ctx.topic.trim()) {
    return `Hi SimplyBizNest, I'd like some free advice about ${ctx.topic.trim()}.`;
  }
  if (ctx.section && ctx.section.trim()) {
    return `Hi SimplyBizNest, I'd like some free advice about ${ctx.section.trim()}.`;
  }
  return DEFAULT_WHATSAPP_MESSAGE;
}

export function buildWhatsAppUrl(ctx: WhatsAppMessageContext = {}): string {
  const digits = resolveWhatsAppNumber(ctx.phone);
  const text = buildWhatsAppMessage(ctx);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
