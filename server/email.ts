import fs from 'fs';
import net from 'net';
import nodemailer from 'nodemailer';
import path from 'path';
import { generateProposalBookletPdf } from './booklet.ts';

export const COMPANY_PROFILE_PDF_FILENAME = 'Simply-Biz-Company-Profile.pdf';
export const COMPANY_PROFILE_PDF_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Siimply_Biz_Company_Profile__1__5083de67_5083de67.pdf'
);
export const SIMPLYBIZ_LOGO_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png'
);

export const SIMPLYBIZ_ORIGIN = 'https://simply-biz.com';
export const SIMPLYBIZ_WEBSITE_DISPLAY = 'www.simply-biz.com';
export const SIMPLYBIZ_DEFAULT_EMAIL = 'info@simply-biz.com';
export const SIMPLYBIZ_DEFAULT_FROM = 'Simply Biz <info@simply-biz.com>';
export const SIMPLYBIZNEST_RESEND_FALLBACK_FROM = 'Simply Biz <info@simplybiznest.com>';
export const SIMPLYBIZ_PHONE_DISPLAY = '+971 52 732 9994';
export const SIMPLYBIZ_PHONE_DIGITS = '971527329994';
export const SIMPLYBIZ_ADDRESS =
  'Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai';

export const SIMPLYBIZ_NAVY = '#00106b';
export const SIMPLYBIZ_NAVY_DEEP = '#000b4d';
export const SIMPLYBIZ_ORANGE = '#F85507';

export const DEFAULT_LEAD_NOTIFICATION_RECIPIENTS = [
  'anasicm@gmail.com',
  'shafiq.rehman31@gmail.com',
];

export interface QuoteEmailPayload {
  trackingCode: string;
  fullName: string;
  email: string;
  phone: string;
  setupLabel: string;
  jurisdiction: string;
  activity: string;
  visaCount: number;
  estimatedAed: number;
  estimatedUsd: number;
  year2RenewalAed?: number;
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
  appUrl?: string;
  source?: string;
  notifyAdmins?: boolean;
}

export interface LeadAlertPayload {
  trackingCode: string;
  fullName: string;
  email: string;
  phone: string;
  setupLabel: string;
  jurisdiction: string;
  activity: string;
  visaCount: number;
  estimatedAed?: number;
  estimatedUsd?: number;
  source?: string;
  appUrl?: string;
}

export interface QuoteEmailResult {
  delivered: boolean;
  mode: 'relay' | 'smtp' | 'resend' | 'preview';
  trackingCode: string;
  subject: string;
  messageId?: string;
  attachmentFilename: string;
  message: string;
  adminNotified?: string[];
  adminNotificationError?: string;
}

export interface EmailConfigSummary {
  configured: boolean;
  mode: 'relay' | 'resend' | 'smtp' | 'preview';
  host: string;
  port: number;
  secure: boolean;
  from: string;
  replyTo: string;
  hasUser: boolean;
  hasPass: boolean;
  missingKeys?: string[];
  legacySenderDisabled?: boolean;
  leadNotificationRecipients: string[];
}

export interface ConnectivityProbeItem {
  target: string;
  port: number;
  reachable: boolean;
  latencyMs: number;
  detail: string;
}

function stripWrappingQuotes(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(raw: string): string {
  return String(raw).replace(/[\r\n]+/g, ' ').trim();
}

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '0.0.0.0';
}

function resolvePublicBaseUrl(appUrl?: string): string {
  const candidate = stripWrappingQuotes(appUrl);
  const envUrl = stripWrappingQuotes(process.env.APP_URL);

  const tryParseOrigin = (raw: string): URL | null => {
    if (!raw || raw === 'MY_APP_URL') return null;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed;
      }
    } catch {
      // ignore malformed URL
    }
    return null;
  };

  const parsedCandidate = tryParseOrigin(candidate);
  const parsedEnv = tryParseOrigin(envUrl);

  if (parsedCandidate && !isLocalHostname(parsedCandidate.hostname)) {
    return parsedCandidate.origin;
  }
  if (parsedEnv && !isLocalHostname(parsedEnv.hostname)) {
    return parsedEnv.origin;
  }
  return 'https://simplybiznest.com';
}

function isDisabledSimplyBizNestValue(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.includes('simplybiznest.com');
}

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>\s]+@[^>\s]+)>/);
  if (match?.[1]) return match[1].trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim())) return raw.trim();
  return SIMPLYBIZ_DEFAULT_EMAIL;
}

function parseRelayUrl(raw: string): URL | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed;
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

export function getLeadNotificationRecipients(): string[] {
  const combined = [
    stripWrappingQuotes(process.env.LEAD_NOTIFY_EMAILS),
    stripWrappingQuotes(process.env.ADMIN_LEAD_EMAIL),
  ]
    .filter(Boolean)
    .join(',');

  const extra = combined
    ? combined
        .split(/[,\s;]+/)
        .map((s) => s.trim())
        .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s))
    : [];

  return Array.from(new Set([...DEFAULT_LEAD_NOTIFICATION_RECIPIENTS, ...extra]));
}

function resolveMailEnv() {
  const rawRelayUrl = stripWrappingQuotes(process.env.MAIL_RELAY_URL);
  const mailRelayUrlObj = parseRelayUrl(rawRelayUrl);
  const mailRelayUrl = mailRelayUrlObj ? mailRelayUrlObj.toString() : '';
  const mailRelaySecret = stripWrappingQuotes(process.env.MAIL_RELAY_SECRET);

  const resendKey = stripWrappingQuotes(process.env.RESEND_API_KEY);
  const smtpUrl = stripWrappingQuotes(process.env.SMTP_URL);
  const rawUser = stripWrappingQuotes(process.env.SMTP_USER);
  const rawHost = stripWrappingQuotes(process.env.SMTP_HOST);
  const smtpPass = stripWrappingQuotes(process.env.SMTP_PASS);

  // Welcome emails from simplybiznest.com are disabled; ignore legacy simplybiznest.com SMTP settings
  const legacySenderDisabled =
    isDisabledSimplyBizNestValue(rawUser) || isDisabledSimplyBizNestValue(rawHost);
  const smtpUser = legacySenderDisabled ? '' : rawUser;
  const cleanRawHost = legacySenderDisabled ? '' : rawHost;

  const inferredSimplyBiz = !cleanRawHost && smtpUser.toLowerCase().endsWith('@simply-biz.com');
  const smtpHost = cleanRawHost || (inferredSimplyBiz ? 'mail.simply-biz.com' : '');
  const rawPort = Number(stripWrappingQuotes(process.env.SMTP_PORT) || 0);
  const smtpPort = rawPort || (inferredSimplyBiz ? 465 : 587);
  const rawSecure = stripWrappingQuotes(process.env.SMTP_SECURE).toLowerCase();
  const smtpSecure =
    smtpPort === 465
      ? true
      : smtpPort === 587
        ? false
        : rawSecure === 'true';

  const rawFrom = stripWrappingQuotes(process.env.SMTP_FROM);
  const smtpFrom =
    rawFrom && !isDisabledSimplyBizNestValue(rawFrom)
      ? rawFrom
      : smtpUser
        ? `Simply Biz <${smtpUser}>`
        : SIMPLYBIZ_DEFAULT_FROM;

  const rawReplyTo = stripWrappingQuotes(process.env.EMAIL_REPLY_TO);
  const replyTo =
    rawReplyTo && !isDisabledSimplyBizNestValue(rawReplyTo)
      ? rawReplyTo
      : extractEmailAddress(smtpFrom);

  const rawResendFrom = stripWrappingQuotes(process.env.RESEND_FROM);
  const rawResendFallbackFrom = stripWrappingQuotes(process.env.RESEND_FALLBACK_FROM);
  const resendFrom = rawResendFrom || smtpFrom;
  const resendFallbackFrom = rawResendFallbackFrom || SIMPLYBIZNEST_RESEND_FALLBACK_FROM;

  const missingKeys: string[] = [];
  if (!mailRelayUrl && !resendKey && !smtpUrl) {
    if (!smtpHost) missingKeys.push('SMTP_HOST');
    if (!smtpUser) missingKeys.push('SMTP_USER');
    if (!smtpPass) missingKeys.push('SMTP_PASS');
  }

  return {
    mailRelayUrl,
    mailRelayUrlObj,
    mailRelaySecret,
    resendKey,
    resendFrom,
    resendFallbackFrom,
    smtpUrl,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass: legacySenderDisabled ? '' : smtpPass,
    smtpFrom,
    replyTo,
    missingKeys,
    legacySenderDisabled,
  };
}

export function getEmailConfigSummary(): EmailConfigSummary {
  const {
    mailRelayUrl,
    mailRelayUrlObj,
    resendKey,
    resendFrom,
    smtpUrl,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    replyTo,
    missingKeys,
    legacySenderDisabled,
  } = resolveMailEnv();

  const leadNotificationRecipients = getLeadNotificationRecipients();

  if (mailRelayUrl && mailRelayUrlObj) {
    return {
      configured: true,
      mode: 'relay',
      host: mailRelayUrlObj.hostname,
      port: Number(mailRelayUrlObj.port) || (mailRelayUrlObj.protocol === 'https:' ? 443 : 80),
      secure: mailRelayUrlObj.protocol === 'https:',
      from: smtpFrom,
      replyTo,
      hasUser: true,
      hasPass: true,
      missingKeys: [],
      legacySenderDisabled,
      leadNotificationRecipients,
    };
  }

  if (resendKey) {
    return {
      configured: true,
      mode: 'resend',
      host: 'api.resend.com',
      port: 443,
      secure: true,
      from: resendFrom,
      replyTo,
      hasUser: true,
      hasPass: true,
      missingKeys: [],
      legacySenderDisabled,
      leadNotificationRecipients,
    };
  }

  const hasSmtp = Boolean(smtpUrl || (smtpHost && smtpUser && smtpPass));
  return {
    configured: hasSmtp,
    mode: hasSmtp ? 'smtp' : 'preview',
    host: smtpHost || (smtpUrl ? 'SMTP_URL' : 'Not configured'),
    port: smtpPort,
    secure: smtpSecure,
    from: smtpFrom,
    replyTo,
    hasUser: Boolean(smtpUser || smtpUrl),
    hasPass: Boolean(smtpPass || smtpUrl),
    missingKeys: hasSmtp ? [] : missingKeys,
    legacySenderDisabled,
    leadNotificationRecipients,
  };
}

function probeTcp(host: string, port: number, timeoutMs = 4000): Promise<ConnectivityProbeItem> {
  const started = Date.now();
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: timeoutMs }, () => {
      const latencyMs = Date.now() - started;
      socket.destroy();
      resolve({
        target: host,
        port,
        reachable: true,
        latencyMs,
        detail: `Connected in ${latencyMs}ms`,
      });
    });

    socket.on('error', (err: NodeJS.ErrnoException) => {
      const latencyMs = Date.now() - started;
      socket.destroy();
      resolve({
        target: host,
        port,
        reachable: false,
        latencyMs,
        detail: err.code || err.message || 'Connection error',
      });
    });

    socket.on('timeout', () => {
      const latencyMs = Date.now() - started;
      socket.destroy();
      resolve({
        target: host,
        port,
        reachable: false,
        latencyMs,
        detail: `Timed out after ${timeoutMs}ms (blocked by firewall or unreachable)`,
      });
    });
  });
}

export async function diagnoseEmailConnectivity(): Promise<ConnectivityProbeItem[]> {
  const cfg = getEmailConfigSummary();
  const targets: Array<[string, number]> = [
    ['smtp.office365.com', 587],
    ['mail.simply-biz.com', 465],
    ['mail.simply-biz.com', 587],
    ['simply-biz.com', 443],
    ['smtpout.secureserver.net', 465],
    ['api.resend.com', 443],
  ];

  if (
    (cfg.mode === 'smtp' || cfg.mode === 'relay') &&
    cfg.host &&
    cfg.host !== 'SMTP_URL' &&
    cfg.host !== 'Not configured' &&
    /^[a-zA-Z0-9.-]+$/.test(cfg.host) &&
    !targets.some(([h, p]) => h === cfg.host && p === cfg.port)
  ) {
    targets.unshift([cfg.host, cfg.port]);
  }

  return Promise.all(targets.map(([host, port]) => probeTcp(host, port, 4000)));
}

async function getSimplyBizProfilePdfBuffer(fallbackPrices?: {
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
}): Promise<Buffer> {
  if (fs.existsSync(COMPANY_PROFILE_PDF_PATH)) {
    return fs.promises.readFile(COMPANY_PROFILE_PDF_PATH);
  }
  return generateProposalBookletPdf({
    zeroVisaPriceAed: fallbackPrices?.zeroVisaPriceAed || 5999,
    oneVisaPriceAed: fallbackPrices?.oneVisaPriceAed || 10500,
    mainlandPriceAed: fallbackPrices?.mainlandPriceAed || 10999,
  });
}

function getLogoAttachments(): Array<{ filename: string; path: string; cid: string }> {
  if (!fs.existsSync(SIMPLYBIZ_LOGO_PATH)) return [];
  return [
    {
      filename: 'simply-biz-logo.png',
      path: SIMPLYBIZ_LOGO_PATH,
      cid: 'simplybiz-logo',
    },
  ];
}

function renderSimplyBizEmailShell(opts: {
  title: string;
  headerRightTag: string;
  headerRightRef: string;
  logoSrc: string;
  eyebrow: string;
  heroTitle: string;
  heroLeadHtml: string;
  heroCalloutHtml?: string;
  bodyHtml: string;
  ctaBannerText: string;
  ctaBannerHref: string;
  senderEmail: string;
}): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F4F6FB;font-family:Arial,Helvetica,sans-serif;color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F6FB;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background-color:#FFFFFF;border:1px solid #DCE3F0;border-radius:10px;overflow:hidden;">
            <!-- Top White Header with Simply Biz Logo & Brand Accent Bar -->
            <tr>
              <td style="background-color:#FFFFFF;padding:20px 28px;border-bottom:4px solid ${SIMPLYBIZ_ORANGE};">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle">
                      <a href="${SIMPLYBIZ_ORIGIN}" style="text-decoration:none;border:0;">
                        <img src="${opts.logoSrc}" alt="Simply Biz" height="54" style="display:block;height:54px;width:auto;border:0;" />
                      </a>
                    </td>
                    <td align="right" valign="middle">
                      <span style="display:inline-block;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${SIMPLYBIZ_ORANGE};">${escapeHtml(opts.headerRightTag)}</span><br />
                      <span style="font-family:Consolas,'Courier New',monospace;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};">${escapeHtml(opts.headerRightRef)}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Simply Biz #00106b Navy Hero Banner with #F85507 Accent -->
            <tr>
              <td style="background-color:${SIMPLYBIZ_NAVY};padding:28px 28px 26px 28px;color:#FFFFFF;">
                <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${SIMPLYBIZ_ORANGE};">
                  ${escapeHtml(opts.eyebrow)}
                </p>
                <h1 style="margin:0;font-size:23px;line-height:1.28;font-weight:800;color:#FFFFFF;">
                  ${escapeHtml(opts.heroTitle)}
                </h1>
                <div style="width:92px;height:3px;background-color:${SIMPLYBIZ_ORANGE};margin:14px 0 16px 0;"></div>
                <p style="margin:0;font-size:14px;line-height:1.65;color:#E2E8F0;">
                  ${opts.heroLeadHtml}
                </p>
                ${opts.heroCalloutHtml || ''}
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding:26px 28px;background-color:#FFFFFF;">
                ${opts.bodyHtml}
              </td>
            </tr>

            <!-- Signature Simply Biz #F85507 Orange CTA Band -->
            <tr>
              <td style="background-color:${SIMPLYBIZ_ORANGE};padding:18px 28px;color:#FFFFFF;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle">
                      <p style="margin:0;font-size:15px;font-weight:800;color:#FFFFFF;">
                        Let&apos;s Set Up Your Business in the UAE
                      </p>
                      <p style="margin:3px 0 0 0;font-size:12px;color:#FFF7ED;">
                        ${escapeHtml(opts.ctaBannerText)}
                      </p>
                    </td>
                    <td align="right" valign="middle">
                      <a href="${escapeHtml(opts.ctaBannerHref)}" style="display:inline-block;background-color:${SIMPLYBIZ_NAVY};color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:10px 16px;border-radius:6px;white-space:nowrap;">
                        WhatsApp ${SIMPLYBIZ_PHONE_DISPLAY}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Deep Navy #00106b Footer matching Simply Biz Company Profile -->
            <tr>
              <td style="background-color:${SIMPLYBIZ_NAVY_DEEP};padding:24px 28px;color:#CBD5E1;">
                <p style="margin:0 0 10px 0;font-size:13px;font-weight:700;color:#FFFFFF;">
                  Simply Biz — UAE Business Setup &amp; Corporate Services (<a href="${SIMPLYBIZ_ORIGIN}" style="color:#FFFFFF;text-decoration:none;">${SIMPLYBIZ_WEBSITE_DISPLAY}</a>)
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:12px;line-height:1.6;color:#E2E8F0;">
                  <tr>
                    <td style="padding:2px 0;width:96px;color:${SIMPLYBIZ_ORANGE};font-weight:700;">Telephone:</td>
                    <td style="padding:2px 0;">${SIMPLYBIZ_PHONE_DISPLAY}</td>
                  </tr>
                  <tr>
                    <td style="padding:2px 0;color:${SIMPLYBIZ_ORANGE};font-weight:700;">Email:</td>
                    <td style="padding:2px 0;"><a href="mailto:${escapeHtml(opts.senderEmail)}" style="color:#FFFFFF;text-decoration:none;">${escapeHtml(opts.senderEmail)}</a></td>
                  </tr>
                  <tr>
                    <td style="padding:2px 0;color:${SIMPLYBIZ_ORANGE};font-weight:700;">Website:</td>
                    <td style="padding:2px 0;"><a href="${SIMPLYBIZ_ORIGIN}" style="color:#FFFFFF;text-decoration:none;">${SIMPLYBIZ_WEBSITE_DISPLAY}</a></td>
                  </tr>
                  <tr>
                    <td style="padding:2px 0;vertical-align:top;color:${SIMPLYBIZ_ORANGE};font-weight:700;">Address:</td>
                    <td style="padding:2px 0;">${SIMPLYBIZ_ADDRESS}</td>
                  </tr>
                </table>
                <p style="margin:14px 0 0 0;font-size:11px;line-height:1.5;color:#94A3B8;border-top:1px solid #1E328A;padding-top:12px;">
                  Regulatory Notice: Trade licenses and residency visas are issued solely by competent UAE authorities. Corporate bank account approval remains subject to independent bank KYC/AML compliance under CBUAE regulations.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildQuoteEmailTemplate(
  payload: QuoteEmailPayload,
  useCidLogos: boolean
): { subject: string; html: string; text: string } {
  const baseUrl = resolvePublicBaseUrl(payload.appUrl);
  const trackerUrl = `${baseUrl}/#tracker`;
  const logoSrc = useCidLogos
    ? 'cid:simplybiz-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png`;

  const safeTracking = escapeHtml(payload.trackingCode);
  const safeName = escapeHtml(payload.fullName);
  const safeEmail = escapeHtml(payload.email);
  const safePhone = escapeHtml(payload.phone);
  const safeSetup = escapeHtml(payload.setupLabel);
  const safeJurisdiction = escapeHtml(payload.jurisdiction);
  const safeActivity = escapeHtml(payload.activity);
  const visaText = `${payload.visaCount} ${payload.visaCount === 1 ? 'Residence Visa' : 'Residence Visas'}`;
  const safeAed = `AED ${Number(payload.estimatedAed).toLocaleString()}`;
  const safeUsd = `$${Number(payload.estimatedUsd).toLocaleString()} USD`;
  const safeRenewal =
    payload.year2RenewalAed && payload.year2RenewalAed > 0
      ? `AED ${Number(payload.year2RenewalAed).toLocaleString()} / yr`
      : 'Disclosed prior to authority filing';

  const mailEnv = resolveMailEnv();
  const senderEmail = mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL;
  const safeSenderEmail = escapeHtml(senderEmail);

  const subject = sanitizeHeaderValue(
    `Thank You from Simply Biz — Request ${payload.trackingCode} & Company Profile PDF`
  );

  const heroCalloutHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;background-color:#071980;border:1px solid ${SIMPLYBIZ_ORANGE};border-radius:8px;">
      <tr>
        <td style="padding:15px 18px;">
          <span style="display:block;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#FFD8C2;font-weight:700;">Live Tracking Reference ID</span>
          <span style="display:block;margin-top:4px;font-family:Consolas,'Courier New',monospace;font-size:22px;font-weight:700;color:#FFFFFF;letter-spacing:0.04em;">${safeTracking}</span>
          <span style="display:block;margin-top:4px;font-size:12px;color:#E2E8F0;">Current Stage: <strong style="color:#FFFFFF;">01 · Form Submitted</strong></span>
        </td>
        <td align="right" valign="middle" style="padding:15px 18px;">
          <a href="${escapeHtml(trackerUrl)}" style="display:inline-block;background-color:${SIMPLYBIZ_ORANGE};color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:11px 18px;border-radius:6px;white-space:nowrap;">
            Track Progress Live
          </a>
        </td>
      </tr>
    </table>`;

  const whatWeDoItems = [
    ['01', 'Company Formation', 'Business activity, legal structure, trade name and registration.'],
    ['02', 'Free Zone Licensing', 'Choosing a suitable free zone and applying for your licence.'],
    ['03', 'Mainland Licensing', 'Mainland trade licence applications and approvals.'],
    ['04', 'Investor Residence Visas', 'Visa application, medical test and Emirates ID steps.'],
    ['05', 'Corporate Banking Advisory', 'Choosing a bank and preparing your account application.'],
  ];

  const whatWeDoHtml = whatWeDoItems
    .map(
      ([num, title, desc]) => `
      <tr>
        <td width="40" valign="middle" style="background-color:${SIMPLYBIZ_NAVY};color:#FFFFFF;font-size:12px;font-weight:700;text-align:center;padding:10px 6px;border-bottom:3px solid #FFFFFF;">
          ${num}
        </td>
        <td valign="middle" style="background-color:#F4F6FB;padding:10px 14px;border-bottom:3px solid #FFFFFF;">
          <span style="display:block;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};">${escapeHtml(title)}</span>
          <span style="display:block;font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(desc)}</span>
        </td>
      </tr>`
    )
    .join('');

  const bodyHtml = `
    <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:800;color:${SIMPLYBIZ_NAVY};">
      Your Submitted Setup Details
    </h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DCE3F0;border-radius:8px;border-collapse:collapse;">
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;width:42%;">Applicant Name</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeName}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Email Address</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:600;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeEmail}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Phone / WhatsApp</td>
        <td style="padding:10px 14px;font-size:13px;font-family:Consolas,'Courier New',monospace;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safePhone}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Selected Setup Package</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_ORANGE};border-bottom:1px solid #E2E8F0;">${safeSetup}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Jurisdiction &amp; Visas</td>
        <td style="padding:10px 14px;font-size:13px;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeJurisdiction} · ${escapeHtml(visaText)}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Business Activity</td>
        <td style="padding:10px 14px;font-size:13px;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeActivity}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Estimated Year 1 Total</td>
        <td style="padding:10px 14px;font-size:14px;font-family:Consolas,'Courier New',monospace;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeAed} <span style="font-weight:400;color:#475569;">(${safeUsd})</span></td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;">Year 2 Renewal Cap</td>
        <td style="padding:10px 14px;font-size:13px;font-family:Consolas,'Courier New',monospace;font-weight:600;color:${SIMPLYBIZ_NAVY};">${escapeHtml(safeRenewal)}</td>
      </tr>
    </table>

    <!-- Attached Simply Biz Company Profile Callout -->
    <div style="margin-top:20px;padding:16px 18px;background-color:#FFF7ED;border:1px solid ${SIMPLYBIZ_ORANGE};border-radius:8px;">
      <p style="margin:0 0 6px 0;font-size:13px;font-weight:800;color:${SIMPLYBIZ_NAVY};">
        Attached: Simply Biz Company Profile (PDF)
      </p>
      <p style="margin:0;font-size:13px;line-height:1.55;color:#1E293B;">
        We have attached <strong>${COMPANY_PROFILE_PDF_FILENAME}</strong> with an overview of Simply Biz services, licensing options, investor residency steps, and direct Dubai advisory contact details.
      </p>
    </div>

    <!-- What We Do Strip Matching Simply Biz Profile PDF -->
    <div style="margin-top:22px;">
      <p style="margin:0 0 10px 0;font-size:14px;font-weight:800;color:${SIMPLYBIZ_NAVY};">
        How Simply Biz Supports Your Launch
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${whatWeDoHtml}
      </table>
    </div>

    <p style="margin:18px 0 0 0;font-size:12px;line-height:1.6;color:#475569;">
      Need to adjust your visa count or business activity? Reply directly to <a href="mailto:${safeSenderEmail}" style="color:${SIMPLYBIZ_ORANGE};text-decoration:none;font-weight:700;">${safeSenderEmail}</a> with reference <strong>${safeTracking}</strong>.
    </p>`;

  const html = renderSimplyBizEmailShell({
    title: subject,
    headerRightTag: 'SIMPLY-BIZ.COM · UAE ADVISORY',
    headerRightRef: payload.trackingCode,
    logoSrc,
    eyebrow: 'Welcome from simply-biz.com · SimplyBizNest Inquiry Received',
    heroTitle: 'Thank You! Your UAE Business Setup Request Is Active',
    heroLeadHtml: `Dear ${safeName}, thank you for submitting your UAE company formation inquiry on simplybiznest.com. Your request is registered with our corporate advisory team at <a href="${SIMPLYBIZ_ORIGIN}" style="color:#FFD8C2;text-decoration:none;font-weight:700;">www.simply-biz.com</a>, and our official Company Profile PDF is attached below.`,
    heroCalloutHtml,
    bodyHtml,
    ctaBannerText: 'Contact Simply Biz directly on WhatsApp or call our Dubai desk.',
    ctaBannerHref: `https://wa.me/${SIMPLYBIZ_PHONE_DIGITS}?text=${encodeURIComponent(
      `Hello Simply Biz Team, my Tracking ID is ${payload.trackingCode} (${payload.setupLabel}).`
    )}`,
    senderEmail,
  });

  const text = [
    `Simply Biz (${SIMPLYBIZ_WEBSITE_DISPLAY}) — Thank You & UAE Company Setup Confirmation`,
    ``,
    `Tracking ID: ${payload.trackingCode}`,
    `Current Stage: 01 - Form Submitted`,
    ``,
    `Applicant: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `Phone / WhatsApp: ${payload.phone}`,
    `Package: ${payload.setupLabel}`,
    `Jurisdiction & Visas: ${payload.jurisdiction} (${visaText})`,
    `Activity: ${payload.activity}`,
    `Estimated Year 1 Total: AED ${payload.estimatedAed.toLocaleString()} ($${payload.estimatedUsd.toLocaleString()} USD)`,
    `Year 2 Renewal Cap: ${payload.year2RenewalAed ? `AED ${payload.year2RenewalAed.toLocaleString()} / yr` : 'Disclosed prior to authority filing'}`,
    ``,
    `Attached: ${COMPANY_PROFILE_PDF_FILENAME}`,
    `Track your progress live: ${trackerUrl}`,
    `WhatsApp / Telephone: ${SIMPLYBIZ_PHONE_DISPLAY}`,
    `Email: ${senderEmail} | Website: ${SIMPLYBIZ_ORIGIN}`,
    `Address: ${SIMPLYBIZ_ADDRESS}`,
  ].join('\n');

  return { subject, html, text };
}

function buildAdminLeadNotificationTemplate(
  payload: LeadAlertPayload,
  useCidLogos: boolean
): { subject: string; html: string; text: string } {
  const baseUrl = resolvePublicBaseUrl(payload.appUrl);
  const logoSrc = useCidLogos
    ? 'cid:simplybiz-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png`;

  const mailEnv = resolveMailEnv();
  const senderEmail = mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL;

  const safeTracking = escapeHtml(payload.trackingCode);
  const safeName = escapeHtml(payload.fullName || 'Prospect');
  const safeEmail = escapeHtml(payload.email || 'Not provided');
  const safePhone = escapeHtml(payload.phone || 'Not provided');
  const safeSetup = escapeHtml(payload.setupLabel);
  const safeJurisdiction = escapeHtml(payload.jurisdiction);
  const safeActivity = escapeHtml(payload.activity);
  const safeSource = escapeHtml(payload.source || 'simplybiznest.com');
  const visaText = `${payload.visaCount} ${payload.visaCount === 1 ? 'Visa' : 'Visas'}`;
  const estText =
    payload.estimatedAed && payload.estimatedAed > 0
      ? `AED ${Number(payload.estimatedAed).toLocaleString()}${
          payload.estimatedUsd ? ` ($${Number(payload.estimatedUsd).toLocaleString()} USD)` : ''
        }`
      : 'Custom / Guide Inquiry';

  const phoneDigits = (payload.phone || '').replace(/[^0-9]/g, '');
  const clientWaHref = phoneDigits
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
        `Hello ${payload.fullName || ''}, this is Simply Biz regarding your UAE business setup inquiry (${payload.trackingCode}).`
      )}`
    : `https://wa.me/${SIMPLYBIZ_PHONE_DIGITS}`;

  const hasValidClientEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email || '');

  const subject = sanitizeHeaderValue(
    `New Lead (${payload.trackingCode}): ${payload.fullName || payload.email || payload.phone} — ${payload.setupLabel}`
  );

  const heroCalloutHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px;background-color:#071980;border:1px solid ${SIMPLYBIZ_ORANGE};border-radius:8px;">
      <tr>
        <td style="padding:14px 18px;">
          <span style="display:block;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#FFD8C2;font-weight:700;">Lead Reference · Source: ${safeSource}</span>
          <span style="display:block;margin-top:4px;font-family:Consolas,'Courier New',monospace;font-size:20px;font-weight:700;color:#FFFFFF;">${safeTracking}</span>
        </td>
        <td align="right" valign="middle" style="padding:14px 18px;">
          <a href="${escapeHtml(clientWaHref)}" style="display:inline-block;background-color:${SIMPLYBIZ_ORANGE};color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:10px 15px;border-radius:6px;white-space:nowrap;">
            Message Lead on WhatsApp
          </a>
        </td>
      </tr>
    </table>`;

  const bodyHtml = `
    <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:800;color:${SIMPLYBIZ_NAVY};">
      New Lead Details (SimplyBizNest)
    </h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #DCE3F0;border-radius:8px;border-collapse:collapse;">
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;width:38%;">Full Name</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeName}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Email Address</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${
          hasValidClientEmail
            ? `<a href="mailto:${safeEmail}" style="color:${SIMPLYBIZ_ORANGE};text-decoration:none;">${safeEmail}</a>`
            : safeEmail
        }</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Phone / WhatsApp</td>
        <td style="padding:10px 14px;font-size:13px;font-family:Consolas,'Courier New',monospace;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safePhone}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Package / Setup</td>
        <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${SIMPLYBIZ_ORANGE};border-bottom:1px solid #E2E8F0;">${safeSetup}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Jurisdiction &amp; Visas</td>
        <td style="padding:10px 14px;font-size:13px;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeJurisdiction} · ${escapeHtml(visaText)}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Business Activity</td>
        <td style="padding:10px 14px;font-size:13px;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${safeActivity}</td>
      </tr>
      <tr style="background-color:#F8FAFC;">
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-bottom:1px solid #E2E8F0;">Quoted Estimate</td>
        <td style="padding:10px 14px;font-size:13px;font-family:Consolas,'Courier New',monospace;font-weight:700;color:${SIMPLYBIZ_NAVY};border-bottom:1px solid #E2E8F0;">${escapeHtml(estText)}</td>
      </tr>
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;">Form Source</td>
        <td style="padding:10px 14px;font-size:13px;color:${SIMPLYBIZ_NAVY};">${safeSource}</td>
      </tr>
    </table>

    <div style="margin-top:18px;">
      ${
        hasValidClientEmail
          ? `<a href="mailto:${safeEmail}?subject=${encodeURIComponent(
              `Your UAE Business Setup Inquiry (${payload.trackingCode}) — Simply Biz`
            )}" style="display:inline-block;background-color:${SIMPLYBIZ_NAVY};color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:10px 16px;border-radius:6px;margin-right:8px;">Reply by Email</a>`
          : ''
      }
      <a href="${escapeHtml(`${baseUrl}/#admin`)}" style="display:inline-block;background-color:#F4F6FB;border:1px solid ${SIMPLYBIZ_NAVY};color:${SIMPLYBIZ_NAVY};text-decoration:none;font-size:13px;font-weight:700;padding:10px 16px;border-radius:6px;">Open Admin Pipeline</a>
    </div>`;

  const html = renderSimplyBizEmailShell({
    title: subject,
    headerRightTag: 'NEW LEAD NOTIFICATION',
    headerRightRef: payload.trackingCode,
    logoSrc,
    eyebrow: 'New Lead Alert · simplybiznest.com → simply-biz.com',
    heroTitle: `New Inquiry from ${payload.fullName || payload.email || payload.phone}`,
    heroLeadHtml: `A prospect just submitted a UAE company setup inquiry via <strong>${safeSource}</strong>. Review the details below and reach out promptly.`,
    heroCalloutHtml,
    bodyHtml,
    ctaBannerText: 'Internal lead alert routed via Simply Biz notification desk.',
    ctaBannerHref: clientWaHref,
    senderEmail,
  });

  const text = [
    `NEW LEAD ALERT — Simply Biz / SimplyBizNest`,
    ``,
    `Tracking ID: ${payload.trackingCode}`,
    `Source: ${payload.source || 'simplybiznest.com'}`,
    `Full Name: ${payload.fullName || 'Not provided'}`,
    `Email: ${payload.email || 'Not provided'}`,
    `Phone / WhatsApp: ${payload.phone || 'Not provided'}`,
    `Setup Package: ${payload.setupLabel}`,
    `Jurisdiction & Visas: ${payload.jurisdiction} (${visaText})`,
    `Activity: ${payload.activity}`,
    `Estimate: ${estText}`,
    ``,
    `Admin Console: ${baseUrl}/#admin`,
  ].join('\n');

  return { subject, html, text };
}

async function dispatchSingleEmail(opts: {
  toEmail: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  trackingCode: string;
  pdfBuffer?: Buffer;
  successPreviewLabel: string;
}): Promise<QuoteEmailResult> {
  const {
    mailRelayUrl,
    mailRelaySecret,
    resendKey,
    resendFrom,
    resendFallbackFrom,
    smtpUrl,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    replyTo: defaultReplyTo,
    missingKeys,
    legacySenderDisabled,
  } = resolveMailEnv();

  const effectiveReplyTo = sanitizeHeaderValue(opts.replyTo || defaultReplyTo);

  // Option 0: HTTPS Mail Relay hosted on https://simply-biz.com
  if (mailRelayUrl) {
    const relayHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (mailRelaySecret) {
      relayHeaders.Authorization = `Bearer ${mailRelaySecret}`;
    }

    const bodyPayload: Record<string, unknown> = {
      from: sanitizeHeaderValue(smtpFrom),
      fromEmail: extractEmailAddress(smtpFrom),
      replyTo: effectiveReplyTo,
      toEmail: sanitizeHeaderValue(opts.toEmail),
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      trackingCode: opts.trackingCode,
      sourceSite: 'https://simplybiznest.com',
      senderSite: SIMPLYBIZ_ORIGIN,
    };

    if (opts.pdfBuffer) {
      bodyPayload.attachment = {
        filename: COMPANY_PROFILE_PDF_FILENAME,
        contentBase64: opts.pdfBuffer.toString('base64'),
        contentType: 'application/pdf',
      };
    }

    const relayRes = await fetch(mailRelayUrl, {
      method: 'POST',
      headers: relayHeaders,
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify(bodyPayload),
    });

    const relayJson = (await relayRes.json().catch(() => ({}))) as {
      ok?: boolean;
      delivered?: boolean;
      messageId?: string;
      message?: string;
      error?: string;
    };

    if (!relayRes.ok || relayJson.ok === false || relayJson.delivered === false) {
      throw new Error(
        relayJson.error ||
          relayJson.message ||
          `simply-biz.com mail relay failed (HTTP ${relayRes.status})`
      );
    }

    return {
      delivered: true,
      mode: 'relay',
      trackingCode: opts.trackingCode,
      subject: opts.subject,
      messageId: relayJson.messageId,
      attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
      message: `${opts.successPreviewLabel}${opts.pdfBuffer ? ` with ${COMPANY_PROFILE_PDF_FILENAME}` : ''} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail}.`,
    };
  }

  const hasSmtp = Boolean(smtpUrl || (smtpHost && smtpUser && smtpPass));

  const trySendViaSmtp = async (): Promise<QuoteEmailResult> => {
    const attachments: Array<{
      filename: string;
      path?: string;
      cid?: string;
      content?: Buffer;
      contentType?: string;
    }> = opts.html.includes('cid:simplybiz-logo') ? [...getLogoAttachments()] : [];

    if (opts.pdfBuffer) {
      attachments.push({
        filename: COMPANY_PROFILE_PDF_FILENAME,
        content: opts.pdfBuffer,
        contentType: 'application/pdf',
      });
    }

    const mailOptions = {
      from: sanitizeHeaderValue(smtpFrom),
      to: sanitizeHeaderValue(opts.toEmail),
      replyTo: effectiveReplyTo,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      attachments,
    };

    const sendViaHost = async (host: string, port: number, secure: boolean) => {
      const transporter = smtpUrl
        ? nodemailer.createTransport(smtpUrl)
        : nodemailer.createTransport({
            host,
            port,
            secure,
            requireTLS: !secure && port === 587,
            tls: {
              minVersion: 'TLSv1.2',
            },
            connectionTimeout: 7000,
            greetingTimeout: 7000,
            socketTimeout: 10000,
            auth: {
              user: smtpUser,
              pass: smtpPass,
            },
          });
      const sendPromise = transporter.sendMail(mailOptions);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => {
          try {
            transporter.close();
          } catch {
            // ignore close error
          }
          reject(new Error(`SMTP timeout connecting to ${host}:${port}`));
        }, 14000)
      );
      return Promise.race([sendPromise, timeoutPromise]);
    };

    if (!smtpUrl) {
      const primaryProbe = await probeTcp(smtpHost, smtpPort, 3000);
      if (!primaryProbe.reachable) {
        const isSimplyBizHost =
          smtpHost.toLowerCase() === 'mail.simply-biz.com' ||
          smtpHost.toLowerCase() === 'simply-biz.com';

        if (isSimplyBizHost) {
          const [sb587, godaddy465] = await Promise.all([
            probeTcp('mail.simply-biz.com', 587, 2500),
            probeTcp('smtpout.secureserver.net', 465, 2500),
          ]);

          const fallbackAttempts: Array<{
            host: string;
            port: number;
            secure: boolean;
            label: string;
          }> = [];
          if (sb587.reachable) {
            fallbackAttempts.push({
              host: 'mail.simply-biz.com',
              port: 587,
              secure: false,
              label: 'simply-biz.com STARTTLS',
            });
          }
          if (godaddy465.reachable) {
            fallbackAttempts.push({
              host: 'smtpout.secureserver.net',
              port: 465,
              secure: true,
              label: 'simply-biz.com GoDaddy relay',
            });
          }

          if (fallbackAttempts.length === 0) {
            throw new Error(
              `Outbound SMTP ports appear blocked on this host (${smtpHost}:${smtpPort}: ${primaryProbe.detail}; mail.simply-biz.com:587: ${sb587.detail}; smtpout.secureserver.net:465: ${godaddy465.detail}). Use MAIL_RELAY_URL (https://simply-biz.com/...) or RESEND_API_KEY over HTTPS port 443.`
            );
          }

          const errors: string[] = [`${smtpHost}:${smtpPort} (${primaryProbe.detail})`];
          for (const attempt of fallbackAttempts) {
            try {
              const info = await sendViaHost(attempt.host, attempt.port, attempt.secure);
              return {
                delivered: true,
                mode: 'smtp',
                trackingCode: opts.trackingCode,
                subject: opts.subject,
                messageId: info.messageId,
                attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
                message: `${opts.successPreviewLabel}${opts.pdfBuffer ? ` with ${COMPANY_PROFILE_PDF_FILENAME}` : ''} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail} via ${attempt.label}.`,
              };
            } catch (attemptErr) {
              const msg = attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
              errors.push(`${attempt.host}:${attempt.port} (${msg})`);
            }
          }
          throw new Error(`SMTP delivery failed: ${errors.join(' | ')}`);
        }

        throw new Error(
          `Cannot reach SMTP server ${smtpHost}:${smtpPort} (${primaryProbe.detail}). If your host blocks outbound SMTP ports 465/587, use MAIL_RELAY_URL (https://simply-biz.com/...) or RESEND_API_KEY over HTTPS port 443.`
        );
      }
    }

    try {
      const info = await sendViaHost(smtpHost, smtpPort, smtpSecure);
      return {
        delivered: true,
        mode: 'smtp',
        trackingCode: opts.trackingCode,
        subject: opts.subject,
        messageId: info.messageId,
        attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
        message: `${opts.successPreviewLabel}${opts.pdfBuffer ? ` with ${COMPANY_PROFILE_PDF_FILENAME}` : ''} sent from ${SIMPLYBIZ_ORIGIN} to ${opts.toEmail}.`,
      };
    } catch (primaryErr) {
      const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      throw new Error(`SMTP (${smtpHost}:${smtpPort}) failed: ${primaryMsg}`);
    }
  };

  // Option 1: HTTPS Email Delivery via Resend (prefers @simply-biz.com; if Resend rejects @simply-biz.com, tries configured @simply-biz.com SMTP first, then falls back to @simplybiznest.com on Resend)
  if (resendKey) {
    const sendViaResend = async (fromHeader: string) => {
      const resendPayload: Record<string, unknown> = {
        from: sanitizeHeaderValue(fromHeader),
        to: [sanitizeHeaderValue(opts.toEmail)],
        reply_to: effectiveReplyTo,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      };

      if (opts.pdfBuffer) {
        resendPayload.attachments = [
          {
            filename: COMPANY_PROFILE_PDF_FILENAME,
            content: opts.pdfBuffer.toString('base64'),
            content_type: 'application/pdf',
          },
        ];
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendPayload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
      };
      return { res, json, fromHeader };
    };

    const primaryResendFrom = resendFrom || smtpFrom;
    let attempt = await sendViaResend(primaryResendFrom);
    let usedFrom = primaryResendFrom;

    if (attempt.res.ok) {
      const senderDomainEmail = extractEmailAddress(usedFrom);
      return {
        delivered: true,
        mode: 'resend',
        trackingCode: opts.trackingCode,
        subject: opts.subject,
        messageId: attempt.json.id,
        attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
        message: `${opts.successPreviewLabel}${opts.pdfBuffer ? ` with ${COMPANY_PROFILE_PDF_FILENAME}` : ''} sent via Simply Biz (${senderDomainEmail}) to ${opts.toEmail}.`,
      };
    }

    const firstErrMsg =
      attempt.json.message || `Resend email API failed (HTTP ${attempt.res.status})`;
    const primaryAddr = extractEmailAddress(primaryResendFrom).toLowerCase();
    const fallbackAddr = extractEmailAddress(resendFallbackFrom).toLowerCase();
    const canFallbackDomain =
      /not authorized|domain/i.test(firstErrMsg) &&
      primaryAddr !== fallbackAddr &&
      !primaryAddr.endsWith('@simplybiznest.com');

    // If SMTP (e.g., smtp.office365.com as info@simply-biz.com) is configured, prefer sending from @simply-biz.com before falling back to @simplybiznest.com
    let smtpErrMsg = '';
    if (hasSmtp) {
      try {
        console.warn(
          `Resend primary sender ${primaryResendFrom} rejected (${firstErrMsg}); attempting configured SMTP (${smtpHost}:${smtpPort}) from ${smtpFrom}.`
        );
        return await trySendViaSmtp();
      } catch (smtpErr) {
        smtpErrMsg = smtpErr instanceof Error ? smtpErr.message : String(smtpErr);
        console.warn(`Configured SMTP failed (${smtpErrMsg}); checking Resend fallback domain.`);
      }
    }

    if (canFallbackDomain) {
      console.warn(
        `Retrying Resend via ${resendFallbackFrom} with reply-to ${effectiveReplyTo}.`
      );
      const fallbackAttempt = await sendViaResend(resendFallbackFrom);
      if (fallbackAttempt.res.ok) {
        usedFrom = resendFallbackFrom;
        const senderDomainEmail = extractEmailAddress(usedFrom);
        return {
          delivered: true,
          mode: 'resend',
          trackingCode: opts.trackingCode,
          subject: opts.subject,
          messageId: fallbackAttempt.json.id,
          attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
          message: `${opts.successPreviewLabel}${opts.pdfBuffer ? ` with ${COMPANY_PROFILE_PDF_FILENAME}` : ''} sent via Simply Biz (${senderDomainEmail}) to ${opts.toEmail}.`,
        };
      }

      const fallbackErrMsg =
        fallbackAttempt.json.message ||
        `Resend email API failed (HTTP ${fallbackAttempt.res.status})`;
      attempt = {
        ...fallbackAttempt,
        json: {
          ...fallbackAttempt.json,
          message: `${firstErrMsg} (fallback ${fallbackAddr} also failed: ${fallbackErrMsg})`,
        },
      };
    }

    const resendErrMsg =
      attempt.json.message || `Resend email API failed (HTTP ${attempt.res.status})`;

    if (smtpErrMsg) {
      throw new Error(`${smtpErrMsg} | Resend error: ${resendErrMsg}`);
    }

    const domainHint = /not authorized|domain/i.test(resendErrMsg)
      ? ' In Resend, verify simply-biz.com or simplybiznest.com under Domains and make sure RESEND_API_KEY has permission for that domain — or set RESEND_FROM / SMTP / MAIL_RELAY_URL.'
      : '';
    throw new Error(`${resendErrMsg}.${domainHint}`.replace(/\.\./g, '.'));
  }

  if (!hasSmtp) {
    const missingDesc = missingKeys.length > 0 ? ` (missing: ${missingKeys.join(', ')})` : '';
    const legacyNote = legacySenderDisabled
      ? 'Welcome emails from simplybiznest.com are disabled. '
      : '';
    return {
      delivered: false,
      mode: 'preview',
      trackingCode: opts.trackingCode,
      subject: opts.subject,
      attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
      message: `Tracking ID saved. ${legacyNote}Configure https://simply-biz.com email delivery (MAIL_RELAY_URL, RESEND_API_KEY with simply-biz.com, or SMTP_HOST=smtp.office365.com + SMTP_USER=info@simply-biz.com + SMTP_PASS)${missingDesc} in Secrets / .env to send ${COMPANY_PROFILE_PDF_FILENAME} live.`,
    };
  }

  return trySendViaSmtp();
}

export async function sendAdminLeadNotifications(
  payload: LeadAlertPayload
): Promise<{ adminNotified: string[]; adminNotificationError?: string }> {
  const cfg = getEmailConfigSummary();
  if (!cfg.configured) {
    return { adminNotified: [] };
  }

  const useCidLogos = cfg.mode === 'smtp';
  const { subject, html, text } = buildAdminLeadNotificationTemplate(payload, useCidLogos);
  const recipients = getLeadNotificationRecipients();
  const validReplyTo = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email || '')
    ? payload.email.trim()
    : undefined;

  const settled = await Promise.allSettled(
    recipients.map((recipient) =>
      dispatchSingleEmail({
        toEmail: recipient,
        replyTo: validReplyTo,
        subject,
        html,
        text,
        trackingCode: payload.trackingCode,
        successPreviewLabel: `New lead notification (${payload.trackingCode})`,
      })
    )
  );

  const adminNotified: string[] = [];
  const errors: string[] = [];

  settled.forEach((outcome, idx) => {
    const recipient = recipients[idx];
    if (outcome.status === 'fulfilled' && outcome.value.delivered) {
      adminNotified.push(recipient);
    } else if (outcome.status === 'rejected') {
      const msg = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
      errors.push(`${recipient}: ${msg}`);
    }
  });

  return {
    adminNotified,
    adminNotificationError: errors.length > 0 ? errors.join(' | ') : undefined,
  };
}

export async function sendQuoteConfirmationEmail(
  payload: QuoteEmailPayload
): Promise<QuoteEmailResult> {
  const cfg = getEmailConfigSummary();
  const useCidLogos = cfg.mode === 'smtp';

  const { subject, html, text } = buildQuoteEmailTemplate(payload, useCidLogos);
  const pdfBuffer = await getSimplyBizProfilePdfBuffer({
    zeroVisaPriceAed: payload.zeroVisaPriceAed,
    oneVisaPriceAed: payload.oneVisaPriceAed,
    mainlandPriceAed: payload.mainlandPriceAed,
  });

  const shouldNotifyAdmins = payload.notifyAdmins !== false;

  const [clientResult, adminSummary] = await Promise.all([
    dispatchSingleEmail({
      toEmail: payload.email,
      subject,
      html,
      text,
      trackingCode: payload.trackingCode,
      pdfBuffer,
      successPreviewLabel: `Welcome email (Tracking ID ${payload.trackingCode})`,
    }),
    shouldNotifyAdmins
      ? sendAdminLeadNotifications({
          trackingCode: payload.trackingCode,
          fullName: payload.fullName,
          email: payload.email,
          phone: payload.phone,
          setupLabel: payload.setupLabel,
          jurisdiction: payload.jurisdiction,
          activity: payload.activity,
          visaCount: payload.visaCount,
          estimatedAed: payload.estimatedAed,
          estimatedUsd: payload.estimatedUsd,
          source: payload.source || 'simplybiznest.com Quote Form',
          appUrl: payload.appUrl,
        }).catch((err): { adminNotified: string[]; adminNotificationError?: string } => ({
          adminNotified: [],
          adminNotificationError: err instanceof Error ? err.message : String(err),
        }))
      : Promise.resolve<{ adminNotified: string[]; adminNotificationError?: string }>({
          adminNotified: [],
        }),
  ]);

  return {
    ...clientResult,
    adminNotified: adminSummary.adminNotified,
    adminNotificationError: adminSummary.adminNotificationError,
  };
}

export async function sendCompanyProfileEmail(opts: {
  email?: string;
  phone?: string;
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
  appUrl?: string;
  source?: string;
}): Promise<QuoteEmailResult> {
  const cfg = getEmailConfigSummary();
  const useCidLogos = cfg.mode === 'smtp';

  const baseUrl = resolvePublicBaseUrl(opts.appUrl);
  const logoSrc = useCidLogos
    ? 'cid:simplybiz-logo'
    : `${baseUrl}/assets/aistudio/Simply-Biz-Logo-png_ca8d7e32.png`;

  const mailEnv = resolveMailEnv();
  const senderEmail = mailEnv.replyTo || SIMPLYBIZ_DEFAULT_EMAIL;
  const safeSenderEmail = escapeHtml(senderEmail);

  const zeroVisa = opts.zeroVisaPriceAed || 5999;
  const oneVisa = opts.oneVisaPriceAed || 10500;
  const mainland = opts.mainlandPriceAed || 10999;

  const subject = sanitizeHeaderValue(
    'Thank You from Simply Biz — Official Company Profile (PDF Attached)'
  );

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#1E293B;">
      Thank you for requesting our UAE business setup profile on simplybiznest.com. Attached to this email is the official <strong>${COMPANY_PROFILE_PDF_FILENAME}</strong> from <a href="${SIMPLYBIZ_ORIGIN}" style="color:${SIMPLYBIZ_ORANGE};text-decoration:none;font-weight:700;">www.simply-biz.com</a>.
    </p>
    <div style="margin-top:16px;padding:16px 18px;background-color:#FFF7ED;border:1px solid ${SIMPLYBIZ_ORANGE};border-radius:8px;">
      <p style="margin:0 0 6px 0;font-size:13px;font-weight:800;color:${SIMPLYBIZ_NAVY};">2026 UAE Formation Entry Benchmarks</p>
      <ul style="margin:0 0 4px 18px;padding:0;font-size:13px;line-height:1.7;color:#1E293B;">
        <li><strong>Zero-Visa Free Zone:</strong> AED ${zeroVisa.toLocaleString()}</li>
        <li><strong>1-Visa Resident Free Zone:</strong> AED ${oneVisa.toLocaleString()}</li>
        <li><strong>Dubai Mainland DET LLC:</strong> AED ${mainland.toLocaleString()}</li>
      </ul>
    </div>
    <p style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#475569;">
      Ready for a tailored quote? Visit <a href="${escapeHtml(baseUrl)}" style="color:${SIMPLYBIZ_ORANGE};font-weight:700;text-decoration:none;">simplybiznest.com</a> or reply to <a href="mailto:${safeSenderEmail}" style="color:${SIMPLYBIZ_ORANGE};font-weight:700;text-decoration:none;">${safeSenderEmail}</a>.
    </p>`;

  const html = renderSimplyBizEmailShell({
    title: subject,
    headerRightTag: 'SIMPLY-BIZ.COM · COMPANY PROFILE',
    headerRightRef: 'PDF ATTACHED',
    logoSrc,
    eyebrow: 'Welcome from simply-biz.com · Company Profile',
    heroTitle: 'Your Simply Biz Company Profile PDF Is Attached',
    heroLeadHtml: `Thank you for connecting with SimplyBizNest. Please find our official <strong>Simply Biz Company Profile</strong> attached to assist with your UAE Free Zone or Mainland launch.`,
    bodyHtml,
    ctaBannerText: 'Speak with a Simply Biz advisor on WhatsApp or telephone.',
    ctaBannerHref: `https://wa.me/${SIMPLYBIZ_PHONE_DIGITS}?text=${encodeURIComponent(
      'Hello Simply Biz Team, I just downloaded the Company Profile PDF and would like a UAE setup consultation.'
    )}`,
    senderEmail,
  });

  const text = [
    `Simply Biz (${SIMPLYBIZ_WEBSITE_DISPLAY}) — Official Company Profile`,
    ``,
    `Attached: ${COMPANY_PROFILE_PDF_FILENAME}`,
    `- Zero-Visa Free Zone: AED ${zeroVisa.toLocaleString()}`,
    `- 1-Visa Resident Free Zone: AED ${oneVisa.toLocaleString()}`,
    `- Dubai Mainland DET LLC: AED ${mainland.toLocaleString()}`,
    ``,
    `WhatsApp / Telephone: ${SIMPLYBIZ_PHONE_DISPLAY}`,
    `Email: ${senderEmail} | Website: ${SIMPLYBIZ_ORIGIN}`,
    `Address: ${SIMPLYBIZ_ADDRESS}`,
  ].join('\n');

  const hasValidEmail = Boolean(opts.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(opts.email));

  const adminPromise = sendAdminLeadNotifications({
    trackingCode: 'GUIDE-PDF',
    fullName: hasValidEmail ? opts.email! : opts.phone || 'Guide Lead',
    email: opts.email || 'Not provided',
    phone: opts.phone || 'Not provided',
    setupLabel: '2026 UAE Setup Guide & Company Profile Request',
    jurisdiction: 'Free Zone / Mainland',
    activity: 'Company Profile PDF Inquiry',
    visaCount: 0,
    source: opts.source || 'Pre-Footer PDF Guide Form',
    appUrl: opts.appUrl,
  }).catch((err) => ({
    adminNotified: [] as string[],
    adminNotificationError: err instanceof Error ? err.message : String(err),
  }));

  if (!hasValidEmail) {
    const adminSummary = await adminPromise;
    return {
      delivered: adminSummary.adminNotified.length > 0,
      mode: cfg.mode,
      trackingCode: 'GUIDE-PDF',
      subject,
      attachmentFilename: COMPANY_PROFILE_PDF_FILENAME,
      message:
        adminSummary.adminNotified.length > 0
          ? `Lead notification sent to Simply Biz advisory desk.`
          : `Lead captured. Configure https://simply-biz.com email delivery for live team notifications.`,
      adminNotified: adminSummary.adminNotified,
      adminNotificationError:
        'adminNotificationError' in adminSummary ? adminSummary.adminNotificationError : undefined,
    };
  }

  const pdfBuffer = await getSimplyBizProfilePdfBuffer({
    zeroVisaPriceAed: zeroVisa,
    oneVisaPriceAed: oneVisa,
    mainlandPriceAed: mainland,
  });

  const [clientResult, adminSummary] = await Promise.all([
    dispatchSingleEmail({
      toEmail: opts.email!,
      subject,
      html,
      text,
      trackingCode: 'PROFILE-PDF',
      pdfBuffer,
      successPreviewLabel: 'Company Profile email',
    }),
    adminPromise,
  ]);

  return {
    ...clientResult,
    adminNotified: adminSummary.adminNotified,
    adminNotificationError:
      'adminNotificationError' in adminSummary ? adminSummary.adminNotificationError : undefined,
  };
}
