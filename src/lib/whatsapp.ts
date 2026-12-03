import { Jurisdiction } from '../types';

const ENV_WHATSAPP = (
  (import.meta.env?.VITE_WHATSAPP_NUMBER as string | undefined) || ''
).replace(/[^0-9]/g, '');

export const DEFAULT_WHATSAPP_NUMBER = ENV_WHATSAPP || '971585850199';

export function resolveWhatsAppNumber(configuredNumber?: string): string {
  const cleaned = (configuredNumber || '').replace(/[^0-9]/g, '');
  if (!cleaned || cleaned === '971500000000') {
    return DEFAULT_WHATSAPP_NUMBER;
  }
  return cleaned;
}

export interface WhatsAppMessageContext {
  phone?: string;
  packageLabel?: string;
  jurisdiction?: Jurisdiction;
  visaCount?: number;
  estimatedAed?: number;
  countryCode?: string;
  trackingCode?: string;
  question?: string;
  section?: string;
}

export function buildWhatsAppMessage(ctx: WhatsAppMessageContext = {}): string {
  const parts: string[] = ['Hello SimplyBizNest UAE Advisory Desk,'];

  if (ctx.question && ctx.question.trim()) {
    parts.push(`I have a setup question: "${ctx.question.trim()}"`);
  } else if (ctx.packageLabel || ctx.jurisdiction) {
    const pkg = ctx.packageLabel || `${ctx.jurisdiction} Formation`;
    const visaText =
      typeof ctx.visaCount === 'number'
        ? ` (${ctx.visaCount} ${ctx.visaCount === 1 ? 'Visa' : 'Visas'})`
        : '';
    const priceText =
      typeof ctx.estimatedAed === 'number' && ctx.estimatedAed > 0
        ? ` — Estimated AED ${ctx.estimatedAed.toLocaleString()}`
        : '';
    parts.push(`I would like a quote for: ${pkg}${visaText}${priceText}.`);
  } else if (ctx.section) {
    parts.push(`I would like to speak with an expert regarding ${ctx.section}.`);
  } else {
    parts.push('I would like to speak with a UAE company formation expert.');
  }

  if (ctx.countryCode) {
    parts.push(`Resident / Contact Region: ${ctx.countryCode}.`);
  }

  if (ctx.trackingCode) {
    parts.push(`Tracking Reference: ${ctx.trackingCode}.`);
  }

  return parts.join(' ');
}

export function buildWhatsAppUrl(ctx: WhatsAppMessageContext = {}): string {
  const digits = resolveWhatsAppNumber(ctx.phone);
  const text = buildWhatsAppMessage(ctx);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
